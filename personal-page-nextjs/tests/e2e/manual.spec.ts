import { test, expect } from "@playwright/test";
import type { Page } from "@playwright/test";
import { MANUAL_PAGES } from "../../app/components/AdventureConsole/manual/manualPages";
import { PLATES } from "../../app/components/AdventureConsole/manual/plates";

// The in-game manual of Lanternfall. Runs against the normal build and, with PW_TERMINAL_ONLY=1
// (see scripts/e2e-terminal-only.sh), against the NEXT_PUBLIC_FSN=0 build.
const TERMINAL_ONLY = process.env.PW_TERMINAL_ONLY === "1";
const GAME_PATH = "/projects/lanternfall";
const AUTOSAVE_KEY = "lanternfall:v1:autosave";
const MANUAL_PAGE_KEY = "lanternfall:v1:manual-page";
const HINT = "New here? Type MANUAL or press the Manual button.";

const output = (page: Page) => page.getByTestId("adventure-output");
const input = (page: Page) => page.getByTestId("adventure-input");
const manual = (page: Page) => page.getByTestId("manual-window");
const paper = (page: Page) => page.getByTestId("manual-page");
const indicator = (page: Page) => page.getByTestId("manual-page-indicator");
const pageCount = MANUAL_PAGES.length;

async function openGame(page: Page) {
  if (TERMINAL_ONLY) {
    await page.goto("/#play");
  } else {
    await page.goto("/");
    await page
      .locator("canvas")
      .first()
      .waitFor({ state: "visible", timeout: 30_000 });
    await page.waitForFunction(
      () => Boolean(window.__fsn?.screenPosition?.("/")),
      undefined,
      { timeout: 30_000 },
    );
    await page.evaluate((path) => window.__fsn!.openFile(path), GAME_PATH);
  }
  await expect(page.getByTestId("adventure-console")).toBeVisible({
    timeout: 15_000,
  });
  await expect(output(page)).toContainText("LANTERNFALL", { timeout: 15_000 });
}

async function send(page: Page, command: string) {
  const echoes = () => output(page).getByText(`> ${command}`, { exact: true });
  const before = await echoes().count();
  await input(page).fill(command);
  await input(page).press("Enter");
  await expect(echoes()).toHaveCount(before + 1);
}

async function readTurns(page: Page) {
  await send(page, "score");
  const text = await output(page).innerText();
  const matches = [
    ...text.matchAll(/You have scored (\d+) out of (\d+) in (\d+) turns?\./g),
  ];
  const last = matches[matches.length - 1];
  expect(last).toBeTruthy();
  return Number(last[3]);
}

const autosave = (page: Page) =>
  page.evaluate((key) => window.localStorage.getItem(key), AUTOSAVE_KEY);
const fsnState = (page: Page) => page.evaluate(() => window.__fsn!.getState());

async function openManualWithButton(page: Page) {
  await page.getByTestId("adventure-manual-button").click();
  await expect(manual(page)).toBeVisible();
}

async function goToPage(page: Page, index: number) {
  await page.getByTestId("manual-contents").click();
  await page.getByTestId(`manual-toc-${MANUAL_PAGES[index].id}`).click();
  await expect(paper(page)).toHaveAttribute(
    "data-page-id",
    MANUAL_PAGES[index].id,
  );
}

