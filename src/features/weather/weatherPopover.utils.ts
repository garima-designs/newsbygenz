export interface TriggerRect {
  top: number;
  left: number;
  right: number;
  bottom: number;
}

export interface ViewportSize {
  width: number;
  height: number;
}

export interface PopoverLayout {
  isMobileModal: boolean;
  top: number;
  left: number;
}

export const POPOVER_WIDTH = 280;
export const POPOVER_ESTIMATED_HEIGHT = 212;
const VIEWPORT_MARGIN = 12;
const TRIGGER_GAP = 8;

/**
 * Computes clamped fixed coordinates for the weather popover on tablet/desktop,
 * flipping above the chip if near the bottom edge and shifting inside viewport bounds
 * if near the left/right edges. Below 768px, switches to centered modal layout.
 */
export function computeWeatherPopoverPosition(
  trigger: TriggerRect,
  viewport: ViewportSize,
  popoverWidth: number = POPOVER_WIDTH,
  popoverHeight: number = POPOVER_ESTIMATED_HEIGHT
): PopoverLayout {
  if (viewport.width < 768) {
    return { isMobileModal: true, top: 0, left: 0 };
  }

  let left = trigger.left;
  if (left + popoverWidth > viewport.width - VIEWPORT_MARGIN) {
    left = trigger.right - popoverWidth;
  }
  left = Math.max(VIEWPORT_MARGIN, Math.min(left, viewport.width - popoverWidth - VIEWPORT_MARGIN));

  let top = trigger.bottom + TRIGGER_GAP;
  if (top + popoverHeight > viewport.height - VIEWPORT_MARGIN) {
    top = Math.max(VIEWPORT_MARGIN, trigger.top - popoverHeight - TRIGGER_GAP);
  }

  return {
    isMobileModal: false,
    top: Math.round(top),
    left: Math.round(left),
  };
}
