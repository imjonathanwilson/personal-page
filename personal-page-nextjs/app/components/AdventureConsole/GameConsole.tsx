"use client";

import { useEffect, useRef, useState } from "react";
import type { FormEvent, KeyboardEvent } from "react";
import type { Effect, Engine, GameState } from "@/lib/adventure";
import { clearSlot, readSlot, writeSlot } from "./adventureStorage";
import ManualWindow from "./manual/ManualWindow";
import styles from "./AdventureConsole.module.css";

const MAX_LINES = 500;
const MANUAL_COMMANDS = ["manual", "man"];
const NEW_GAME_HINT = "New here? Type MANUAL or press the Manual button.";

type LineKind = "output" | "echo" | "note";
type ConsoleLine = { id: number; kind: LineKind; text: string };

// Engine and world are separate chunks, fetched only when the console opens.
async function loadEngine(): Promise<Engine> {
  const [{ createEngine }, { lanternfallWorld }] = await Promise.all([
    import("@/lib/adventure"),
    import("@/lib/adventure/worlds/lanternfall"),
  ]);
  return createEngine(lanternfallWorld);
}

const LOADING_NOTE =
  "(The game is still loading. Your command is kept; press Enter again in a moment.)";

function newSeed(): number {
  return crypto.getRandomValues(new Uint32Array(1))[0];
}

