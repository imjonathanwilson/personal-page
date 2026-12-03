export type WindowPosition = { left: number; top: number }
export type WindowSize = { width: number; height: number }

// Keeps a window of the given size entirely inside the viewport. A window larger than the
// viewport pins to the top-left corner so its title bar stays reachable.
export function clampWindowPosition(position: WindowPosition, size: WindowSize, viewport: WindowSize): WindowPosition {
  return {
    left: Math.max(0, Math.min(position.left, viewport.width - size.width)),
    top: Math.max(0, Math.min(position.top, viewport.height - size.height)),
  }
}
