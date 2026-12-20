# Fork status

- Build Apps on relevant pushes to develop/master or manual dispatch produces
  `streamyfin-arm64-release` (APK + SHA256SUMS, 7 days). CI uses Expo's default
  test signing. Use the protected EAS release flow for distribution.
- Multi-platform builds require manual `all_platforms` or applying the `build-all`
  PR label. `full_build` bypasses repacking in that pipeline.
- Quality checks share one frozen install. Biome checks lint and formatting.
  Lockfile and patch checks moved into the gate. Keep runtime peers including
  tab-view and pager-view. No dependency was proven removable.
- Removed 17 unused assets (15,347,070 bytes). Language choices live with settings
  imports. Player preferences and the native report queue initialize on mount.
- SDK package is android-37.0, Expo compileSdk is 37. Crowdin is manual and
  requires CROWDIN_PROJECT_ID and CROWDIN_PERSONAL_TOKEN. Seerr refresh is manual.
  Discord and upstream-only conflict labeling are disabled.
- Pending verification in Actions and on devices: first ARM64 build, warm-cache
  time, APK bytes, cold launch and RAM, playback restoration and TV language picker.
  Compare against upstream base `985dd5aa` under matching conditions.
