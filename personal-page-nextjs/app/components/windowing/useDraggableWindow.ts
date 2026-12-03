'use client'

import { useLayoutEffect, useRef, useState } from 'react'
import type { CSSProperties, PointerEvent as ReactPointerEvent, RefObject } from 'react'
import { MOBILE_QUERY } from '../FsnScene/useIsMobile'
import { clampWindowPosition } from './clampWindowPosition'
import type { WindowPosition } from './clampWindowPosition'

interface DraggableWindowOptions {
  // No dragging at all (the phone layouts fill the screen); any saved position is ignored.
  disabled?: boolean
  // When this value changes the window forgets where it was dragged to.
  resetKey?: unknown
}

interface DraggableWindow {
  position: WindowPosition | null
  // Inline style that pins the window at its dragged position; undefined until it was dragged.
  style: CSSProperties | undefined
  titleBarProps: {
    onPointerDown: (event: ReactPointerEvent<HTMLElement>) => void
    onPointerMove: (event: ReactPointerEvent<HTMLElement>) => void
    onPointerUp: () => void
    onPointerCancel: () => void
  }
  isDragged: boolean
}

// Lets a fixed- or absolute-positioned window be moved by its title bar and keeps it inside the viewport.
// Presses on buttons in the title bar do not start a drag.
export function useDraggableWindow(
  windowRef: RefObject<HTMLElement | null>,
  { disabled = false, resetKey }: DraggableWindowOptions = {},
): DraggableWindow {
  const [position, setPosition] = useState<WindowPosition | null>(null)
  const [appliedResetKey, setAppliedResetKey] = useState(resetKey)
  const dragRef = useRef<{ offsetX: number; offsetY: number } | null>(null)

  // Adjusting state while rendering (instead of in an effect) avoids one frame at the old position.
  if (!Object.is(appliedResetKey, resetKey)) {
    setAppliedResetKey(resetKey)
    setPosition(null)
  }

  // Keep a dragged window on screen after a resize or when its size changes. The phone layout fills the screen
  // and ignores the saved position, so measuring it then would clamp the position to the corner for good.
  useLayoutEffect(() => {
    if (!position || disabled) return
    const clampIntoViewport = () => {
      const element = windowRef.current
      // The resize event can land before React learns the layout became the phone one.
      if (!element || window.matchMedia(MOBILE_QUERY).matches) return
      const rect = element.getBoundingClientRect()
      const clamped = clampWindowPosition(
        position,
        { width: rect.width, height: rect.height },
        { width: window.innerWidth, height: window.innerHeight },
      )
      if (clamped.left !== position.left || clamped.top !== position.top) setPosition(clamped)
    }
    clampIntoViewport()
    window.addEventListener('resize', clampIntoViewport)
    // A window that grows (the manual unrolling) can run past the bottom edge without any viewport resize.
    const observer = new ResizeObserver(clampIntoViewport)
    if (windowRef.current) observer.observe(windowRef.current)
    return () => {
      window.removeEventListener('resize', clampIntoViewport)
      observer.disconnect()
    }
  }, [position, disabled, windowRef])

  const onPointerDown = (event: ReactPointerEvent<HTMLElement>) => {
    if (disabled || event.button !== 0) return
    if (event.target instanceof HTMLElement && event.target.closest('button')) return
    const element = windowRef.current
    if (!element) return
    const rect = element.getBoundingClientRect()
    dragRef.current = {
      offsetX: event.clientX - rect.left,
      offsetY: event.clientY - rect.top,
    }
    setPosition({ left: rect.left, top: rect.top })
    event.currentTarget.setPointerCapture(event.pointerId)
  }

  const onPointerMove = (event: ReactPointerEvent<HTMLElement>) => {
    const drag = dragRef.current
    const element = windowRef.current
    if (!drag || !element) return
    const rect = element.getBoundingClientRect()
    setPosition(
      clampWindowPosition(
        { left: event.clientX - drag.offsetX, top: event.clientY - drag.offsetY },
        { width: rect.width, height: rect.height },
        { width: window.innerWidth, height: window.innerHeight },
      ),
    )
  }

  const endDrag = () => {
    dragRef.current = null
  }

  const isDragged = position !== null && !disabled
  const style: CSSProperties | undefined =
    position && !disabled ? { left: position.left, top: position.top, transform: 'none' } : undefined

  return {
    position,
    style,
    titleBarProps: { onPointerDown, onPointerMove, onPointerUp: endDrag, onPointerCancel: endDrag },
    isDragged,
  }
}
