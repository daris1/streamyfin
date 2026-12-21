// The navigator and floating player add the device's bottom inset separately.
export const MOBILE_TAB_BAR = {
  height: 72,
  iconSize: 29,
  labelSize: 13,
  bottomPadding: 8,
} as const;

export const MOBILE_PILL = {
  borderWidth: 1,
  padding: 3,
  segmentHeight: 36,
  selectedLabel: "text-white font-semibold",
  inactiveLabel: "text-neutral-400",
} as const;
