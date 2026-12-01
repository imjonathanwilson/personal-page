// True when a keyboard event came from somewhere the visitor is typing text, or from inside a window
// that owns the keyboard (marked data-owns-keyboard, such as the Lanternfall manual), so global site shortcuts can
// leave the keystroke alone.
export function isTypingTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  return (
    target instanceof HTMLInputElement ||
    target instanceof HTMLTextAreaElement ||
    target instanceof HTMLSelectElement ||
    target.isContentEditable ||
    target.closest('[data-owns-keyboard]') !== null
  );
}
