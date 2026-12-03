'use client'

import { useRef } from 'react'
import type { PointerEvent as ReactPointerEvent } from 'react'
import styles from './TerminalWindow.module.css'

// Farther than this between press and release and a press on the minimized header was a drag, not a click
const CLICK_SLOP = 4

interface DragProps {
  onPointerDown: (event: ReactPointerEvent<HTMLElement>) => void
  onPointerMove: (event: ReactPointerEvent<HTMLElement>) => void
  onPointerUp: () => void
  onPointerCancel: () => void
}

interface TerminalHeaderProps {
  minimized: boolean
  draggable: boolean
  dragProps: DragProps
  onClose: () => void
  onMinimize: () => void
  onRestore: () => void
}

export default function TerminalHeader({ minimized, draggable, dragProps, onClose, onMinimize, onRestore }: TerminalHeaderProps) {
  const pressRef = useRef<{ x: number; y: number; moved: boolean } | null>(null)

  const handlePointerDown = (event: ReactPointerEvent<HTMLElement>) => {
    pressRef.current = { x: event.clientX, y: event.clientY, moved: false }
    dragProps.onPointerDown(event)
  }

  const handlePointerMove = (event: ReactPointerEvent<HTMLElement>) => {
    const press = pressRef.current
    if (press && Math.hypot(event.clientX - press.x, event.clientY - press.y) > CLICK_SLOP) press.moved = true
    dragProps.onPointerMove(event)
  }

  const handleClick = () => {
    const wasDragged = pressRef.current?.moved ?? false
    pressRef.current = null
    if (minimized && !wasDragged) onRestore()
  }

  return (
    <div
      className={`${styles.header} ${minimized ? styles.headerMinimized : ''} ${draggable ? styles.headerDraggable : ''}`}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={dragProps.onPointerUp}
      onPointerCancel={dragProps.onPointerCancel}
      onClick={handleClick}
    >
      <div className={styles.controls}>
        <button
          type="button"
          className={`${styles.button} ${styles.buttonRed}`}
          data-testid="terminal-close"
          aria-label="Close"
          onClick={(event) => {
            event.stopPropagation()
            onClose()
          }}
        />
        <button
          type="button"
          className={`${styles.button} ${styles.buttonYellow}`}
          data-testid="terminal-minimize"
          aria-label="Minimize terminal"
          onClick={(event) => {
            event.stopPropagation()
            onMinimize()
          }}
        />
        <div className={`${styles.button} ${styles.buttonGreen}`} />
      </div>
      <div className={styles.title}>jonathan-wilson@homepage:~</div>
      {minimized && (
        <button
          type="button"
          className={styles.restore}
          data-testid="terminal-restore"
          aria-label="Restore terminal"
          onClick={(event) => {
            event.stopPropagation()
            onRestore()
          }}
        >
          [+]
        </button>
      )}
    </div>
  )
}
