import React, { useState, useRef, useCallback, useEffect } from 'react';

interface UseSwipeDownSheetOptions {
  onClose?: () => void;
  enabled?: boolean;
  thresholdPx?: number;
}

const getScrollableParent = (node: HTMLElement | null, boundary: HTMLElement | null): HTMLElement | null => {
  let current = node;
  while (current && current !== boundary) {
    const style = window.getComputedStyle(current);
    const overflowY = style.overflowY;
    const isScrollable = (overflowY === 'auto' || overflowY === 'scroll') && current.scrollHeight > current.clientHeight;
    if (isScrollable) {
      return current;
    }
    current = current.parentElement;
  }
  return null;
};

let activeSheetLockCount = 0;
let prevBodyOverflow = '';
let prevBodyOverscroll = '';
let prevHtmlOverflow = '';
let prevHtmlOverscroll = '';

export const useSwipeDownSheet = ({
  onClose,
  enabled = true,
  thresholdPx = 85
}: UseSwipeDownSheetOptions) => {
  const [dragY, setDragY] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const [isClosing, setIsClosing] = useState(false);
  const [sheetNode, setSheetNode] = useState<HTMLDivElement | null>(null);
  const [backdropNode, setBackdropNode] = useState<HTMLDivElement | null>(null);

  const startXRef = useRef<number | null>(null);
  const startYRef = useRef<number | null>(null);
  const startTimeRef = useRef<number>(0);
  const canDragRef = useRef(false);
  const isDraggingRef = useRef(false);
  const dragYRef = useRef(0);
  const isClosingRef = useRef(false);
  const closingTimerRef = useRef<number | null>(null);

  const resetState = useCallback(() => {
    startXRef.current = null;
    startYRef.current = null;
    canDragRef.current = false;
    isDraggingRef.current = false;
    dragYRef.current = 0;
    setIsDragging(false);
    setDragY(0);
  }, []);

  const triggerClose = useCallback(() => {
    if (!onClose || isClosingRef.current) return;
    isClosingRef.current = true;
    isDraggingRef.current = false;
    setIsClosing(true);
    setIsDragging(false);
    const targetY = typeof window !== 'undefined' ? window.innerHeight * 0.65 : 420;
    dragYRef.current = targetY;
    setDragY(targetY);

    if (closingTimerRef.current) {
      window.clearTimeout(closingTimerRef.current);
    }
    closingTimerRef.current = window.setTimeout(() => {
      onClose();
      isClosingRef.current = false;
      dragYRef.current = 0;
      setIsClosing(false);
      setDragY(0);
    }, 150);
  }, [onClose]);

  // Lock background page scroll & overscroll chaining while sheet is open
  useEffect(() => {
    if (!enabled || typeof document === 'undefined') return;

    if (activeSheetLockCount === 0) {
      prevBodyOverflow = document.body.style.overflow;
      prevBodyOverscroll = document.body.style.overscrollBehavior;
      prevHtmlOverflow = document.documentElement.style.overflow;
      prevHtmlOverscroll = document.documentElement.style.overscrollBehavior;

      document.body.style.overflow = 'hidden';
      document.body.style.overscrollBehavior = 'contain';
      document.documentElement.style.overflow = 'hidden';
      document.documentElement.style.overscrollBehavior = 'contain';
    }
    activeSheetLockCount += 1;

    return () => {
      activeSheetLockCount = Math.max(0, activeSheetLockCount - 1);
      if (activeSheetLockCount === 0) {
        document.body.style.overflow = prevBodyOverflow;
        document.body.style.overscrollBehavior = prevBodyOverscroll;
        document.documentElement.style.overflow = prevHtmlOverflow;
        document.documentElement.style.overscrollBehavior = prevHtmlOverscroll;
      }
    };
  }, [enabled]);

  // Prevent touch scrolling when dragging on the backdrop itself
  useEffect(() => {
    if (!enabled || !backdropNode) return;

    const handleBackdropTouchMove = (e: TouchEvent) => {
      if (e.target === backdropNode && e.cancelable) {
        e.preventDefault();
      }
    };

    backdropNode.addEventListener('touchmove', handleBackdropTouchMove, { passive: false });
    return () => {
      backdropNode.removeEventListener('touchmove', handleBackdropTouchMove);
    };
  }, [enabled, backdropNode]);

  // Cleanup timer on unmount
  useEffect(() => {
    return () => {
      if (closingTimerRef.current) {
        window.clearTimeout(closingTimerRef.current);
      }
    };
  }, []);

  // Attach native non-passive touch listeners to sheet node so sliding down never scrolls the background page
  useEffect(() => {
    if (!enabled || !onClose || !sheetNode) return;

    const handleTouchStart = (e: TouchEvent) => {
      if (isClosingRef.current || e.touches.length !== 1) return;

      const target = e.target as HTMLElement | null;
      const tag = target?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') {
        canDragRef.current = false;
        return;
      }
      if (target?.closest('[data-no-sheet-drag]')) {
        canDragRef.current = false;
        return;
      }

      const isHandle = !!target?.closest('[data-sheet-handle]');
      const scrollableChild = getScrollableParent(target, sheetNode);

      const atTop =
        sheetNode.scrollTop <= 1 &&
        (!scrollableChild || scrollableChild.scrollTop <= 1);

      if (!isHandle && !atTop) {
        canDragRef.current = false;
        return;
      }

      startXRef.current = e.touches[0].clientX;
      startTimeRef.current = Date.now();
      startYRef.current = e.touches[0].clientY;
      canDragRef.current = true;
      isDraggingRef.current = false;
    };

    const handleTouchMove = (e: TouchEvent) => {
      if (!canDragRef.current || startYRef.current === null || startXRef.current === null || isClosingRef.current) {
        return;
      }

      const deltaY = e.touches[0].clientY - startYRef.current;
      const deltaX = Math.abs(e.touches[0].clientX - startXRef.current);

      // Ignore horizontal swipes (e.g., horizontal filter/swatch carousels)
      if (!isDraggingRef.current && deltaX > Math.abs(deltaY) && deltaX > 6) {
        canDragRef.current = false;
        return;
      }

      // Moving upward before dragging down -> allow normal inner scrolling
      if (deltaY <= 0 && !isDraggingRef.current) {
        canDragRef.current = false;
        return;
      }

      if (deltaY > 4 || isDraggingRef.current) {
        if (e.cancelable) {
          e.preventDefault();
        }
        e.stopPropagation();
        const clamped = Math.max(0, deltaY);
        isDraggingRef.current = true;
        dragYRef.current = clamped;
        setIsDragging(true);
        setDragY(clamped);
      }
    };

    const handleTouchEnd = (e: TouchEvent) => {
      if (!canDragRef.current || isClosingRef.current) {
        resetState();
        return;
      }

      const moved = dragYRef.current;
      const elapsed = Math.max(1, Date.now() - startTimeRef.current);
      const velocity = moved / elapsed;

      if (moved > 4) {
        e.stopPropagation();
      }

      if (moved >= thresholdPx || (velocity > 0.55 && moved > 28)) {
        triggerClose();
      } else {
        resetState();
      }
    };

    sheetNode.addEventListener('touchstart', handleTouchStart, { passive: true });
    sheetNode.addEventListener('touchmove', handleTouchMove, { passive: false });
    sheetNode.addEventListener('touchend', handleTouchEnd, { passive: true });
    sheetNode.addEventListener('touchcancel', resetState, { passive: true });

    return () => {
      sheetNode.removeEventListener('touchstart', handleTouchStart);
      sheetNode.removeEventListener('touchmove', handleTouchMove);
      sheetNode.removeEventListener('touchend', handleTouchEnd);
      sheetNode.removeEventListener('touchcancel', resetState);
    };
  }, [enabled, onClose, sheetNode, thresholdPx, triggerClose, resetState]);

  // Also support mouse/pen pointer drag specifically on the drag-handle pill
  const onHandlePointerDown = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      if (!enabled || !onClose || isClosingRef.current || e.pointerType === 'touch') return;
      e.preventDefault();
      e.stopPropagation();
      const startY = e.clientY;
      const startTime = Date.now();
      isDraggingRef.current = true;
      setIsDragging(true);

      const handleMove = (ev: PointerEvent) => {
        const delta = Math.max(0, ev.clientY - startY);
        dragYRef.current = delta;
        setDragY(delta);
      };

      const handleUp = (ev: PointerEvent) => {
        window.removeEventListener('pointermove', handleMove);
        window.removeEventListener('pointerup', handleUp);
        window.removeEventListener('pointercancel', handleUp);
        const delta = Math.max(0, ev.clientY - startY);
        const velocity = delta / Math.max(1, Date.now() - startTime);
        if (delta >= thresholdPx || (velocity > 0.55 && delta > 28)) {
          triggerClose();
        } else {
          resetState();
        }
      };

      window.addEventListener('pointermove', handleMove);
      window.addEventListener('pointerup', handleUp);
      window.addEventListener('pointercancel', handleUp);
    },
    [enabled, onClose, thresholdPx, triggerClose, resetState]
  );

  const sheetProps = enabled
    ? {
        ref: setSheetNode,
        style: {
          transform: dragY > 0 ? `translateY(${dragY}px)` : undefined,
          transition: isDragging ? 'none' : 'transform 220ms cubic-bezier(0.16, 1, 0.3, 1)',
          overscrollBehavior: 'contain',
        } as React.CSSProperties,
      }
    : {};

  const handleProps = enabled
    ? {
        'data-sheet-handle': 'true',
        onPointerDown: onHandlePointerDown,
        style: {
          touchAction: 'none',
        } as React.CSSProperties,
      }
    : {};

  const backdropStyle: React.CSSProperties | undefined = enabled
    ? {
        overscrollBehavior: 'contain',
        ...(dragY > 0
          ? {
              opacity: Math.max(0.2, 1 - dragY / 420),
              transition: isDragging ? 'none' : 'opacity 200ms ease',
            }
          : {}),
      }
    : undefined;

  const backdropProps = enabled
    ? {
        ref: setBackdropNode,
        style: backdropStyle,
      }
    : {};

  return {
    sheetProps,
    handleProps,
    backdropStyle,
    backdropProps,
    dragY,
  };
};
