"use client";

import {
  memo,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import type { PointerEvent as ReactPointerEvent } from "react";
import { createPortal } from "react-dom";
import { MOBILE_QUERY, useIsMobile } from "../../FsnScene/useIsMobile";
import { readManualPage, writeManualPage } from "../adventureStorage";
import { MANUAL_PAGES } from "./manualPages";
import type { ManualBlock } from "./manualPages";
import { PLATES } from "./plates";
import type { PlateId } from "./plates";
import styles from "./ManualWindow.module.css";

// Whole-pixel scale for the plates, so the bitmaps stay crisp.
const PLATE_SCALE = 4;
const SCROLL_STEP = 48;

// One rect per horizontal run of ink pixels, in a single path.
function platePath(rows: string[]): string {
  const segments: string[] = [];
  rows.forEach((row, rowIndex) => {
    let column = 0;
    while (column < row.length) {
      if (row[column] !== "#") {
        column += 1;
        continue;
      }
      const start = column;
      while (column < row.length && row[column] === "#") column += 1;
      segments.push(
        `M${start} ${rowIndex}h${column - start}v1h${start - column}z`,
      );
    }
  });
  return segments.join("");
}

const PlateImage = memo(function PlateImage({ plateId }: { plateId: PlateId }) {
  const plate = PLATES[plateId];
  const path = useMemo(() => platePath(plate.rows), [plate]);
  return (
    <svg
      className={styles.plate}
      style={{ width: plate.width * PLATE_SCALE }}
      viewBox={`0 0 ${plate.width} ${plate.height}`}
      shapeRendering="crispEdges"
      role="img"
      aria-label={plate.alt}
    >
      <path d={path} />
    </svg>
  );
});

function BlockView({ block }: { block: ManualBlock }) {
  switch (block.kind) {
    case "heading":
      return <h2 className={styles.heading}>{block.text}</h2>;
    case "paragraph":
      return <p className={styles.paragraph}>{block.text}</p>;
    case "tip":
      return <p className={styles.tip}>{block.text}</p>;
    case "table":
      return (
        <div className={styles.tableWrap}>
          <table className={styles.table}>
            <thead>
              <tr>
                {block.columns.map((column) => (
                  <th key={column} scope="col">
                    {column}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {block.rows.map((row) => (
                <tr key={row.join("|")}>
                  {row.map((cell, cellIndex) => (
                    <td key={`${block.columns[cellIndex]}-${cell}`}>{cell}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
    case "transcript":
      return (
        <div className={styles.transcript}>
          {block.lines.map((line, lineIndex) => (
            <div
              // Transcript lines can repeat, and the list never reorders.
              key={lineIndex}
              className={
                line.startsWith(">") ? styles.playerLine : styles.gameLine
              }
            >
              {line}
            </div>
          ))}
        </div>
      );
    case "ascii":
      return (
        <figure className={styles.figure}>
          <pre className={styles.ascii} role="img" aria-label={block.label}>
            {block.art.replace(/^\n|\n$/g, "")}
          </pre>
          {block.caption ? <figcaption>{block.caption}</figcaption> : null}
        </figure>
      );
    case "plate":
      return (
        <figure className={styles.figure}>
          <PlateImage plateId={block.plate} />
          {block.caption ? <figcaption>{block.caption}</figcaption> : null}
        </figure>
      );
  }
}

function initialPageIndex(): number {
  const savedId = readManualPage();
  const index = MANUAL_PAGES.findIndex((page) => page.id === savedId);
  return index === -1 ? 0 : index;
}

export default function ManualWindow({ onClose }: { onClose: () => void }) {
  const isMobile = useIsMobile();
  const [pageIndex, setPageIndex] = useState(initialPageIndex);
  const [showContents, setShowContents] = useState(false);
  const [shaded, setShaded] = useState(false);
  const [position, setPosition] = useState<{
    left: number;
    top: number;
  } | null>(null);
  const dialogRef = useRef<HTMLDivElement>(null);
  const paperRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef<{ offsetX: number; offsetY: number } | null>(null);
  const lastIndex = MANUAL_PAGES.length - 1;
  const page = MANUAL_PAGES[pageIndex];
  // A rolled-up window shows only its title bar: its pages are not mounted, so the keys must not turn them.
  const rolledUp = shaded && !isMobile;

  useEffect(() => {
    dialogRef.current?.focus();
  }, []);

  // A clicked contents entry unmounts and a clicked Prev or Next can become disabled, which drops
  // focus to the body. Pull it back into the window so its key handler keeps owning the keyboard.
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    const active = document.activeElement;
    const focusLost =
      !dialog.contains(active) ||
      (active instanceof HTMLButtonElement && active.disabled);
    if (focusLost) dialog.focus();
  }, [pageIndex, showContents]);

  useEffect(() => {
    writeManualPage(page.id);
  }, [page.id]);

  useEffect(() => {
    if (paperRef.current) paperRef.current.scrollTop = 0;
  }, [pageIndex, showContents]);

  // Keyboard handling lives on the dialog element itself, natively, so a stopPropagation here
  // keeps every global site handler (on document or window) from seeing these keys.
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    const onKeyDown = (event: KeyboardEvent) => {
      event.stopPropagation();
      if (event.key === "Escape") {
        event.preventDefault();
        onClose();
        return;
      }
      if (event.key === "Tab") {
        const focusable = Array.from(
          dialog.querySelectorAll<HTMLElement>(
            "button:not(:disabled), [tabindex='0']",
          ),
        );
        if (focusable.length === 0) {
          event.preventDefault();
          return;
        }
        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        const active = document.activeElement;
        if (event.shiftKey && (active === first || active === dialog)) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && active === last) {
          event.preventDefault();
          first.focus();
        }
        return;
      }
      if (event.altKey || event.ctrlKey || event.metaKey) return;
      if (!showContents && !rolledUp && event.key === "ArrowRight") {
        event.preventDefault();
        setPageIndex((index) => Math.min(lastIndex, index + 1));
        return;
      }
      if (!showContents && !rolledUp && event.key === "ArrowLeft") {
        event.preventDefault();
        setPageIndex((index) => Math.max(0, index - 1));
        return;
      }
      // Up and down scroll the paper from anywhere in the window except the paper itself,
      // which scrolls natively when it has focus.
      const paper = paperRef.current;
      if (!paper || event.target === paper) return;
      const scrollAmount: Record<string, number> = {
        ArrowDown: SCROLL_STEP,
        ArrowUp: -SCROLL_STEP,
        PageDown: paper.clientHeight * 0.9,
        PageUp: -paper.clientHeight * 0.9,
      };
      if (event.key in scrollAmount) {
        event.preventDefault();
        paper.scrollBy({ top: scrollAmount[event.key] });
      }
    };
    dialog.addEventListener("keydown", onKeyDown);
    return () => dialog.removeEventListener("keydown", onKeyDown);
  }, [onClose, showContents, rolledUp, lastIndex]);

  // Keep a dragged window on screen after a resize or when it unrolls. The phone layout fills the screen and
  // ignores the saved position, so measuring it then would clamp the position to the corner for good.
  useLayoutEffect(() => {
    if (!position || isMobile) return;
    const clampIntoViewport = () => {
      const dialog = dialogRef.current;
      // The resize event can land before React learns the layout became the phone one.
      if (!dialog || window.matchMedia(MOBILE_QUERY).matches) return;
      const rect = dialog.getBoundingClientRect();
      const left = Math.max(
        0,
        Math.min(position.left, window.innerWidth - rect.width),
      );
      const top = Math.max(
        0,
        Math.min(position.top, window.innerHeight - rect.height),
      );
      if (left !== position.left || top !== position.top)
        setPosition({ left, top });
    };
    clampIntoViewport();
    window.addEventListener("resize", clampIntoViewport);
    return () => window.removeEventListener("resize", clampIntoViewport);
  }, [position, shaded, isMobile]);

  const onTitlePointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (isMobile || event.button !== 0) return;
    if (event.target instanceof HTMLElement && event.target.closest("button"))
      return;
    const dialog = dialogRef.current;
    if (!dialog) return;
    const rect = dialog.getBoundingClientRect();
    dragRef.current = {
      offsetX: event.clientX - rect.left,
      offsetY: event.clientY - rect.top,
    };
    setPosition({ left: rect.left, top: rect.top });
    event.currentTarget.setPointerCapture(event.pointerId);
  };

  const onTitlePointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    const dialog = dialogRef.current;
    if (!drag || !dialog) return;
    const rect = dialog.getBoundingClientRect();
    setPosition({
      left: Math.max(
        0,
        Math.min(event.clientX - drag.offsetX, window.innerWidth - rect.width),
      ),
      top: Math.max(
        0,
        Math.min(
          event.clientY - drag.offsetY,
          window.innerHeight - rect.height,
        ),
      ),
    });
  };

  const endDrag = () => {
    dragRef.current = null;
  };

  const dialogStyle =
    position && !isMobile
      ? { left: position.left, top: position.top, transform: "none" }
      : undefined;

  return createPortal(
    <div
      className={styles.backdrop}
      onMouseDown={(event) => {
        // A press on the bare backdrop would move focus to the body, and the dialog's key handler
        // (Escape, page turning, Tab) would stop hearing keys. Keep focus inside the window.
        if (event.target !== event.currentTarget) return;
        event.preventDefault();
        dialogRef.current?.focus();
      }}
    >
      <div
        ref={dialogRef}
        className={`${styles.window} ${rolledUp ? styles.shaded : ""}`}
        style={dialogStyle}
        role="dialog"
        aria-modal="true"
        data-owns-keyboard="true"
        aria-labelledby="manual-title"
        tabIndex={-1}
        data-testid="manual-window"
      >
        <div
          className={styles.titleBar}
          onPointerDown={onTitlePointerDown}
          onPointerMove={onTitlePointerMove}
          onPointerUp={endDrag}
          onPointerCancel={endDrag}
        >
          <h1
            id="manual-title"
            className={styles.title}
            data-testid="manual-title"
          >
            Lanternfall Manual
          </h1>
          {isMobile ? null : (
            <button
              type="button"
              className={styles.windowButton}
              aria-label={
                shaded ? "Unroll manual window" : "Roll up manual window"
              }
              aria-expanded={!shaded}
              data-testid="manual-shade"
              onClick={() => setShaded((value) => !value)}
            >
              {shaded ? "▾" : "▴"}
            </button>
          )}
          <button
            type="button"
            className={styles.windowButton}
            aria-label="Close manual"
            data-testid="manual-close"
            onClick={onClose}
          >
            {"×"}
          </button>
        </div>
        {rolledUp ? null : (
          <>
            <div
              ref={paperRef}
              className={styles.paper}
              role="region"
              aria-label={showContents ? "Contents" : page.title}
              tabIndex={0}
              data-testid="manual-page"
              data-page-id={showContents ? "contents" : page.id}
            >
              {showContents ? (
                <>
                  <h2 className={styles.heading}>Contents</h2>
                  <ol className={styles.contents}>
                    {MANUAL_PAGES.map((entry, entryIndex) => (
                      <li key={entry.id}>
                        <button
                          type="button"
                          className={styles.contentsLink}
                          data-testid={`manual-toc-${entry.id}`}
                          onClick={() => {
                            setPageIndex(entryIndex);
                            setShowContents(false);
                          }}
                        >
                          {entry.title}
                        </button>
                      </li>
                    ))}
                  </ol>
                </>
              ) : (
                page.blocks.map((block, blockIndex) => (
                  <BlockView
                    // Blocks are static content that never reorders.
                    key={`${page.id}-${blockIndex}`}
                    block={block}
                  />
                ))
              )}
            </div>
            <div className={styles.buttonRow}>
              <button
                type="button"
                className={styles.navButton}
                disabled={showContents || pageIndex === 0}
                data-testid="manual-prev"
                onClick={() => setPageIndex((index) => Math.max(0, index - 1))}
              >
                &lt; Prev
              </button>
              <button
                type="button"
                className={styles.navButton}
                aria-pressed={showContents}
                data-testid="manual-contents"
                onClick={() => setShowContents(true)}
              >
                Contents
              </button>
              <button
                type="button"
                className={styles.navButton}
                disabled={showContents || pageIndex === lastIndex}
                data-testid="manual-next"
                onClick={() =>
                  setPageIndex((index) => Math.min(lastIndex, index + 1))
                }
              >
                Next &gt;
              </button>
              <span
                className={styles.indicator}
                data-testid="manual-page-indicator"
                aria-live="polite"
              >
                {showContents
                  ? "Contents"
                  : `${pageIndex + 1} / ${MANUAL_PAGES.length}`}
              </span>
            </div>
          </>
        )}
      </div>
    </div>,
    document.body,
  );
}
