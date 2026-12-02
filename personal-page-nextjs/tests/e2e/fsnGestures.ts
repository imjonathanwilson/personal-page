import { expect } from '@playwright/test'
import type { Page } from '@playwright/test'

export type Point = { x: number; y: number }

export async function readPosition(page: Page, path: string): Promise<Point | null> {
  return page.evaluate((target) => window.__fsn?.screenPosition?.(target) ?? null, path)
}

// The camera damps toward its target: poll until three reads 300ms apart agree, so a brief
// pause at the start of a camera move is not mistaken for having settled.
export async function settledPosition(page: Page, path: string): Promise<Point> {
  let previous = await readPosition(page, path)
  let stableReads = 0
  for (let attempt = 0; attempt < 80; attempt++) {
    await page.waitForTimeout(300)
    const current = await readPosition(page, path)
    const unchanged =
      previous !== null &&
      current !== null &&
      Math.abs(previous.x - current.x) < 0.5 &&
      Math.abs(previous.y - current.y) < 0.5
    stableReads = unchanged ? stableReads + 1 : 0
    if (unchanged && stableReads >= 3) return current!
    previous = current
  }
  throw new Error(`Camera never settled for ${path}`)
}

export async function getState(page: Page) {
  return page.evaluate(() => window.__fsn!.getState())
}

export async function isTouch(page: Page) {
  return page.evaluate(() => matchMedia('(pointer: coarse)').matches)
}

// The start view crops the outermost pedestals (and the terminal panel covers the right edge),
// so a node can be off screen or under the panel. A user would press the bird's-eye button.
export async function revealIfHidden(page: Page, path: string): Promise<Point> {
  let point = await settledPosition(page, path)
  const reachable = () =>
    page.evaluate(
      (spot) =>
        spot.x >= 0 &&
        spot.y >= 0 &&
        spot.x <= innerWidth &&
        spot.y <= innerHeight &&
        document.elementFromPoint(spot.x, spot.y)?.tagName === 'CANVAS',
      point,
    )
  if (!(await reachable())) {
    const button = page.getByTestId('fsn-birdseye')
    if ((await button.getAttribute('aria-pressed')) !== 'true') await button.click()
    point = await settledPosition(page, path)
  }
  return point
}

// fsnav gestures: double-click activates a node on desktop; on touch the second tap on the
// already-selected node activates it.
// Desktop: double-click. Touch: one tap flies to a directory; a file needs a second tap once the
// camera has zoomed in on it (the first tap moves it on screen, as it would for a real visitor).
export async function activate(page: Page, path: string) {
  const point = await revealIfHidden(page, path)
  if (await isTouch(page)) {
    await page.touchscreen.tap(point.x, point.y)
    await expect.poll(async () => (await getState(page)).selectedPath).toBe(path)
    if ((await getState(page)).currentPath === path) return
    const zoomed = await settledPosition(page, path)
    await page.touchscreen.tap(zoomed.x, zoomed.y)
  } else {
    await page.mouse.dblclick(point.x, point.y)
  }
}
