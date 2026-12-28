import { useCallback } from "react";
import { useHaptic } from "@/hooks/useHaptic";
import { useSettings } from "@/utils/atoms/settings";

// Relative commands stay in seconds all the way to the engine. The UI clock
// only ticks once a second and cannot be the base for consecutive presses.
export function useVideoNavigation(seekBy: (seconds: number) => void) {
  const { settings } = useSettings();
  const lightHapticFeedback = useHaptic("light");
  const forward = settings?.forwardSkipTime;
  const backward = settings?.rewindSkipTime;

  const handleSeekBackward = useCallback(
    (seconds: number) => seekBy(-seconds),
    [seekBy],
  );

  const handleSkipBackward = useCallback(() => {
    if (!backward) return;
    lightHapticFeedback();
    seekBy(-backward);
  }, [backward, lightHapticFeedback, seekBy]);

  const handleSkipForward = useCallback(() => {
    if (!forward) return;
    lightHapticFeedback();
    seekBy(forward);
  }, [forward, lightHapticFeedback, seekBy]);

  return {
    handleSeekBackward,
    handleSeekForward: seekBy,
    handleSkipBackward,
    handleSkipForward,
  };
}
