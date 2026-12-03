'use client'

import { ReactNode, useRef } from 'react'
import { findNode } from '../../content/fsTree'
import { useFsn } from '../FsnScene'
import { useIsMobile } from '../FsnScene/useIsMobile'
import { useDraggableWindow } from '../windowing/useDraggableWindow'
import TerminalHeader from './TerminalHeader'
import styles from './TerminalWindow.module.css'

interface TerminalWindowProps {
  children: ReactNode
}

export default function TerminalWindow({ children }: TerminalWindowProps) {
  const { terminalMinimized, setTerminalMinimized, openFilePath, closeFile } = useFsn()
  const isMobile = useIsMobile()
  const terminalRef = useRef<HTMLDivElement>(null)
  const gameOpen = Boolean(openFilePath && findNode(openFilePath)?.program === 'adventure')
  // Opening or closing the game puts the window back where it belongs (centered, or docked on the right).
  const {
    style: draggedStyle,
    titleBarProps,
    isDragged,
  } = useDraggableWindow(terminalRef, {
    disabled: isMobile,
    resetKey: gameOpen,
  })
  // Phones keep the bottom sheet; on desktop the game plays in a centered window and any dragged window floats.
  const floating = !isMobile && (gameOpen || isDragged)

  return (
    <div
      ref={terminalRef}
      className={[
        styles.terminal,
        floating ? styles.floating : '',
        floating && gameOpen ? styles.game : '',
        terminalMinimized ? styles.minimized : '',
      ].join(' ')}
      style={draggedStyle}
      data-testid="terminal-panel"
      data-minimized={terminalMinimized}
      data-floating={floating}
    >
      <TerminalHeader
        minimized={terminalMinimized}
        draggable={!isMobile}
        dragProps={titleBarProps}
        // Red closes the open file (the game autosaves); with nothing open there is nothing to close, so it minimizes.
        onClose={() => (openFilePath ? closeFile() : setTerminalMinimized(true))}
        onMinimize={() => setTerminalMinimized(true)}
        onRestore={() => setTerminalMinimized(false)}
      />
      <div className={styles.body}>{children}</div>
    </div>
  )
}