export default function GameConsole({ onExit }: { onExit: () => void }) {
  const [lines, setLines] = useState<ConsoleLine[]>([]);
  const [loadError, setLoadError] = useState<Error | null>(null);
  const engineRef = useRef<Engine | null>(null);
  const stateRef = useRef<GameState | null>(null);
  const nextIdRef = useRef(0);
  const historyRef = useRef<string[]>([]);
  const historyIndexRef = useRef<number | null>(null);
  const logRef = useRef<HTMLDivElement>(null);
  const logContentRef = useRef<HTMLDivElement>(null);
  const stickToBottomRef = useRef(true);
  const inputRef = useRef<HTMLInputElement>(null);
  const consoleRef = useRef<HTMLDivElement>(null);
  const [draft, setDraft] = useState("");
  const [manualOpen, setManualOpen] = useState(false);

  const print = (kind: LineKind, texts: string[]) => {
    const added = texts.map((text) => ({
      id: nextIdRef.current++,
      kind,
      text,
    }));
    setLines((previous) => [...previous, ...added].slice(-MAX_LINES));
  };

  const autosave = (state: GameState, engine: Engine) => {
    writeSlot("autosave", engine.save(state));
  };

  const beginNewGame = (engine: Engine) => {
    const started = engine.start(newSeed());
    stateRef.current = started.state;
    autosave(started.state, engine);
    print("output", started.output);
    print("note", [NEW_GAME_HINT]);
  };

  useEffect(() => {
    let cancelled = false;
    loadEngine()
      .then((engine) => {
        if (cancelled) return;
        engineRef.current = engine;
        const saved = readSlot("autosave");
        if (saved !== null) {
          const restored = engine.restore(saved);
          if (restored.ok && restored.state.ended === null) {
            stateRef.current = restored.state;
            print("note", ["Welcome back."]);
            print(
              "output",
              restored.output.filter((line) => line !== "Restored."),
            );
            return;
          }
          if (!restored.ok)
            print("note", [
              "Your autosave could not be read, so this is a new game.",
            ]);
          clearSlot("autosave");
        }
        beginNewGame(engine);
      })
      .catch((error: unknown) => {
        if (!cancelled)
          setLoadError(
            error instanceof Error ? error : new Error(String(error)),
          );
      });
    return () => {
      cancelled = true;
    };
    // print and beginNewGame only touch refs and a state setter, so a single run on mount is right
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // New output always jumps to the bottom.
  useEffect(() => {
    stickToBottomRef.current = true;
    const log = logRef.current;
    if (log) log.scrollTop = log.scrollHeight;
  }, [lines]);

  // Text can reflow after it is printed (web font swap, panel resize). Stay pinned to the bottom
  // through that, unless the player has scrolled up to reread.
  useEffect(() => {
    const log = logRef.current;
    const content = logContentRef.current;
    if (!log || !content || typeof ResizeObserver === "undefined") return;
    const onScroll = () => {
      stickToBottomRef.current =
        log.scrollHeight - log.scrollTop - log.clientHeight < 24;
    };
    const observer = new ResizeObserver(() => {
      if (stickToBottomRef.current) log.scrollTop = log.scrollHeight;
    });
    observer.observe(content);
    observer.observe(log);
    log.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      observer.disconnect();
      log.removeEventListener("scroll", onScroll);
    };
  }, []);

  // Keep the input visible above a soft keyboard: on focus and whenever the visual viewport resizes.
  useEffect(() => {
    const input = inputRef.current;
    if (!input) return;
    const keepInputVisible = () => input.scrollIntoView({ block: "nearest" });
    const viewport = window.visualViewport;
    // The autofocus attribute fires before this effect adds its listener, so do the first scroll here.
    if (document.activeElement === input) keepInputVisible();
    input.addEventListener("focus", keepInputVisible);
    viewport?.addEventListener("resize", keepInputVisible);
    return () => {
      input.removeEventListener("focus", keepInputVisible);
      viewport?.removeEventListener("resize", keepInputVisible);
    };
  }, []);

  // Keyboard focus can fall to BODY while the game is open: a restored terminal (its console was
  // hidden), or text selected in the log. Typing then went nowhere, and Escape closed the game.
  // A printable key pressed with focus on BODY goes to the input, and a console that becomes
  // visible again takes focus back.
  useEffect(() => {
    const input = inputRef.current;
    const consoleElement = consoleRef.current;
    if (!input || !consoleElement) return;
    const visible = () => consoleElement.getClientRects().length > 0;
    const onKeyDown = (event: globalThis.KeyboardEvent) => {
      if (event.defaultPrevented || event.ctrlKey || event.metaKey || event.altKey) return;
      if (event.key.length !== 1 || document.activeElement !== document.body) return;
      if (visible()) input.focus();
    };
    let wasVisible = visible();
    const onResize = () => {
      const nowVisible = visible();
      if (nowVisible && !wasVisible && document.activeElement === document.body) input.focus();
      wasVisible = nowVisible;
    };
    document.addEventListener("keydown", onKeyDown);
    const observer =
      typeof ResizeObserver === "undefined" ? null : new ResizeObserver(onResize);
    observer?.observe(consoleElement);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      observer?.disconnect();
    };
  }, []);

  // A load failure is rethrown in render so the error boundary shows the fallback.
  if (loadError) throw loadError;

  const applyEffects = (
    engine: Engine,
    effects: Effect[],
    stateBeforeCommand: GameState,
  ) => {
    let quit = false;
    for (const effect of effects) {
      if (effect.kind === "save") {
        const written = writeSlot("save", effect.data);
        if (!written)
          print("note", ["Saving failed: browser storage is unavailable."]);
      } else if (effect.kind === "restore") {
        const data = readSlot("save");
        if (data === null) {
          print("note", ["There is no saved game."]);
          continue;
        }
        const restored = engine.restore(data);
        if (restored.ok) {
          stateRef.current = restored.state;
          print("output", restored.output);
        } else {
          print("note", [restored.message]);
        }
      } else if (effect.kind === "restart") {
        clearSlot("autosave");
        beginNewGame(engine);
      } else {
        quit = true;
        // Keep the state from before the quit so the next visit resumes the game.
        writeSlot("autosave", engine.save(stateBeforeCommand));
      }
    }
    return quit;
  };

  const closeManual = () => {
    setManualOpen(false);
    inputRef.current?.focus();
  };

  const submit = (command: string) => {
    // The manual is a UI feature: it never reaches the engine, so no turn passes and nothing autosaves.
    if (MANUAL_COMMANDS.includes(command.toLowerCase())) {
      print("echo", [`> ${command}`]);
      print("note", ["(The manual opens.)"]);
      setManualOpen(true);
      return;
    }
    const engine = engineRef.current;
    const state = stateRef.current;
    if (!engine || !state) return;
    print("echo", [`> ${command}`]);
    const result = engine.step(state, command);
    stateRef.current = result.state;
    print("output", result.output);
    const quit = applyEffects(engine, result.effects, state);
    if (quit) {
      onExit();
      return;
    }
    if (stateRef.current) autosave(stateRef.current, engine);
  };

  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    const command = draft.trim();
    if (!command) return;
    const ready = engineRef.current !== null && stateRef.current !== null;
    if (!ready && !MANUAL_COMMANDS.includes(command.toLowerCase())) {
      // Keep what was typed: the game is still loading, and a silently eaten command looks like a bug.
      print("note", [LOADING_NOTE]);
      return;
    }
    setDraft("");
    historyRef.current.push(command);
    historyIndexRef.current = null;
    submit(command);
  };

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    const history = historyRef.current;
    if (event.key === "ArrowUp") {
      event.preventDefault();
      if (!history.length) return;
      const index =
        historyIndexRef.current === null
          ? history.length - 1
          : Math.max(0, historyIndexRef.current - 1);
      historyIndexRef.current = index;
      setDraft(history[index]);
    } else if (event.key === "ArrowDown") {
      event.preventDefault();
      if (historyIndexRef.current === null) return;
      const index = historyIndexRef.current + 1;
      if (index >= history.length) {
        historyIndexRef.current = null;
        setDraft("");
      } else {
        historyIndexRef.current = index;
        setDraft(history[index]);
      }
    }
  };

  return (
    <>
      <div
        ref={consoleRef}
        className={styles.console}
        data-testid="adventure-console"
        onClick={() => {
          if (!window.getSelection()?.toString()) inputRef.current?.focus();
        }}
      >
        <div
          ref={logRef}
          className={styles.log}
          role="log"
          aria-live="polite"
          data-testid="adventure-output"
        >
          <div ref={logContentRef}>
            {lines.map((line) => (
              <div
                key={line.id}
                className={`${styles.line} ${line.kind === "echo" ? styles.echo : line.kind === "note" ? styles.note : ""}`}
              >
                {line.text}
              </div>
            ))}
          </div>
        </div>
        <form className={styles.inputRow} onSubmit={onSubmit}>
          <span className={styles.prompt} aria-hidden="true">
            &gt;
          </span>
          <input
            ref={inputRef}
            className={styles.input}
            data-testid="adventure-input"
            aria-label="Adventure command"
            type="text"
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            onKeyDown={onKeyDown}
            autoFocus
            autoComplete="off"
            autoCapitalize="off"
            autoCorrect="off"
            spellCheck={false}
            enterKeyHint="send"
          />
          <button
            type="button"
            className={styles.manualButton}
            data-testid="adventure-manual-button"
            onClick={() => setManualOpen(true)}
          >
            Manual
          </button>
        </form>
      </div>
      {manualOpen ? <ManualWindow onClose={closeManual} /> : null}
    </>
  );
}
