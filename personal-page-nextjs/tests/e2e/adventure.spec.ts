import { test, expect } from '@playwright/test'
import type { Browser, Page } from '@playwright/test'
import { findNode } from '../../app/content/fsTree'
import { activate } from './fsnGestures'

// Lanternfall, the text adventure shown in the terminal panel.
// Runs against the normal build and, with PW_TERMINAL_ONLY=1 (see scripts/e2e-terminal-only.sh),
// against the NEXT_PUBLIC_FSN=0 build, where the only way in is the /#play link.
const TERMINAL_ONLY = process.env.PW_TERMINAL_ONLY === '1'
const GAME_PATH = '/projects/lanternfall'

const output = (page: Page) => page.getByTestId('adventure-output')
const input = (page: Page) => page.getByTestId('adventure-input')

async function waitForScene(page: Page) {
  await page.goto('/')
  await page.locator('canvas').first().waitFor({ state: 'visible', timeout: 30_000 })
  await page.waitForFunction(() => Boolean(window.__fsn?.screenPosition?.('/')), undefined, { timeout: 30_000 })
}

// The terminal starts minimized on mobile; restore it so its content is visible
async function ensureTerminalOpen(page: Page) {
  const panel = page.getByTestId('terminal-panel')
  await expect(panel).toBeAttached()
  await expect(async () => {
    if ((await panel.getAttribute('data-minimized')) === 'true') {
      await page.getByTestId('terminal-restore').click()
    }
    await expect(panel).toHaveAttribute('data-minimized', 'false', { timeout: 1000 })
  }).toPass({ timeout: 15_000 })
}

// Opens the game the way each build allows: openFile in the 3D build, the /#play deep link otherwise
async function openGame(page: Page) {
  if (TERMINAL_ONLY) {
    await page.goto('/#play')
  } else {
    await waitForScene(page)
    await page.evaluate((path) => window.__fsn!.openFile(path), GAME_PATH)
  }
  await expect(page.getByTestId('adventure-console')).toBeVisible({ timeout: 15_000 })
  await expect(output(page)).toContainText('LANTERNFALL', { timeout: 15_000 })
}

// Opens the game again in the same page after it was closed (state in the page is kept).
// Terminal-only has no navigator, so the visitor clicks the link in the terminal text.
async function reopenGame(page: Page) {
  await ensureTerminalOpen(page) // closing a file folds the terminal sheet away on mobile
  if (TERMINAL_ONLY) {
    await page.getByRole('link', { name: 'Play Lanternfall' }).click()
  } else {
    await page.evaluate((path) => window.__fsn!.openFile(path), GAME_PATH)
  }
  await expect(page.getByTestId('adventure-console')).toBeVisible({ timeout: 15_000 })
  await expect(output(page)).toContainText('Welcome back.', { timeout: 15_000 })
}

// Types a command, presses Enter and waits for it to be echoed back
async function send(page: Page, command: string) {
  const echoes = () => output(page).getByText(`> ${command}`, { exact: true })
  const before = await echoes().count()
  await input(page).fill(command)
  await input(page).press('Enter')
  await expect(echoes()).toHaveCount(before + 1)
}

async function readScore(page: Page) {
  await send(page, 'score')
  const text = await output(page).innerText()
  const matches = [...text.matchAll(/You have scored (\d+) out of (\d+) in (\d+) turns?\./g)]
  const last = matches[matches.length - 1]
  expect(last).toBeTruthy()
  return { score: Number(last[1]), max: Number(last[2]), turns: Number(last[3]) }
}

async function getFsnState(page: Page) {
  return page.evaluate(() => window.__fsn!.getState())
}

// JS chunks fetched only because the game was opened, found by checking which one holds the world text
async function findGameChunks(browser: Browser, baseURL: string): Promise<string[]> {
  const context = await browser.newContext({ baseURL })
  try {
    const page = await context.newPage()
    const before = new Set<string>()
    const afterOpen = new Set<string>()
    let opened = false
    page.on('request', (request) => {
      if (request.resourceType() !== 'script') return
      ;(opened ? afterOpen : before).add(request.url())
    })
    await page.goto('/')
    await page.waitForLoadState('networkidle')
    opened = true
    await page.evaluate(() => {
      window.location.hash = '#play'
    })
    await expect(page.getByTestId('adventure-output')).toContainText('LANTERNFALL', { timeout: 15_000 })
    const candidates = [...afterOpen].filter((url) => !before.has(url))
    const holders: string[] = []
    for (const url of candidates) {
      const response = await page.request.get(url)
      if ((await response.text()).includes('Tallow Pass')) holders.push(url)
    }
    return holders
  } finally {
    await context.close()
  }
}

