import { renderHook } from "@testing-library/react-native";
import type { GestureResponderEvent } from "react-native";
import { useGestureDetection } from "./useGestureDetection";

function touch(pageX: number, ...points: number[]) {
  return {
    nativeEvent: {
      pageX,
      pageY: 200,
      touches: points.map((x) => ({ pageX: x, pageY: 200 })),
    },
  } as unknown as GestureResponderEvent;
}

afterEach(() => {
  jest.useRealTimers();
});
it("distinguishes left and right double taps from single taps", async () => {
  jest.useFakeTimers();
  const onTap = jest.fn(),
    onDoubleTap = jest.fn();
  const { result } = await renderHook(() =>
    useGestureDetection({ onTap, onDoubleTap }),
  );
  for (const x of [50, 50, 350, 350, 50]) {
    result.current.handleTouchStart(touch(x, x));
    result.current.handleTouchEnd(touch(x));
  }
  expect(onDoubleTap.mock.calls).toEqual([[false], [true]]);
  expect(onTap).not.toHaveBeenCalled();
  jest.advanceTimersByTime(400);
  expect(onTap).toHaveBeenCalledTimes(1);
});
it("consumes a pinch once and cancels hold, swipe and tap", async () => {
  jest.useFakeTimers();
  const onPinch = jest.fn(),
    other = jest.fn();
  const { result } = await renderHook(() =>
    useGestureDetection({
      onPinch,
      onTap: other,
      onLongPressStart: other,
      onSwipeRight: other,
    }),
  );
  const h = result.current;
  h.handleTouchStart(touch(50, 50));
  h.handleTouchStart(touch(150, 50, 150));
  h.handleTouchMove(touch(200, 50, 200));
  h.handleTouchMove(touch(100, 50, 100));
  h.handleTouchEnd(touch(100, 50));
  jest.advanceTimersByTime(600);
  h.handleTouchEnd(touch(50));
  expect(onPinch.mock.calls).toEqual([[true]]);
  expect(other).not.toHaveBeenCalled();
});
