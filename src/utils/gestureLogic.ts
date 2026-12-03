export const MOBILE_TABLET_MAX_WIDTH = 1023;
export const SWIPE_THRESHOLD_PX = 56;
export const HORIZONTAL_RATIO = 1.35;

export type SwipeAction = 'open' | 'close' | 'none';

export function isMobileOrTabletViewport(viewportWidth: number): boolean {
  return viewportWidth > 0 && viewportWidth <= MOBILE_TABLET_MAX_WIDTH;
}

export function evaluateRightSidebarSwipe(params: {
  isOpen: boolean;
  viewportWidth: number;
  deltaX: number;
  deltaY: number;
  activeScreen: string;
  startedInInteractiveControl?: boolean;
  isBlockedByOverlay?: boolean;
}): SwipeAction {
  const {
    isOpen,
    viewportWidth,
    deltaX,
    deltaY,
    activeScreen,
    startedInInteractiveControl = false,
    isBlockedByOverlay = false,
  } = params;

  if (!isMobileOrTabletViewport(viewportWidth) || isBlockedByOverlay) {
    return 'none';
  }

  const absX = Math.abs(deltaX);
  const absY = Math.abs(deltaY);
  if (absX < SWIPE_THRESHOLD_PX || absX <= absY * HORIZONTAL_RATIO) {
    return 'none';
  }

  if (isOpen) {
    return deltaX >= SWIPE_THRESHOLD_PX ? 'close' : 'none';
  }

  if (startedInInteractiveControl) {
    return 'none';
  }

  if (activeScreen !== 'home' && activeScreen !== 'references') {
    return 'none';
  }

  return deltaX <= -SWIPE_THRESHOLD_PX ? 'open' : 'none';
}

export function computeLiveDrawerTranslatePx(params: {
  isOpen: boolean;
  drawerWidth: number;
  dragDeltaX: number;
}): number {
  const { isOpen, drawerWidth, dragDeltaX } = params;
  const safeWidth = Math.max(240, drawerWidth);

  if (isOpen) {
    if (dragDeltaX <= 0) return 0;
    return Math.min(safeWidth, dragDeltaX);
  }

  if (dragDeltaX >= 0) return safeWidth;
  return Math.max(0, safeWidth + dragDeltaX);
}
