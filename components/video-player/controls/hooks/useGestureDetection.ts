import { useCallback, useEffect, useRef } from "react";
import type { GestureResponderEvent } from "react-native";
import { CONTROLS_CONSTANTS } from "../constants";

function distance(event: GestureResponderEvent) {
  const [a, b] = event.nativeEvent.touches;
  return Math.hypot(a.pageX - b.pageX, a.pageY - b.pageY);
}

export interface SwipeGestureOptions {
  minDistance?: number;
  maxDuration?: number;
  longPressDuration?: number;
  onSwipeLeft?: () => void;
  onSwipeRight?: () => void;
  onVerticalDragStart?: (side: "left" | "right", initialY: number) => void;
  onVerticalDragMove?: (
    side: "left" | "right",
    deltaY: number,
    currentY: number,
  ) => void;
  onVerticalDragEnd?: (side: "left" | "right") => void;
  onPinch?: (fill: boolean) => void;
  onDoubleTap?: (right: boolean) => void;
  onTap?: () => void;
  onLongPressStart?: () => void;
  onLongPressEnd?: () => void;
  windowWidth?: number;
  windowHeight?: number;
}

export const useGestureDetection = ({
  minDistance = 50,
  maxDuration = 800,
  longPressDuration = 500,
  onSwipeLeft,
  onSwipeRight,
  onVerticalDragStart,
  onVerticalDragMove,
  onVerticalDragEnd,
  onTap,
  onDoubleTap,
  onPinch,
  onLongPressStart,
  onLongPressEnd,
  windowWidth = 400,
  windowHeight = 800,
}: SwipeGestureOptions = {}) => {
  const touchStartTime = useRef(0);
  const touchStartPosition = useRef({ x: 0, y: 0 });
  const lastTouchPosition = useRef({ x: 0, y: 0 });
  const isDragging = useRef(false);
  const dragSide = useRef<"left" | "right" | null>(null);
  const hasMovedEnough = useRef(false);
  const gestureType = useRef<"none" | "horizontal" | "vertical">("none");
  const shouldIgnoreTouch = useRef(false);
  const longPressTimeout = useRef<number | null>(null);
  const isLongPressing = useRef(false);

  const cancelLongPressTimer = useCallback(() => {
    if (longPressTimeout.current !== null) {
      clearTimeout(longPressTimeout.current);
      longPressTimeout.current = null;
    }
  }, []);

  const pending = useRef<{
    timer: ReturnType<typeof setTimeout>;
    right: boolean;
  } | null>(null);
  const pinch = useRef<number | null>(null);
  const cancelTap = useCallback(() => {
    if (pending.current) clearTimeout(pending.current.timer);
    pending.current = null;
  }, []);
  useEffect(
    () => () => {
      cancelLongPressTimer();
      cancelTap();
    },
    [cancelLongPressTimer, cancelTap],
  );

  // A cancelled touch never delivers touchEnd, so release whatever is
  // engaged without treating it as a tap or swipe
  const handleTouchCancel = useCallback(() => {
    cancelLongPressTimer();
    cancelTap();
    pinch.current = null;
    if (isLongPressing.current) {
      isLongPressing.current = false;
      onLongPressEnd?.();
    }
    if (isDragging.current && dragSide.current) {
      onVerticalDragEnd?.(dragSide.current);
    }
    isDragging.current = false;
    dragSide.current = null;
    hasMovedEnough.current = false;
    gestureType.current = "none";
    shouldIgnoreTouch.current = false;
  }, [cancelTap, cancelLongPressTimer, onLongPressEnd, onVerticalDragEnd]);

  const handleTouchStart = useCallback(
    (event: GestureResponderEvent) => {
      const touches = event.nativeEvent.touches;
      if (touches.length > 1) {
        handleTouchCancel();
        pinch.current = touches.length === 2 ? distance(event) : 0;
        return;
      }
      // A held long press owns the gesture, so ignore extra touches
      if (isLongPressing.current) {
        return;
      }

      const startY = event.nativeEvent.pageY;

      // Define exclusion zones (15% from top and bottom)
      const topExclusionZone = windowHeight * 0.15;
      const bottomExclusionZone = windowHeight * 0.85;

      // Check if touch started in exclusion zones
      if (startY < topExclusionZone || startY > bottomExclusionZone) {
        shouldIgnoreTouch.current = true;
        return;
      }

      shouldIgnoreTouch.current = false;
      touchStartTime.current = Date.now();
      touchStartPosition.current = {
        x: event.nativeEvent.pageX,
        y: startY,
      };
      lastTouchPosition.current = {
        x: event.nativeEvent.pageX,
        y: startY,
      };
      isDragging.current = false;
      dragSide.current = null;
      hasMovedEnough.current = false;
      gestureType.current = "none";

      cancelLongPressTimer();
      isLongPressing.current = false;
      if (onLongPressStart) {
        longPressTimeout.current = setTimeout(() => {
          longPressTimeout.current = null;
          isLongPressing.current = true;
          onLongPressStart();
        }, longPressDuration) as unknown as number;
      }
    },
    [
      handleTouchCancel,
      windowHeight,
      cancelLongPressTimer,
      longPressDuration,
      onLongPressStart,
    ],
  );

  const handleTouchMove = useCallback(
    (event: GestureResponderEvent) => {
      if (pinch.current !== null) {
        if (pinch.current && event.nativeEvent.touches.length === 2) {
          const scale = distance(event) / pinch.current;
          if (
            scale > CONTROLS_CONSTANTS.PINCH_IN ||
            scale < CONTROLS_CONSTANTS.PINCH_OUT
          ) {
            pinch.current = 0;
            onPinch?.(scale > 1);
          }
        }
        return;
      }
      // Ignore touch if it started in exclusion zone
      if (shouldIgnoreTouch.current) {
        return;
      }

      // Ignore movement while a long press is held
      if (isLongPressing.current) {
        return;
      }

      const currentPosition = {
        x: event.nativeEvent.pageX,
        y: event.nativeEvent.pageY,
      };

      const deltaX = currentPosition.x - touchStartPosition.current.x;
      const deltaY = currentPosition.y - touchStartPosition.current.y;
      const absX = Math.abs(deltaX);
      const absY = Math.abs(deltaY);
      const totalDistance = Math.sqrt(deltaX * deltaX + deltaY * deltaY);

      // Lower threshold for starting gestures - make it more sensitive
      if (!hasMovedEnough.current && totalDistance > 8) {
        hasMovedEnough.current = true;
        cancelTap();
        // Movement means this is a swipe or drag, not a long press
        cancelLongPressTimer();

        // Determine gesture type based on initial movement direction
        if (absY > absX && absY > 5) {
          // Vertical gesture - start drag immediately
          gestureType.current = "vertical";
          const side =
            touchStartPosition.current.x < windowWidth / 2 ? "left" : "right";
          isDragging.current = true;
          dragSide.current = side;
          onVerticalDragStart?.(side, touchStartPosition.current.y);
        } else if (absX > absY && absX > 10) {
          // Horizontal gesture - mark for discrete swipe
          gestureType.current = "horizontal";
        }
      }

      // Continue vertical drag if already dragging
      if (
        isDragging.current &&
        dragSide.current &&
        gestureType.current === "vertical"
      ) {
        const deltaFromStart = currentPosition.y - touchStartPosition.current.y;
        onVerticalDragMove?.(
          dragSide.current,
          deltaFromStart,
          currentPosition.y,
        );
      }

      lastTouchPosition.current = currentPosition;
    },
    [
      onPinch,
      cancelTap,
      onVerticalDragStart,
      onVerticalDragMove,
      windowWidth,
      cancelLongPressTimer,
    ],
  );

  const handleTouchEnd = useCallback(
    (event: GestureResponderEvent) => {
      if (pinch.current !== null) {
        if (!event.nativeEvent.touches.length) pinch.current = null;
        return;
      }
      if (shouldIgnoreTouch.current) {
        shouldIgnoreTouch.current = false;
        return;
      }

      cancelLongPressTimer();

      // Release the long press without treating it as a tap or swipe
      if (isLongPressing.current) {
        isLongPressing.current = false;
        hasMovedEnough.current = false;
        gestureType.current = "none";
        onLongPressEnd?.();
        return;
      }

      const touchEndTime = Date.now();
      const touchEndPosition = {
        x: event.nativeEvent.pageX,
        y: event.nativeEvent.pageY,
      };

      const touchDuration = touchEndTime - touchStartTime.current;
      const deltaX = touchEndPosition.x - touchStartPosition.current.x;
      const deltaY = touchEndPosition.y - touchStartPosition.current.y;
      const absX = Math.abs(deltaX);
      const absY = Math.abs(deltaY);
      const totalDistance = Math.sqrt(deltaX * deltaX + deltaY * deltaY);

      // End vertical drag if we were dragging
      if (
        isDragging.current &&
        dragSide.current &&
        gestureType.current === "vertical"
      ) {
        onVerticalDragEnd?.(dragSide.current);
        isDragging.current = false;
        dragSide.current = null;
        hasMovedEnough.current = false;
        gestureType.current = "none";
        return;
      }

      // Check if gesture is too long for discrete actions
      if (touchDuration > maxDuration) {
        hasMovedEnough.current = false;
        gestureType.current = "none";
        return;
      }

      // Handle discrete horizontal swipes (for skip) only if it was marked as horizontal
      if (
        gestureType.current === "horizontal" &&
        hasMovedEnough.current &&
        absX > absY &&
        totalDistance > minDistance
      ) {
        if (deltaX > 0) {
          onSwipeRight?.();
        } else {
          onSwipeLeft?.();
        }
      } else if (
        !hasMovedEnough.current &&
        touchDuration < 300 &&
        totalDistance < 10
      ) {
        // It's a tap - short duration and small movement
        const right = touchStartPosition.current.x >= windowWidth / 2;
        if (!onDoubleTap) onTap?.();
        else if (pending.current?.right === right) {
          cancelTap();
          onDoubleTap(right);
        } else {
          cancelTap();
          pending.current = {
            right,
            timer: setTimeout(() => {
              pending.current = null;
              onTap?.();
            }, CONTROLS_CONSTANTS.DOUBLE_TAP_MS),
          };
        }
      }

      hasMovedEnough.current = false;
      gestureType.current = "none";
    },
    [
      cancelTap,
      onDoubleTap,
      windowWidth,
      maxDuration,
      minDistance,
      onSwipeLeft,
      onSwipeRight,
      onVerticalDragEnd,
      onTap,
      onLongPressEnd,
      cancelLongPressTimer,
    ],
  );

  return {
    handleTouchStart,
    handleTouchMove,
    handleTouchEnd,
    handleTouchCancel,
  };
};