test.describe("lanternfall manual", () => {
  test("the Manual button opens the window on the cover", async ({ page }) => {
    await openGame(page);
    await expect(manual(page)).toHaveCount(0);
    await openManualWithButton(page);
    await expect(page.getByTestId("manual-title")).toHaveText(
      "Lanternfall Manual",
    );
    await expect(paper(page)).toHaveAttribute("data-page-id", "cover");
    await expect(indicator(page)).toHaveText(`1 / ${pageCount}`);
    await expect(manual(page)).toHaveAttribute("role", "dialog");
    await expect(manual(page)).toHaveAttribute("aria-modal", "true");
    await expect(manual(page)).toBeFocused();
  });

  test("typing manual or man opens it without passing a turn or touching the autosave", async ({
    page,
  }) => {
    await openGame(page);
    await send(page, "look");
    const turnsBefore = await readTurns(page);
    const saveBefore = await autosave(page);
    expect(saveBefore).toBeTruthy();

    await input(page).fill("MANUAL");
    await input(page).press("Enter");
    await expect(manual(page)).toBeVisible();
    await expect(output(page)).toContainText("(The manual opens.)");
    expect(await autosave(page)).toBe(saveBefore);

    await page.getByTestId("manual-close").click();
    await expect(manual(page)).toHaveCount(0);
    await send(page, "man");
    await expect(manual(page)).toBeVisible();
    expect(await autosave(page)).toBe(saveBefore);
    await page.keyboard.press("Escape");
    await expect(manual(page)).toHaveCount(0);

    // the only turn spent since is the score command itself
    expect(await readTurns(page)).toBe(turnsBefore);
    await expect(output(page)).not.toContainText(
      /I don't understand|not a verb/i,
    );
  });

  test("a new game prints the hint once, a resumed game does not", async ({
    page,
  }) => {
    await openGame(page);
    await expect(output(page).getByText(HINT, { exact: true })).toHaveCount(1);
    await send(page, "look");
    await page.reload();
    if (!TERMINAL_ONLY) {
      await page
        .locator("canvas")
        .first()
        .waitFor({ state: "visible", timeout: 30_000 });
      await page.waitForFunction(
        () => Boolean(window.__fsn?.screenPosition?.("/")),
        undefined,
        { timeout: 30_000 },
      );
      await page.evaluate((path) => window.__fsn!.openFile(path), GAME_PATH);
    }
    await expect(output(page)).toContainText("Welcome back.", {
      timeout: 15_000,
    });
    await expect(output(page)).not.toContainText(HINT);
  });

  test("restart prints the hint again", async ({ page }) => {
    await openGame(page);
    await send(page, "restart");
    await expect(output(page).getByText(HINT, { exact: true })).toHaveCount(2);
  });

  test("Next, Prev and the page indicator walk the pages and stop at the ends", async ({
    page,
  }) => {
    await openGame(page);
    await openManualWithButton(page);
    await expect(page.getByTestId("manual-prev")).toBeDisabled();
    await page.getByTestId("manual-next").click();
    await expect(paper(page)).toHaveAttribute(
      "data-page-id",
      MANUAL_PAGES[1].id,
    );
    await expect(indicator(page)).toHaveText(`2 / ${pageCount}`);
    await page.getByTestId("manual-prev").click();
    await expect(paper(page)).toHaveAttribute("data-page-id", "cover");
    await expect(indicator(page)).toHaveText(`1 / ${pageCount}`);
    for (let step = 1; step < pageCount; step++)
      await page.getByTestId("manual-next").click();
    await expect(indicator(page)).toHaveText(`${pageCount} / ${pageCount}`);
    await expect(page.getByTestId("manual-next")).toBeDisabled();
    await expect(paper(page)).toHaveAttribute(
      "data-page-id",
      MANUAL_PAGES[pageCount - 1].id,
    );
  });

  test("Contents lists every page and jumps to the chosen one", async ({
    page,
  }) => {
    await openGame(page);
    await openManualWithButton(page);
    await page.getByTestId("manual-contents").click();
    await expect(paper(page)).toHaveAttribute("data-page-id", "contents");
    await expect(indicator(page)).toHaveText("Contents");
    await expect(page.getByTestId("manual-prev")).toBeDisabled();
    await expect(page.getByTestId("manual-next")).toBeDisabled();
    for (const entry of MANUAL_PAGES) {
      await expect(page.getByTestId(`manual-toc-${entry.id}`)).toHaveText(
        entry.title,
      );
    }
    const target = MANUAL_PAGES[4];
    await page.getByTestId(`manual-toc-${target.id}`).click();
    await expect(paper(page)).toHaveAttribute("data-page-id", target.id);
    await expect(indicator(page)).toHaveText(`5 / ${pageCount}`);
  });

  test("Left and Right arrows page the manual", async ({ page }) => {
    await openGame(page);
    await openManualWithButton(page);
    await page.keyboard.press("ArrowRight");
    await expect(paper(page)).toHaveAttribute(
      "data-page-id",
      MANUAL_PAGES[1].id,
    );
    await page.keyboard.press("ArrowRight");
    await expect(paper(page)).toHaveAttribute(
      "data-page-id",
      MANUAL_PAGES[2].id,
    );
    await page.keyboard.press("ArrowLeft");
    await expect(paper(page)).toHaveAttribute(
      "data-page-id",
      MANUAL_PAGES[1].id,
    );
    await page.keyboard.press("ArrowLeft");
    await page.keyboard.press("ArrowLeft");
    await expect(paper(page)).toHaveAttribute("data-page-id", "cover");
  });

  test("Escape closes the manual and returns focus to the input", async ({
    page,
  }) => {
    await openGame(page);
    await openManualWithButton(page);
    await page.keyboard.press("Escape");
    await expect(manual(page)).toHaveCount(0);
    await expect(input(page)).toBeFocused();
    await expect(page.getByTestId("adventure-console")).toBeVisible();
  });

  test("the close button closes the manual and returns focus to the input", async ({
    page,
  }) => {
    await openGame(page);
    await openManualWithButton(page);
    await page.getByTestId("manual-close").click();
    await expect(manual(page)).toHaveCount(0);
    await expect(input(page)).toBeFocused();
  });

  test("keys in the manual do not reach the navigator or close the terminal", async ({
    page,
  }) => {
    await openGame(page);
    await send(page, "look");
    const before = TERMINAL_ONLY ? null : await fsnState(page);
    await openManualWithButton(page);
    for (const key of [
      "ArrowRight",
      "ArrowLeft",
      "ArrowUp",
      "ArrowDown",
      "PageDown",
      "PageUp",
      "Enter",
      "Backspace",
      "n",
      "b",
    ]) {
      await page.keyboard.press(key);
      await expect(manual(page)).toBeVisible();
    }
    if (before) expect(await fsnState(page)).toEqual(before);
    await expect(page.getByTestId("terminal-file")).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(manual(page)).toHaveCount(0);
    if (before) expect(await fsnState(page)).toEqual(before);
    await expect(page.getByTestId("terminal-file")).toBeVisible();
    await expect(page.getByTestId("adventure-console")).toBeVisible();
  });

  test("Tab and Shift+Tab keep focus inside the dialog", async ({ page }) => {
    await openGame(page);
    await openManualWithButton(page);
    const insideDialog = () =>
      page.evaluate(() =>
        Boolean(
          document.activeElement?.closest('[data-testid="manual-window"]'),
        ),
      );
    for (let press = 0; press < 14; press++) {
      await page.keyboard.press("Tab");
      expect(await insideDialog()).toBe(true);
    }
    for (let press = 0; press < 14; press++) {
      await page.keyboard.press("Shift+Tab");
      expect(await insideDialog()).toBe(true);
    }
    await expect(manual(page)).toBeVisible();
  });

  test("every page renders without console errors, and every plate is a labelled svg image", async ({
    page,
  }) => {
    const problems: string[] = [];
    page.on("console", (message) => {
      if (message.type() === "error") problems.push(message.text());
    });
    page.on("pageerror", (error) => problems.push(error.message));
    await openGame(page);
    await openManualWithButton(page);
    let plateCount = 0;
    for (let index = 0; index < pageCount; index++) {
      if (index > 0) await page.getByTestId("manual-next").click();
      const entry = MANUAL_PAGES[index];
      await expect(paper(page)).toHaveAttribute("data-page-id", entry.id);
      await expect(paper(page).locator("h2").first()).toBeVisible();
      const plates = entry.blocks.flatMap((block) =>
        block.kind === "plate" ? [PLATES[block.plate]] : [],
      );
      const svgs = paper(page).locator('svg[role="img"]');
      await expect(svgs).toHaveCount(plates.length);
      for (let svgIndex = 0; svgIndex < plates.length; svgIndex++) {
        await expect(svgs.nth(svgIndex)).toHaveAttribute(
          "aria-label",
          plates[svgIndex].alt,
        );
        await expect(svgs.nth(svgIndex).locator("path")).toHaveAttribute(
          "d",
          /M\d+ \d+h\d+/,
        );
        expect((await svgs.nth(svgIndex).boundingBox())!.width).toBeGreaterThan(
          0,
        );
      }
      plateCount += plates.length;
      const asciiCount = entry.blocks.filter(
        (block) => block.kind === "ascii",
      ).length;
      await expect(paper(page).locator('pre[role="img"]')).toHaveCount(
        asciiCount,
      );
    }
    expect(plateCount).toBeGreaterThan(0);
    expect(problems).toEqual([]);
  });

  test("ASCII art fits its window and the page never scrolls sideways", async ({
    page,
  }) => {
    await openGame(page);
    await openManualWithButton(page);
    for (let index = 0; index < pageCount; index++) {
      if (index > 0) await page.getByTestId("manual-next").click();
      await expect(paper(page)).toHaveAttribute(
        "data-page-id",
        MANUAL_PAGES[index].id,
      );
      const pres = paper(page).locator("pre");
      for (let preIndex = 0; preIndex < (await pres.count()); preIndex++) {
        const fit = await pres.nth(preIndex).evaluate((element) => ({
          scroll: element.scrollWidth,
          client: element.clientWidth,
        }));
        expect(
          fit.scroll,
          `${MANUAL_PAGES[index].id} pre ${preIndex}`,
        ).toBeLessThanOrEqual(fit.client + 1);
      }
      const paperFit = await paper(page).evaluate(
        (element) => element.scrollWidth <= element.clientWidth + 1,
      );
      expect(paperFit, `${MANUAL_PAGES[index].id} paper`).toBe(true);
      const documentFit = await page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth,
      );
      expect(documentFit, `${MANUAL_PAGES[index].id} document`).toBe(true);
    }
  });

  test("the window drags by its title bar and stays inside the viewport (desktop)", async ({
    page,
  }, testInfo) => {
    test.skip(testInfo.project.name === "mobile", "no dragging on mobile");
    await openGame(page);
    await openManualWithButton(page);
    const viewport = page.viewportSize()!;
    const start = (await manual(page).boundingBox())!;
    const handle = (await page.getByTestId("manual-title").boundingBox())!;
    const grabX = handle.x + handle.width / 2;
    const grabY = handle.y + handle.height / 2;

    await page.mouse.move(grabX, grabY);
    await page.mouse.down();
    await page.mouse.move(grabX - 120, grabY + 60, { steps: 5 });
    await page.mouse.up();
    const moved = (await manual(page).boundingBox())!;
    expect(Math.round(moved.x)).toBe(Math.round(start.x - 120));
    expect(Math.round(moved.y)).toBe(Math.round(start.y + 60));

    // dragging far past every edge clamps the window to the viewport
    for (const target of [
      { x: viewport.width + 800, y: viewport.height + 800 },
      { x: -800, y: -800 },
    ]) {
      const bar = (await page.getByTestId("manual-title").boundingBox())!;
      await page.mouse.move(bar.x + bar.width / 2, bar.y + bar.height / 2);
      await page.mouse.down();
      await page.mouse.move(target.x, target.y, { steps: 8 });
      await page.mouse.up();
      const box = (await manual(page).boundingBox())!;
      expect(box.x).toBeGreaterThanOrEqual(-1);
      expect(box.y).toBeGreaterThanOrEqual(-1);
      expect(box.x + box.width).toBeLessThanOrEqual(viewport.width + 1);
      expect(box.y + box.height).toBeLessThanOrEqual(viewport.height + 1);
    }
    await expect(page.getByTestId("manual-shade")).toBeVisible();
  });

  test("the shade button rolls the window up and back down (desktop)", async ({
    page,
  }, testInfo) => {
    test.skip(testInfo.project.name === "mobile", "no shade button on mobile");
    await openGame(page);
    await openManualWithButton(page);
    await page.getByTestId("manual-shade").click();
    await expect(paper(page)).toHaveCount(0);
    await expect(page.getByTestId("manual-title")).toBeVisible();
    await page.getByTestId("manual-shade").click();
    await expect(paper(page)).toBeVisible();
  });

  test("paging keys do nothing while the window is rolled up (desktop)", async ({
    page,
  }, testInfo) => {
    test.skip(testInfo.project.name === "mobile", "no shade button on mobile");
    await openGame(page);
    await openManualWithButton(page);
    await expect(indicator(page)).toHaveText(`1 / ${pageCount}`);
    await page.getByTestId("manual-shade").click();
    await expect(paper(page)).toHaveCount(0);
    await page.keyboard.press("ArrowRight");
    await page.keyboard.press("ArrowRight");
    await page.getByTestId("manual-shade").click();
    await expect(paper(page)).toHaveAttribute("data-page-id", "cover");
    await expect(indicator(page)).toHaveText(`1 / ${pageCount}`);
    expect(
      await page.evaluate(
        (key) => window.localStorage.getItem(key),
        MANUAL_PAGE_KEY,
      ),
    ).toBe("cover");
    // Unrolled, the same key pages again.
    await page.keyboard.press("ArrowRight");
    await expect(indicator(page)).toHaveText(`2 / ${pageCount}`);
  });

  test("on mobile the window fills the viewport and cannot be dragged", async ({
    page,
  }, testInfo) => {
    test.skip(testInfo.project.name !== "mobile", "mobile layout only");
    await openGame(page);
    await openManualWithButton(page);
    await expect(page.getByTestId("manual-shade")).toHaveCount(0);
    const size = await page.evaluate(() => ({
      width: window.innerWidth,
      height: window.innerHeight,
    }));
    const box = (await manual(page).boundingBox())!;
    expect(Math.abs(box.x)).toBeLessThanOrEqual(1);
    expect(Math.abs(box.y)).toBeLessThanOrEqual(1);
    expect(Math.abs(box.width - size.width)).toBeLessThanOrEqual(1);
    expect(Math.abs(box.height - size.height)).toBeLessThanOrEqual(1);
    const handle = (await page.getByTestId("manual-title").boundingBox())!;
    await page.mouse.move(handle.x + 10, handle.y + 10);
    await page.mouse.down();
    await page.mouse.move(handle.x + 60, handle.y + 90, { steps: 4 });
    await page.mouse.up();
    expect(await manual(page).boundingBox()).toEqual(box);
  });

  test("on mobile every manual control is at least 44px tall", async ({
    page,
  }, testInfo) => {
    test.skip(testInfo.project.name !== "mobile", "mobile layout only");
    await openGame(page);
    await openManualWithButton(page);
    for (const testId of [
      "manual-close",
      "manual-prev",
      "manual-next",
      "manual-contents",
    ]) {
      const box = (await page.getByTestId(testId).boundingBox())!;
      expect(box.height, `${testId} height`).toBeGreaterThanOrEqual(44);
      expect(box.width, `${testId} width`).toBeGreaterThanOrEqual(44);
    }
  });

  test("Escape still closes only the manual after choosing a page from Contents", async ({
    page,
  }) => {
    await openGame(page);
    await openManualWithButton(page);
    await goToPage(page, 3);
    await expect(manual(page)).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(manual(page)).toHaveCount(0);
    await expect(page.getByTestId("adventure-console")).toBeVisible();
    await expect(input(page)).toBeFocused();
  });

  test("the last page read is remembered after reopening", async ({ page }) => {
    await openGame(page);
    await openManualWithButton(page);
    const target = MANUAL_PAGES[6];
    for (let step = 0; step < 6; step++)
      await page.getByTestId("manual-next").click();
    await expect(indicator(page)).toHaveText(`7 / ${pageCount}`);
    await page.keyboard.press("Escape");
    await expect(manual(page)).toHaveCount(0);

    await openManualWithButton(page);
    await expect(paper(page)).toHaveAttribute("data-page-id", target.id);
    await expect(indicator(page)).toHaveText(`7 / ${pageCount}`);
    expect(
      await page.evaluate(
        (key) => window.localStorage.getItem(key),
        MANUAL_PAGE_KEY,
      ),
    ).toBe(target.id);
  });

  test("the first time ever, and after storage holds an unknown page id, it opens on the cover", async ({
    page,
  }) => {
    await openGame(page);
    await page.evaluate(
      (key) => window.localStorage.setItem(key, "no-such-page"),
      MANUAL_PAGE_KEY,
    );
    await openManualWithButton(page);
    await expect(paper(page)).toHaveAttribute("data-page-id", "cover");
  });

  test("the backdrop blocks pointer access to the page behind the manual (desktop)", async ({
    page,
  }, testInfo) => {
    test.skip(
      testInfo.project.name === "mobile",
      "the window covers the whole viewport on mobile",
    );
    await openGame(page);
    await openManualWithButton(page);
    const topmost = await page.evaluate(() => {
      const element = document.elementFromPoint(3, 3);
      return {
        className: element?.className ?? "",
        parentIsBody: element?.parentElement === document.body,
      };
    });
    expect(topmost.className).toContain("backdrop");
    expect(topmost.parentIsBody).toBe(true);
  });
});
