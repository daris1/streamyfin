# Mobile Settings

The Settings tab opens a profile row and three groups. Each screen uses
the existing navigation stack, list groups and app accent. Only the English
source catalogue is edited here. Crowdin provides the other locales.

| Entry | Controls |
| --- | --- |
| Account | Profile, current server, connection, masked token and logout |
| General → Playback & controls | Player, speed, orientation, automatic playback, resume, still watching, skip lengths, gestures, segment skipping and Chromecast quality |
| General → Audio & subtitles | Audio and subtitle preferences, live subtitle appearance editor and OpenSubtitles with a masked key |
| General → Appearance | Home rows and individual library visibility |
| General → Language | System language and supported app languages |
| Connection → Network | [Manual endpoints and quality profiles](local-and-tailscale.md) |
| Connection → Device pairing | Authorize Quick Connect or log in on TV |
| System → Storage & downloads | Download size, quality, iOS Live Activity and confirmed deletion |
| System → Plugins | [Diskovarr](diskovarr.md), Seerr, Streamystats, Marlin Search, KefinTweaks, Wikidata and server refresh |
| System → About | Native version and build, Git revision when supplied by the build |

Downloads follow playback quality until a separate download cap is selected.
Auto downloads at Maximum. Existing files and their recorded tracks are unchanged.
Both phone players accept the gesture settings. Live playback still limits seeking.
See [player controls](player-quick-menus.md).

The effective settings disable custom links, remote session actions, haptics,
crash reporting and subtitle-triggered restarts, and use automatic audio
transcoding. The app skips Sentry initialization. Local logging stays active.
Technical tuning and header editors are hidden. Existing header values remain
scoped to their services. TV retains its own focus and security controls.

## Device checks before distribution

- Open every entry and navigate back on a small phone and tablet. Check large
  text, keyboard dismissal, rotation and scrolling. Check TV focus separately.
- Switch between Classic and Native, test the five speeds and gestures, change
  audio and subtitle tracks, edit the preview, and search with OpenSubtitles.
- Hide a library, check combined browsing, favorites and shuffle, then restore it.
- Restart with two quality profiles, test both addresses and repeat the
  [offline checks](local-and-tailscale.md#device-checks) with both unreachable.
- Verify plugin sign-in, pairing and download playback. Cancel deletion before
  confirming it on a test account containing only disposable files.