test.describe('lanternfall', () => {
  test('opening the game by double-clicking its file in the navigator', async ({ page }, testInfo) => {
    test.skip(TERMINAL_ONLY, 'no 3D navigator in the terminal-only build')
    test.skip(testInfo.project.name === 'mobile', 'covered through the shared openGame path; the touch gesture is covered in fsn.spec.ts')
    await waitForScene(page)
    await page.getByTestId('fsn-birdseye').click()
    const settle = async (path: string) => {
      let previous = await page.evaluate((target) => window.__fsn!.screenPosition!(target), path)
      for (let attempt = 0; attempt < 80; attempt++) {
        await page.waitForTimeout(300)
        const current = await page.evaluate((target) => window.__fsn!.screenPosition!(target), path)
        if (previous && current && Math.abs(previous.x - current.x) < 0.5 && Math.abs(previous.y - current.y) < 0.5) return current
        previous = current
      }
      throw new Error(`camera never settled for ${path}`)
    }
    const projects = await settle('/projects')
    await page.mouse.dblclick(projects.x, projects.y)
    await expect.poll(async () => (await getFsnState(page)).currentPath).toBe('/projects')
    const file = await settle(GAME_PATH)
    await page.mouse.dblclick(file.x, file.y)
    await expect.poll(async () => (await getFsnState(page)).openFilePath).toBe(GAME_PATH)
    await expect(output(page)).toContainText('LANTERNFALL', { timeout: 15_000 })
    await expect(input(page)).toBeFocused()
  })

  test('tapping through /projects to the game file opens it with a focused input (mobile)', async ({ page }, testInfo) => {
    test.skip(TERMINAL_ONLY, 'no 3D navigator in the terminal-only build')
    test.skip(testInfo.project.name !== 'mobile', 'the tap path is the mobile project')
    await waitForScene(page)
    await activate(page, '/projects')
    await expect.poll(async () => (await getFsnState(page)).currentPath).toBe('/projects')
    await activate(page, GAME_PATH)
    await expect.poll(async () => (await getFsnState(page)).openFilePath).toBe(GAME_PATH)
    await expect(page.getByTestId('adventure-console')).toBeVisible({ timeout: 15_000 })
    await expect(output(page)).toContainText('LANTERNFALL', { timeout: 15_000 })
    await expect(output(page)).toContainText('Tallow Pass')
    await expect(input(page)).toBeFocused()
  })

  test('closing the game drops #play from the URL, so a reload does not reopen it', async ({ page }) => {
    await page.goto('/#play')
    await expect(output(page)).toContainText('LANTERNFALL', { timeout: 15_000 })
    await page.getByTestId('terminal-file-close').click()
    await expect(page.getByTestId('adventure-console')).toHaveCount(0)
    expect(new URL(page.url()).hash).toBe('')
    await page.reload()
    await expect(page.getByTestId('terminal-panel')).toBeAttached()
    await expect(page.getByTestId('adventure-console')).toHaveCount(0)
  })

  test('quitting the game drops #play from the URL too', async ({ page }) => {
    await page.goto('/#play')
    await expect(output(page)).toContainText('LANTERNFALL', { timeout: 15_000 })
    await input(page).fill('quit')
    await input(page).press('Enter')
    await expect(page.getByTestId('adventure-console')).toHaveCount(0)
    expect(new URL(page.url()).hash).toBe('')
  })

  test('the input scrolls into view on focus and when the visual viewport resizes', async ({ page }) => {
    await openGame(page)
    await page.evaluate(() => {
      const calls: Array<string | undefined> = []
      const original = HTMLElement.prototype.scrollIntoView
      HTMLElement.prototype.scrollIntoView = function (this: HTMLElement, arg?: boolean | ScrollIntoViewOptions) {
        if (this.dataset.testid === 'adventure-input') calls.push(typeof arg === 'object' ? arg.block : undefined)
        return original.call(this, arg as ScrollIntoViewOptions)
      }
      ;(window as unknown as { __scrollCalls: typeof calls }).__scrollCalls = calls
    })
    const calls = () => page.evaluate(() => (window as unknown as { __scrollCalls: string[] }).__scrollCalls)
    await input(page).blur()
    await input(page).focus()
    await expect.poll(calls).toEqual(['nearest'])
    await page.evaluate(() => window.visualViewport?.dispatchEvent(new Event('resize')))
    await expect.poll(calls).toEqual(['nearest', 'nearest'])
  })

  test('shows the opening text with a focused, labelled input', async ({ page }) => {
    await openGame(page)
    await expect(output(page)).toContainText('Tallow Pass')
    await expect(input(page)).toBeFocused()
    await expect(page.getByLabel('Adventure command')).toBeVisible()
    await expect(page.getByTestId('terminal-file')).toContainText(`cat ${GAME_PATH}`)
  })

  test('look, w and i produce sensible output', async ({ page }) => {
    await openGame(page)
    await send(page, 'look')
    await send(page, 'w')
    await send(page, 'i')
    const text = await output(page).innerText()
    expect(text).toContain('> look')
    expect(text).toContain('> w')
    expect(text).toContain('> i')
    // i lists what the player carries; the starting kit includes a coat
    expect(text.toLowerCase()).toContain('coat')
    expect(text).not.toMatch(/undefined|\[object/)
  })

  test('Up and Down recall earlier commands', async ({ page }) => {
    await openGame(page)
    await send(page, 'look')
    await send(page, 'i')
    await input(page).press('ArrowUp')
    await expect(input(page)).toHaveValue('i')
    await input(page).press('ArrowUp')
    await expect(input(page)).toHaveValue('look')
    await input(page).press('ArrowDown')
    await expect(input(page)).toHaveValue('i')
    await input(page).press('ArrowDown')
    await expect(input(page)).toHaveValue('')
  })

  test('the log stays scrolled to the newest output', async ({ page }) => {
    await openGame(page)
    for (const command of ['look', 'w', 'look', 'examine lantern', 'look']) await send(page, command)
    await page.evaluate(() => document.fonts.ready)
    await expect
      .poll(async () =>
        output(page).evaluate((log) => Math.round(log.scrollHeight - log.scrollTop - log.clientHeight)),
      )
      .toBeLessThanOrEqual(2)
    await expect(output(page).getByText('A ledger lies open on the table.').last()).toBeInViewport()
  })

  test('keys typed into the game do not drive the navigator or close the panel', async ({ page }) => {
    test.skip(TERMINAL_ONLY, 'no navigator state in the terminal-only build')
    await openGame(page)
    await send(page, 'look')
    const before = await getFsnState(page)
    expect(before.openFilePath).toBe(GAME_PATH)

    await input(page).pressSequentially('n')
    for (const key of ['ArrowUp', 'ArrowDown', 'Enter', 'Backspace', 'Escape', 'Escape', 'ArrowLeft', 'ArrowRight']) {
      await input(page).press(key)
    }
    await input(page).pressSequentially('wesb')
    await input(page).press('Escape')

    expect(await getFsnState(page)).toEqual(before)
    await expect(page.getByTestId('terminal-file')).toBeVisible()
    await expect(page.getByTestId('adventure-console')).toBeVisible()
    await expect(input(page)).toBeFocused()
    // and the game itself still answers
    await input(page).fill('')
    await send(page, 'look')
  })

  test('quit closes the game, and reopening resumes with the turn count intact', async ({ page }) => {
    await openGame(page)
    await send(page, 'look')
    await send(page, 'w')
    const { turns } = await readScore(page)
    expect(turns).toBeGreaterThan(0)

    // quit unmounts the console at once, so there is no echo to wait for
    await input(page).fill('quit')
    await input(page).press('Enter')
    await expect(page.getByTestId('adventure-console')).toHaveCount(0)
    await expect(page.getByTestId('terminal-file')).toHaveCount(0)
    // normal terminal content is back
    await expect(page.locator('[class*="commandLine"]').first()).toContainText('cat about_me.txt', { timeout: 10_000 })

    await reopenGame(page)
    expect((await readScore(page)).turns).toBe(turns)
  })

  test('the close button keeps progress', async ({ page }) => {
    await openGame(page)
    await send(page, 'look')
    await send(page, 'w')
    const { turns } = await readScore(page)

    await page.getByTestId('terminal-file-close').click()
    await expect(page.getByTestId('adventure-console')).toHaveCount(0)

    await reopenGame(page)
    expect((await readScore(page)).turns).toBe(turns)
  })

  test('the red window button closes the game, keeps progress, and docks the terminal again', async ({ page }, testInfo) => {
    // Phones close a file by dropping the bottom sheet (the existing mobile behaviour), so the open-panel checks are desktop only
    const isMobileProject = testInfo.project.name === 'mobile'
    await openGame(page)
    await send(page, 'w')
    const { turns } = await readScore(page)

    await page.getByTestId('terminal-close').click()
    await expect(page.getByTestId('adventure-console')).toHaveCount(0)
    await expect(page.getByTestId('terminal-panel')).toHaveAttribute('data-floating', 'false')
    await expect(page.getByTestId('terminal-panel')).toHaveAttribute('data-minimized', String(isMobileProject))

    await reopenGame(page)
    expect((await readScore(page)).turns).toBe(turns)

    if (!isMobileProject) {
      // With nothing open, the red button minimizes the terminal instead
      await page.getByTestId('terminal-close').click()
      await expect(page.getByTestId('terminal-panel')).toHaveAttribute('data-minimized', 'false')
      await page.getByTestId('terminal-close').click()
      await expect(page.getByTestId('terminal-panel')).toHaveAttribute('data-minimized', 'true')
    }
  })

  test('a reload resumes the autosave', async ({ page }) => {
    await openGame(page)
    await send(page, 'look')
    const { turns } = await readScore(page)
    await page.reload()
    if (!TERMINAL_ONLY) await page.evaluate((path) => window.__fsn!.openFile(path), GAME_PATH)
    else await expect(page.getByTestId('adventure-console')).toBeVisible({ timeout: 15_000 })
    await expect(output(page)).toContainText('Welcome back.', { timeout: 15_000 })
    expect((await readScore(page)).turns).toBe(turns)
  })

  test('/#play opens the game and un-minimizes the terminal', async ({ page }) => {
    await page.goto('/#play')
    await expect(page.getByTestId('terminal-panel')).toHaveAttribute('data-minimized', 'false')
    await expect(output(page)).toContainText('LANTERNFALL', { timeout: 15_000 })
    await expect(input(page)).toBeFocused()
    if (!TERMINAL_ONLY) {
      await expect.poll(async () => (await getFsnState(page)).openFilePath).toBe(GAME_PATH)
    }
  })

  test('the Play Lanternfall link in the terminal opens the game', async ({ page }) => {
    await page.goto('/')
    await ensureTerminalOpen(page)
    const link = page.getByRole('link', { name: 'Play Lanternfall' })
    await expect(link).toBeVisible({ timeout: 15_000 })
    await link.click()
    await expect(output(page)).toContainText('LANTERNFALL', { timeout: 15_000 })
    await expect(page.getByTestId('terminal-panel')).toHaveAttribute('data-minimized', 'false')
  })

  test('the Play Lanternfall link works again after the game was closed', async ({ page }) => {
    await page.goto('/')
    await ensureTerminalOpen(page)
    await page.getByRole('link', { name: 'Play Lanternfall' }).click()
    await expect(output(page)).toContainText('LANTERNFALL', { timeout: 15_000 })
    await page.getByTestId('terminal-file-close').click()
    await expect(page.getByTestId('adventure-console')).toHaveCount(0)
    await ensureTerminalOpen(page)
    // the URL still ends in #play, so the browser raises no hashchange for the second click
    const link = page.getByRole('link', { name: 'Play Lanternfall' })
    await expect(link).toBeVisible()
    await link.click()
    await expect(page.getByTestId('adventure-console')).toBeVisible({ timeout: 5_000 })
    await expect(output(page)).toContainText('Welcome back.')
  })

  test('restart begins a fresh game at 0 of 150 in 0 turns', async ({ page }) => {
    await openGame(page)
    await send(page, 'look')
    await send(page, 'w')
    await send(page, 'e')
    expect((await readScore(page)).turns).toBeGreaterThan(1)

    await send(page, 'restart')
    await expect(output(page).getByText('LANTERNFALL', { exact: true })).toHaveCount(2)
    const fresh = await readScore(page)
    expect(fresh).toEqual({ score: 0, max: 150, turns: 0 })
    await expect(output(page)).toContainText('You have scored 0 out of 150 in 0 turns.')
    expect(fresh.turns).not.toBe(1)

    // the first real turn after a restart counts as turn 1
    await send(page, 'look')
    expect((await readScore(page)).turns).toBe(1)
  })

  test('save and restore round-trip through browser storage', async ({ page }) => {
    await openGame(page)
    await send(page, 'look')
    await send(page, 'save')
    await expect(output(page)).toContainText('Saved.')
    const { turns } = await readScore(page)
    await send(page, 'w')
    await send(page, 'e')
    expect((await readScore(page)).turns).toBeGreaterThan(turns)
    await send(page, 'restore')
    await expect(output(page)).toContainText('Restored.')
    expect((await readScore(page)).turns).toBe(turns)
  })

  // localStorage keys of the game (see app/components/AdventureConsole/adventureStorage.ts)
  const AUTOSAVE_KEY = 'lanternfall:v1:autosave'
  const SAVE_KEY = 'lanternfall:v1:save'
  const CORRUPT_AUTOSAVES = [
    { label: 'not JSON', data: '{not json' },
    { label: 'JSON of another shape', data: JSON.stringify({ saveVersion: 1, worldId: 'lanternfall', worldVersion: 1, state: { location: 'nowhere_at_all' } }) },
  ]

  for (const corrupt of CORRUPT_AUTOSAVES) {
    test(`a corrupt autosave (${corrupt.label}) is reported and a playable new game starts`, async ({ page }) => {
      await page.addInitScript(
        ([key, data]) => window.localStorage.setItem(key, data),
        [AUTOSAVE_KEY, corrupt.data],
      )
      await page.goto('/#play')
      await expect(output(page)).toContainText('LANTERNFALL', { timeout: 15_000 })
      await expect(output(page)).toContainText('Your autosave could not be read, so this is a new game.')
      await expect(output(page)).not.toContainText('Welcome back.')

      // the new game answers, starts from turn 0 at the start of the pass, and replaced the bad autosave
      await send(page, 'look')
      await expect(output(page)).toContainText('Windward Pass')
      expect(await readScore(page)).toEqual({ score: 0, max: 150, turns: 1 })
      const stored = await page.evaluate((key) => window.localStorage.getItem(key), AUTOSAVE_KEY)
      expect(stored).not.toBe(corrupt.data)
      expect(JSON.parse(stored!).worldId).toBe('lanternfall')
    })
  }

  test('restoring a corrupt manual save prints why and keeps the current game', async ({ page }) => {
    await openGame(page)
    await send(page, 'look')
    await send(page, 'w')
    const before = await readScore(page)
    await page.evaluate(([key, data]) => window.localStorage.setItem(key, data), [SAVE_KEY, '{not json'])

    await send(page, 'restore')
    await expect(output(page)).toContainText('That save cannot be restored: it is not valid JSON.')
    await expect(output(page)).not.toContainText('Restored.')
    // same turn count, and still in the Lodge: the lantern lies here and takes a turn to pick up
    expect((await readScore(page)).turns).toBe(before.turns)
    await send(page, 'take lantern')
    await expect(output(page)).toContainText('Taken.')
    expect((await readScore(page)).turns).toBe(before.turns + 1)
  })

  test('restore with no saved game says so', async ({ page }) => {
    await openGame(page)
    await send(page, 'restore')
    await expect(output(page)).toContainText('There is no saved game.')
  })

  test('the game chunk is not requested until the game is opened', async ({ page, browser, baseURL }) => {
    const chunks = await findGameChunks(browser, baseURL!)
    expect(chunks.length).toBeGreaterThan(0)

    const requested: string[] = []
    page.on('request', (request) => requested.push(request.url()))
    await page.goto('/')
    await page.waitForLoadState('networkidle')
    await ensureTerminalOpen(page)
    await page.waitForTimeout(500)
    for (const chunk of chunks) expect(requested).not.toContain(chunk)

    await page.evaluate(() => {
      window.location.hash = '#play'
    })
    await expect(output(page)).toContainText('LANTERNFALL', { timeout: 15_000 })
    for (const chunk of chunks) expect(requested).toContain(chunk)
  })

  test('a failed game download shows an error and leaves the page working', async ({ page, browser, baseURL }) => {
    const chunks = await findGameChunks(browser, baseURL!)
    expect(chunks.length).toBeGreaterThan(0)
    await page.route((url) => chunks.includes(url.toString()), (route) => route.abort())

    if (TERMINAL_ONLY) {
      await page.goto('/#play')
    } else {
      await waitForScene(page)
      await page.evaluate((path) => window.__fsn!.openFile(path), GAME_PATH)
    }
    await expect(page.getByTestId('adventure-error')).toBeVisible({ timeout: 15_000 })
    await expect(page.getByTestId('adventure-error')).toContainText('failed to load')
    await expect(page.getByTestId('adventure-console')).toHaveCount(0)

    // the rest of the page still works: the close button returns to the normal terminal content
    await page.getByTestId('terminal-file-close').click()
    await expect(page.getByTestId('adventure-error')).toHaveCount(0)
    await expect(page.locator('[class*="commandLine"]').first()).toContainText('cat about_me.txt', { timeout: 10_000 })
    if (!TERMINAL_ONLY) {
      await expect(page.locator('canvas').first()).toBeVisible()
      await page.evaluate(() => window.__fsn!.navigateTo('/skills'))
      await expect.poll(async () => (await getFsnState(page)).currentPath).toBe('/skills')
      await expect(page.getByTestId('fsn-breadcrumb')).toContainText('skills')
    }
  })

  test('a command typed while the game is still loading is kept, not swallowed', async ({ page, browser, baseURL }) => {
    const chunks = await findGameChunks(browser, baseURL!)
    expect(chunks.length).toBeGreaterThan(0)
    await page.goto('/')
    await page.waitForLoadState('networkidle')
    await ensureTerminalOpen(page)
    await page.route((url) => chunks.includes(url.toString()), async (route) => {
      await new Promise((resolve) => setTimeout(resolve, 3000))
      await route.continue()
    })
    await page.evaluate(() => {
      window.location.hash = '#play'
    })
    await expect(input(page)).toBeVisible({ timeout: 15_000 })
    await input(page).fill('west')
    await input(page).press('Enter')
    await expect(output(page)).toContainText('still loading')
    await expect(input(page)).toHaveValue('west')
    await expect(output(page)).toContainText('LANTERNFALL', { timeout: 15_000 })
    await input(page).press('Enter')
    await expect(output(page).getByText('> west', { exact: true })).toHaveCount(1)
    await expect(output(page)).toContainText("Wickwrights' Lodge")
  })

  test('a click on the manual backdrop keeps the keyboard in the manual, so Escape closes only the manual', async ({ page }, testInfo) => {
    test.skip(testInfo.project.name === 'mobile', 'the manual window covers the whole viewport on mobile')
    await openGame(page)
    await page.getByTestId('adventure-manual-button').click()
    const manualWindow = page.getByTestId('manual-window')
    await expect(manualWindow).toBeVisible()
    await page.mouse.click(5, 5)
    const focusInside = await page.evaluate(() => document.activeElement?.closest('[data-testid="manual-window"]') !== null)
    expect(focusInside).toBe(true)
    await page.keyboard.press('ArrowRight')
    await expect(page.getByTestId('manual-page')).not.toHaveAttribute('data-page-id', 'cover')
    await page.keyboard.press('Escape')
    await expect(manualWindow).toHaveCount(0)
    await expect(page.getByTestId('adventure-console')).toBeVisible()
    if (!TERMINAL_ONLY) expect((await getFsnState(page)).openFilePath).toBe(GAME_PATH)
  })

  test('a double-click on the Manual button does not leave the game one Escape from closing', async ({ page }, testInfo) => {
    test.skip(testInfo.project.name === 'mobile', 'the manual window covers the whole viewport on mobile')
    await openGame(page)
    await page.getByTestId('adventure-manual-button').dblclick({ force: true })
    await page.keyboard.press('Escape')
    await expect(page.getByTestId('manual-window')).toHaveCount(0)
    await expect(page.getByTestId('adventure-console')).toBeVisible()
  })

  test('the Manual button is a 44px touch target on mobile', async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== 'mobile', 'mobile layout only')
    await openGame(page)
    await ensureTerminalOpen(page)
    const box = (await page.getByTestId('adventure-manual-button').boundingBox())!
    expect(box.height).toBeGreaterThanOrEqual(44)
    expect(box.width).toBeGreaterThanOrEqual(44)
  })

  test('at 320px wide the manual buttons hold their labels', async ({ browser, baseURL }, testInfo) => {
    test.skip(testInfo.project.name === 'mobile', 'builds its own 320px phone context')
    const context = await browser.newContext({ baseURL, viewport: { width: 320, height: 568 }, hasTouch: true, isMobile: true })
    try {
      const page = await context.newPage()
      await page.goto('/#play')
      await expect(output(page)).toContainText('LANTERNFALL', { timeout: 30_000 })
      await ensureTerminalOpen(page)
      await page.getByTestId('adventure-manual-button').click()
      await expect(page.getByTestId('manual-window')).toBeVisible()
      for (const testId of ['manual-prev', 'manual-contents', 'manual-next']) {
        const sizes = await page.getByTestId(testId).evaluate((element) => ({ client: element.clientWidth, scroll: element.scrollWidth }))
        expect(sizes.scroll, `${testId} label overflows its button`).toBeLessThanOrEqual(sizes.client)
      }
      const noPageOverflow = await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)
      expect(noPageOverflow).toBe(true)
    } finally {
      await context.close()
    }
  })

  test('a dragged manual keeps its place after a trip through the phone layout', async ({ page }, testInfo) => {
    test.skip(testInfo.project.name === 'mobile', 'drags the desktop window')
    await page.setViewportSize({ width: 1280, height: 800 })
    await openGame(page)
    await page.getByTestId('adventure-manual-button').click()
    const manualWindow = page.getByTestId('manual-window')
    await expect(manualWindow).toBeVisible()
    const title = (await page.getByTestId('manual-title').boundingBox())!
    await page.mouse.move(title.x + title.width / 2, title.y + title.height / 2)
    await page.mouse.down()
    await page.mouse.move(title.x + title.width / 2 + 250, title.y + title.height / 2 + 100, { steps: 5 })
    await page.mouse.up()
    const dragged = (await manualWindow.boundingBox())!
    expect(dragged.x).toBeGreaterThan(10)
    // The phone layout fills the screen; coming back must not leave the window pinned to the corner.
    await page.setViewportSize({ width: 390, height: 844 })
    await expect.poll(async () => (await manualWindow.boundingBox())!.width).toBeGreaterThanOrEqual(389)
    await page.setViewportSize({ width: 1280, height: 800 })
    await expect.poll(async () => (await manualWindow.boundingBox())!.width).toBeLessThan(1000)
    // CSS leaves the phone layout a frame before React does, so wait for the saved position to come back.
    await expect.poll(async () => {
      const restored = (await manualWindow.boundingBox())!
      return Math.max(Math.abs(restored.x - dragged.x), Math.abs(restored.y - dragged.y))
    }).toBeLessThanOrEqual(1)
  })

  test('keystrokes reach the input after the terminal is restored or text in the log is selected', async ({ page }, testInfo) => {
    test.skip(testInfo.project.name === 'mobile', 'the restore button and word selection are desktop gestures; the mobile terminal is a sheet')
    await openGame(page)
    // Minimize and restore: the console was hidden, so focus fell to BODY.
    await page.getByTestId('terminal-minimize').click()
    await page.getByTestId('terminal-restore').click()
    await expect(input(page)).toBeFocused()
    await page.keyboard.type('look')
    await expect(input(page)).toHaveValue('look')
    await input(page).fill('')
    // Selecting text in the log leaves focus on BODY; the next printable key goes to the input.
    await output(page).getByText('LANTERNFALL').first().dblclick()
    await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur())
    expect(await page.evaluate(() => document.activeElement === document.body)).toBe(true)
    await page.keyboard.type('xyz')
    await expect(input(page)).toHaveValue('xyz')
    // Escape with the input focused is typing, so it does not close the game.
    await page.keyboard.press('Escape')
    await expect(page.getByTestId('adventure-console')).toBeVisible()
  })

  // Round 9: on a landscape phone or a short desktop window the sheet is only 55dvh high, and the input row used to sit
  // below the fold when the game opened (and a couple of pixels clipped after each command).
  const SHORT_VIEWPORTS = [
    { width: 844, height: 390 },
    { width: 667, height: 375 },
    { width: 568, height: 320 },
    { width: 1024, height: 400 },
    { width: 390, height: 844 },
    { width: 1280, height: 800 },
  ]
  for (const viewport of SHORT_VIEWPORTS) {
    test(`the prompt is fully visible at ${viewport.width}x${viewport.height}, on opening and after commands`, async ({ page }) => {
      await page.setViewportSize(viewport)
      await openGame(page)
      await ensureTerminalOpen(page)
      const promptInView = async (when: string) => {
        await expect.poll(
          async () => {
            const box = await input(page).boundingBox()
            const sheet = await page.getByTestId('terminal-panel').boundingBox()
            if (!box || !sheet) return 'missing'
            const bottomLimit = Math.min(viewport.height, sheet.y + sheet.height)
            return box.y >= 0 && box.y + box.height <= bottomLimit + 0.5 ? 'visible' : `input ${box.y}..${box.y + box.height} limit ${bottomLimit} (${when})`
          },
          { timeout: 5000 },
        ).toBe('visible')
      }
      await promptInView('opening')
      for (const command of ['look', 'west', 'inventory', 'help']) {
        await input(page).fill(command)
        await input(page).press('Enter')
        await promptInView(`after ${command}`)
      }
      await input(page).fill('look')
      await expect(input(page)).toHaveValue('look')
    })
  }

  // The game plays in a centered, draggable window on desktop; the phone keeps its bottom sheet.
  const panel = (page: Page) => page.getByTestId('terminal-panel')
  const panelBox = async (page: Page) => (await panel(page).boundingBox())!

  // Presses the title bar away from its buttons, drags by the given offset and releases
  async function dragTitleBar(page: Page, deltaX: number, deltaY: number) {
    const box = await panelBox(page)
    const grabX = box.x + box.width * 0.6
    const grabY = box.y + 18
    await page.mouse.move(grabX, grabY)
    await page.mouse.down()
    await page.mouse.move(grabX + deltaX, grabY + deltaY, { steps: 5 })
    await page.mouse.up()
  }

  test('on desktop the game opens in a large window at the center of the screen', async ({ page }, testInfo) => {
    test.skip(testInfo.project.name === 'mobile', 'desktop layout')
    await page.setViewportSize({ width: 1280, height: 800 })
    await openGame(page)
    await expect(panel(page)).toHaveAttribute('data-floating', 'true')
    const box = await panelBox(page)
    expect(box.width).toBeGreaterThan(600)
    expect(Math.abs(box.x + box.width / 2 - 640)).toBeLessThan(128)
    expect(Math.abs(box.y + box.height / 2 - 400)).toBeLessThan(80)
    await expect(input(page)).toBeVisible()
  })

  test('the game window drags by its title bar', async ({ page }, testInfo) => {
    test.skip(testInfo.project.name === 'mobile', 'no dragging on mobile')
    await page.setViewportSize({ width: 1280, height: 800 })
    await openGame(page)
    const start = await panelBox(page)
    await dragTitleBar(page, -150, 60)
    const moved = await panelBox(page)
    expect(Math.round(moved.x)).toBe(Math.round(start.x - 150))
    expect(Math.round(moved.y)).toBe(Math.round(start.y + 60))
    expect(Math.round(moved.width)).toBe(Math.round(start.width))
    expect(Math.round(moved.height)).toBe(Math.round(start.height))
    await expect(panel(page)).toHaveAttribute('data-floating', 'true')
    // the game still takes input at the new spot
    await send(page, 'look')
  })

  test('a dragged game window is pulled back inside the viewport when the window shrinks', async ({ page }, testInfo) => {
    test.skip(testInfo.project.name === 'mobile', 'no dragging on mobile')
    await page.setViewportSize({ width: 1280, height: 800 })
    await openGame(page)
    // far past the bottom-right corner, so the drag itself clamps the window flush with it
    await dragTitleBar(page, 2000, 2000)
    const corner = await panelBox(page)
    expect(Math.round(corner.x + corner.width)).toBe(1280)
    expect(Math.round(corner.y + corner.height)).toBe(800)

    await page.setViewportSize({ width: 1000, height: 700 })
    await expect
      .poll(async () => {
        const box = await panelBox(page)
        return [Math.round(box.x + box.width), Math.round(box.y + box.height)]
      })
      .toEqual([1000, 700])
    const clamped = await panelBox(page)
    expect(clamped.x).toBeGreaterThanOrEqual(-1)
    expect(clamped.y).toBeGreaterThanOrEqual(-1)
  })

  test('minimize and restore still work after the game window was dragged', async ({ page }, testInfo) => {
    test.skip(testInfo.project.name === 'mobile', 'no dragging on mobile')
    await page.setViewportSize({ width: 1280, height: 800 })
    await openGame(page)
    await dragTitleBar(page, -120, 40)
    const dragged = await panelBox(page)

    await page.getByTestId('terminal-minimize').click()
    await expect(panel(page)).toHaveAttribute('data-minimized', 'true')
    const minimized = await panelBox(page)
    expect(minimized.height).toBeLessThan(80)
    expect(Math.round(minimized.x)).toBe(Math.round(dragged.x))
    expect(Math.round(minimized.y)).toBe(Math.round(dragged.y))

    await page.getByTestId('terminal-restore').click()
    await expect(panel(page)).toHaveAttribute('data-minimized', 'false')
    const restored = await panelBox(page)
    expect(Math.round(restored.x)).toBe(Math.round(dragged.x))
    expect(Math.round(restored.y)).toBe(Math.round(dragged.y))
    await expect(input(page)).toBeVisible()
  })

  test('closing the game puts the terminal back in its right-hand dock', async ({ page }, testInfo) => {
    test.skip(testInfo.project.name === 'mobile', 'no dragging on mobile')
    await page.setViewportSize({ width: 1280, height: 800 })
    await openGame(page)
    await dragTitleBar(page, -200, 30)

    await input(page).fill('quit')
    await input(page).press('Enter')
    await expect(page.getByTestId('adventure-console')).toHaveCount(0)
    await expect(panel(page)).toHaveAttribute('data-floating', 'false')
    const docked = await panelBox(page)
    expect(Math.round(docked.x + docked.width)).toBe(1280 - 24)
    expect(Math.round(docked.y)).toBe(24)
    expect(docked.width).toBeLessThan(500)
    expect(docked.height).toBeGreaterThan(800 * 0.5)
  })

  test('on a phone the game keeps the bottom sheet and the title bar does not drag', async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== 'mobile', 'phone layout')
    await openGame(page)
    await ensureTerminalOpen(page)
    await expect(panel(page)).toHaveAttribute('data-floating', 'false')
    const start = await panelBox(page)
    const viewport = page.viewportSize()!
    expect(Math.round(start.x)).toBe(0)
    expect(Math.round(start.y + start.height)).toBe(viewport.height)
    // a mouse drag stands in for the touch: the layout must ignore it either way
    await dragTitleBar(page, 80, -120)
    const after = await panelBox(page)
    expect(Math.round(after.x)).toBe(Math.round(start.x))
    expect(Math.round(after.y)).toBe(Math.round(start.y))
    await expect(panel(page)).toHaveAttribute('data-floating', 'false')
  })

  test('the fsn tree still lists the game as a project file', async () => {
    test.skip(TERMINAL_ONLY, 'tree data is build independent; checked once')
    const node = findNode(GAME_PATH)
    expect(node?.program).toBe('adventure')
  })
})
