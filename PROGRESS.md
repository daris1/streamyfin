# Fork status

- Seerr and Diskovarr share connection controls and follow Jellyfin's
  [network selection](docs/local-and-tailscale.md#seerr-and-diskovarr),
  including offline switches. Existing single addresses serve both modes.
  Verify session recovery and first sign-in on each host with a live account.

- Mobile Home shows Continue watching, New movies, New series and Favorites.
  The carousel setting switches between two sizes of compact 16:9 resume cards.
  The three poster rows fit about three titles on phones and more on tablets.
  Expanded New movies, New series and Favorites share Discover’s three-column
  grid with 12-point gaps and rounded 2:3 posters. Recent requests
  retain their sizing. The Expo Router patch uses
  a short opacity animation for Android phone and tablet navigation buttons,
  including the bottom tabs. Home, Discover and Library share
  native header options, button spacing and 24-point icons. Library and
  Discover share the gray video pill with a 44-point track and 36-point selection.
  The mobile tab bar reserves 72 points plus the bottom safe area. Its icons
  and active label sit higher. The mini player uses the same height token.
  Poster rows and their full grids share pages. Favorites uses the signed-in
  Jellyfin user's favorite movies and series. Next up, additional media and
  plugin rows remain available. Server-defined Home layouts keep their order.
- Mobile tabs show Home, Discover, Library and Settings with only the active
  label visible. Discover uses a compass. Its header opens Seerr search or
  the mode sheet. Seerr search hides the full Discover feed including its
  refresh wrapper, so only nonempty movie and series rows stack directly
  below the search bar. Without Seerr, Discover links to plugin setup.
- Library search uses the same poster grid and Jellyfin relevance order.
  All includes the former episode, collection and music results. Movies and
  Series narrow the query. Search filters are temporary. Closing restores
  browsing filters, sort, letter and scroll offset. TV retains its own search.
  Check keyboard dismissal, scroll restoration, result links and requests on
  devices. Automated checks, performance tests and APK builds remain pending.
- Mobile tabs preload the Library screen when the server is reachable.
  The All grid reads saved MMKV filters before its first query, resolves
  exclusions and can page past fully hidden results before the first visit.
  Until layout, up to three rows of visible artwork load from the grid's
  own card URLs. Home no longer runs a separate first-page request.
  First focus rechecks stale pages, exclusions and genre options in the
  background. LibraryChanged still invalidates these queries. A partial All
  result can preview a narrower view while Jellyfin supplies its own pages.
  Device verification remains open for startup cost, initial layout, tab
  switches, saved filters and hidden libraries. No timing measurements,
  automated tests or APK builds were run.

- Phone and TV omit Actors and Studios from Library and Seerr search results.
- Mobile Discover shares the Library video tabs and Home row sizing.
  Compact Seerr request cards show availability and approval states.
  The compact Discover sheet uses Library sheet padding and row sizing.
  It stays open after selecting For you (default) or Popular. The rating
  controls show a filled star and a compact score above a translucent
  slider thumb. The slider label remains available to screen readers.
  Both modes share a device-saved minimum rating, off by default. The slider
  applies on release. Unrated picks drop out when enabled. Weekly keeps its
  original order. Diskovarr uses the available sample and TMDB charts can
  fetch up to five pages per media type automatically. Device checks remain
  for sheet height, switch clipping, gestures, persistence and live rating coverage.
  For you and Based on your favorite genres share the ranked Diskovarr pool,
  media filter and grid navigation. Taste preferences update the combined
  genre row on save. It stays hidden without matching preferred genres.
  [TMDB](docs/diskovarr.md#mobile-discover-charts) supplies weekly rankings,
  Popular and Top rated directly with six-hour caching. Settings → Plugins →
  TMDB validates a key or read token before saving it in device SecureStore.
  Missing or rejected keys link to setup. No charts service is required.
  The mobile detail header omits reporting. Requests, seasons, Jellyfin play,
  recommendation reasons and related titles remain available.
- [Explore genres](docs/diskovarr.md#explore-genres) opens below Top rated
  in Popular. It uses TMDB movie and TV genres, a 100-vote minimum, the
  saved rating threshold and its own All / Movies / Series tabs (default All).
  Live search narrows visible genre names. The genre grid stays on the stack
  beneath title details. Verify scroll and page retention with both native
  header back and Android system back. The device remembers
  All genres or Selected genres. Selected reads the account's Diskovarr taste
  cache. Check live localization, preference changes, pagination and native
  header and sheet behavior on devices. Automated checks and builds remain open.
- Discover prefers wide title artwork, then a backdrop with a logo, then
  the poster and finally a plain backdrop. Diskovarr can supply a backdrop.
  Missing or failed recommendation posters use the same six-hour TMDB
  gallery as details, including language-neutral and alternative images.
  Rows skip unresolved titles and refill from eligible results. The upstream Diskovarr mapper allows null image URLs. No live
  sample from an affected account was available to verify individual titles.
  Device checks remain for secure key management, charts, artwork, trailer
  handoff, request states and responsive grids.
- Mobile Library opens the combined Movie and Series grid. The heart filters
  titles before shuffle. All, Movies and Series offer up to ten translated genre groups from visible libraries.
  Saved selections apply only where available. Grid and shuffle share one OR filter.
  Seven video sorts default to Name. Tap a group or optional filter again to clear it.
  A 1-point #353535 divider appears only above selected filters. Muted purple chips
  wrap onto new lines and keep their close icons. The purple reset icon on the right
  clears genres, Filter by and the heart,
  preserving the current view, sort field and direction.
  Hidden video views are filtered from the combined grid and shuffle.
- Mobile Settings opens Account and three groups (General, Connection, System).
  [Settings guide](docs/settings.md) covers pairing, playback, subtitles, plugins,
  storage, retained preferences and device checks. Reporting and haptics are off.
- [Manual Local and Tailscale selection](docs/local-and-tailscale.md) replaces
  network-based switching on mobile and TV. Cached accounts release the splash
  before probing. Saved endpoints have a 3 s deadline per URL candidate.
  Both mobile profiles default to Auto. Detail controls and player menus
  share Auto, Low, Medium and Max. Old limits migrate on read. Verify profile
  switching and Jellyfin stream negotiation on a device.
- [Mobile OpenSubtitles](docs/settings.md#opensubtitles) verifies keys before
  saving the key, language and optional account in SecureStore. Downloads
  use the selected file_id and an in-memory bearer token if configured.
  A stale token gets one refresh on 401. The sheet reports the failed step,
  HTTP status and a safe category. It validates SRT cues before saving.
  The original failure status was discarded and remains unknown. Direct lookups
  and player fallbacks request and filter for English (default) or German.
  Media options shows the search button below Subtitle or its track card.
  Server tracks and cached downloads share one selection. Search offers
  one Best match or a no-match message. A single
  response is ranked by available movie hash, identity, episode and release
  evidence before popularity. Selected SRT files play from the device cache.
  Native flex gaps keep wrapped labels and actions separate. Media options
  scrolls the title and changing subtitle results together within the sheet.
  Verify live API permissions, quota responses and track selection in both
  mobile players on device.
- [Classic player](docs/player-quick-menus.md) supports pinch, double tap and
  five speed presets. Mobile skips send signed seconds directly to mpv.
  Relative exact seeks accumulate in the engine, including during decode.
  Jellyfin progress reports use the same decoder sample as the UI. Verify
  rapid skips in both directions on direct and transcoded sources on device.
  Audio, CC and HQ open without headings. A divider
  separates subtitle tracks from sync offsets of −3 to +3 seconds in 0.5 s
  steps, including zero. The audio track button uses a speech bubble with five
  waveform bars. The mobile header keeps the episode list and omits the
  previous and next episode buttons and SyncPlay. Autoplay and the end-of-episode
  countdown remain available.
- Mobile movie and series pages crop artwork from the top using safe areas
  and the measured title and action rows. Download, Favorite and Watched
  follow playback before Next Up. Series Play uses the resumable or first
  unplayed episode. Mobile series pages omit Shuffle and the season-wide
  Download and Watched buttons. Individual episode downloads remain available.
  Cast and similar rows are hidden. Movie actor recommendations reuse embedded people when available.
  Verify small screens, large text, search header dismissal, download progress,
  version changes and series toggles on devices.
- Device verification pending for gestures, account switching, TV focus,
  orientation, category genres, filtered shuffle and offline cold starts.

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
- Pending verification in Actions and on devices: warm-cache
  time, APK bytes, cold launch and RAM, playback restoration and TV language picker.
  Compare against upstream base `985dd5aa` under matching conditions.
- Before the next APK build, run the skipped CI checks including
  `components/filters/ActiveLibraryFilters.test.tsx`. On a narrow phone, check
  that “Family & Animation” and other chips wrap without clipping, labels
  and close icons align, and individual removal and icon-only reset work.
