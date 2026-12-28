import { renderHook } from "@testing-library/react-native";
import { useVideoNavigation } from "./useVideoNavigation";

jest.mock("@/hooks/useHaptic", () => ({ useHaptic: () => jest.fn() }));
jest.mock("@/utils/atoms/settings", () => ({
  useSettings: () => ({
    settings: { forwardSkipTime: 10, rewindSkipTime: 10 },
  }),
}));

test("forwards every signed skip without waiting for a progress tick", async () => {
  const seekBy = jest.fn();
  const { result } = await renderHook(() => useVideoNavigation(seekBy));
  const { handleSkipForward, handleSkipBackward } = result.current;
  for (let i = 0; i < 3; i++) handleSkipForward();
  for (let i = 0; i < 3; i++) handleSkipBackward();
  expect(seekBy.mock.calls).toEqual([[10], [10], [10], [-10], [-10], [-10]]);
});
