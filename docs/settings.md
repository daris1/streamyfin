# Mobile Settings

The Settings tab opens a profile row and three groups. Each screen uses
the existing navigation stack, list groups and app accent. Only the English
source catalogue is edited here. Crowdin provides the other locales.

| Entry | Controls |
| --- | --- |
| Account | Profile, current server, connection, masked token and logout |
| General → Playback & controls | Player, speed, orientation, automatic playback, resume, still watching, skip lengths, gestures, segment skipping and Chromecast quality |
| General → Audio & subtitles | Audio and subtitle preferences, live subtitle appearance editor and [OpenSubtitles](#opensubtitles) key verification |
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


## OpenSubtitles

In **Audio & subtitles**, enable **Search OpenSubtitles**, enter a consumer
API key and choose **English** (default) or **German** under **Subtitle language**.
Tap **Test & Save** to check access with a fixed movie search in that language
without using a download. A failed check leaves both saved values unchanged.
Successful verification stores the key and language together in Expo SecureStore
on this device and removes
the old mobile settings value. Verify an existing key once to migrate it.
Turning search off keeps the key. Server-locked credentials retain priority.

Open **Media options → Subtitle** on a movie or episode. Search is available
with or without existing tracks. **Search on OpenSubtitles** sends the IMDb ID when available, otherwise
the movie title and year or the series name. Episode searches include season
and episode numbers when known. Direct OpenSubtitles searches, including player
fallbacks, request and display only the saved language (`en` or `de`).
Jellyfin server searches keep their own language selection.

Media options shows at most one **Best match** from the search response.
When a source supplies an OpenSubtitles movie hash, the same request includes
it. Standard Jellyfin sources usually omit this hash. The app compares IMDb
IDs, titles, years, season and episode numbers, filenames, editions and video
sources locally. Downloads and ratings break ties. If there is no reliable
match, the sheet shows a message. Tap the download icon to fetch and select
the SRT file. Saved tracks can be
selected again from the sheet without another download. The file stays in
the device cache and can disappear if the cache is cleared. Local tracks
are available for playback on this device only.

The API key identifies the application. To use your own download allowance,
enter your OpenSubtitles username and password in **Audio & subtitles** and
tap **Test & Save**. Login is verified before storing credentials in device
SecureStore. The token stays in memory. Clear both account fields and save
to return to anonymous downloads, which may share an IP quota. Account
fields are unavailable for server-locked keys and TV.

The sheet reports the failing step and HTTP status when available. Check
login or permissions for 401/403, daily quota for 406 and request throttling
for 429. Key verification does not consume quota or guarantee download access.
See the [API documentation](https://opensubtitles.stoplight.io/docs/opensubtitles-api).
