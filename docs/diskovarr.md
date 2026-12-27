# Diskovarr on phones and tablets

## Server setup

1. Follow the [official installation guide](https://github.com/Lebbitheplow/diskovarr#installation). Persist the data directory and keep the session secret stable. The default port is 3232. Use HTTPS with a trusted certificate. A proxy must forward the API and auth paths, cookies and the original scheme. Enter the final URL directly because the client refuses redirects.
2. In Diskovarr under **Admin → Connections → Jellyfin**, add the same server used by Streamyfin and a Jellyfin Dashboard API key. Test and enable it. Include every relevant movie and series library in sync. Let the library and played states finish syncing. Correct TMDB identifiers are important for matching.
3. Configure TMDB and enable Discover. The [upstream README](https://github.com/Lebbitheplow/diskovarr#features) also describes a request service for the web interface. Configure Seerr there if required by your version. The checked recommendation route tests Discover and TMDB. Streamyfin sends requests through its existing Seerr connection.
4. Enable Seerr in Streamyfin first. In **Settings → System → Plugins → Diskovarr**, enable the plugin, enter the [local and Tailscale addresses](local-and-tailscale.md#seerr-and-diskovarr) without an API suffix and tap **Save & connect**. If prompted, enter the current Jellyfin account's password and tap **Save & connect** again. Tap **Connection status** to sign in again. Only use a trusted Diskovarr server. HTTP exposes both the password and cookie on the network. Never put credentials in the URL.

## Behaviour

Streamyfin keeps both addresses and the enable switch per Jellyfin account. The app sends the password to Diskovarr during login only. The verified session cookie goes into Expo SecureStore under a key scoped to the account and Diskovarr URL. Switching off stops new queries. Reopening the app or reconnecting checks the stored session. Expired sessions require sign-in again.

Use **Settings → System → Plugins → Diskovarr → Taste preferences** to select or reset genres. Saving replaces the upstream quiz, so the client reads and retains its other entries. Avoid is a scoring preference upstream. Streamyfin also removes matches from every Diskovarr row, including similarity, and omits unclassified titles when exclusions are set. Combined TV genres follow Diskovarr's TMDB mappings.

Diskovarr ranks the selections. **Based on your favorite genres** combines matches from all preferred genres in that order. Saving Taste preferences updates the filter and requests a fresh pool. Both rows respect All, Movies and Series. The genre row stays hidden without matches and only repeats posters from For you if every match is already visible there. Row headings open grids of all eligible results, including matches omitted from the preview.

Streamyfin checks up to 40 recently played Jellyfin entries, resolving episodes to series. The server's library index, watch flags, recent history and dismissal list determine exclusions. Missing metadata, deleted titles and delayed sync can limit recognition. Seerr looks up details and availability on opening a poster. No per-poster status request is made.

When a recommendation has no usable poster or its image fails to load, Streamyfin tries alternative posters from the configured TMDB plugin. The gallery includes untagged images and other languages. Rows and details share the gallery for six hours, including empty results. If no poster loads, the row skips the title for this sample and draws from the remaining eligible recommendations. Search remains independent.

The in-memory recommendation cache lasts about 30 minutes. Pull down or use **Refresh recommendations** to request new samples. Diskovarr can return an older pool during a background rebuild. A cold pool gets bounded automatic checks and a manual retry. Search, requests and the compact Recent requests row work independently. The separate TV search interface is unchanged.

## Mobile Discover charts

Open the compass tab for **Discover**. The magnifier searches Seerr for movies and series. Close the search with **×** to return to recommendations. To search your own Jellyfin media, use the magnifier in **Library**.

The sliders button in the Discover header opens a compact sheet with **For you** (default) and **Popular**. The sheet stays open after a mode change. The device remembers the mode, the rating switch and the last threshold across sessions. Recent requests and the media tabs stay available in both modes.

**Minimum rating** starts off with **Any rating**. Enable it to select 5 through 10 in half-point steps (initially 7.5). The score shows whole numbers without a decimal, for example **7 / 10** or **7.5 / 10**. Releasing the slider applies the inclusive cutoff to For you, Based on your favorite genres, Popular, Top rated and Explore genres, including their grids. All, Movies and Series still apply. Top 10 this week, Recent requests, search, Library and similar titles are independent.

The app compares the unrounded TMDB community average. Missing averages and titles with zero votes are excluded while filtering. Diskovarr 3.4.12 maps TMDB `vote_average` and `vote_count` to `voteAverage` and `voteCount`. Its personalized `score` is separate. Older or incomplete samples may have fewer matches. The recommendation endpoint returns a finite sample without pagination, so the app filters the entire sample before selecting previews. It makes no individual rating requests. Popular and Top rated reuse cached pages and automatically fetch up to five pages per chart and media type to find 20 matches. Use **Load more** to continue from an empty row or inside the grid.

Open **Settings → Plugins → TMDB** and enter a [TMDB API key](https://www.themoviedb.org/settings/api) (v3) or API Read Access Token. **Test and save key** checks TMDB’s configuration endpoint before saving the credential in Expo SecureStore on this device. The saved key is shared by profiles on the device. Leave the field blank to test the saved connection, enter a replacement to change it, or tap **Remove API key** to delete it. Failed replacements leave the saved key intact.

Streamyfin contacts TMDB directly over HTTPS for charts. Seerr still provides the mobile Discover tab, requests and title details. Diskovarr supplies personalized recommendations and the optional genre preferences. Its own server-side TMDB configuration is independent of the app key.

Weekly uses TMDB `trending/{all|movie|tv}/week` in source order, showing up to ten movie and TV entries. Popular and Top rated use `{movie|tv}/{popular|top_rated}`. All alternates movies and series by position and keeps each feed in order. The full grids opened from recommendation headings show three 2:3 posters per row, sized to the available width without captions. Chart grids load further pages on scroll. The app caches responses per media type, language and page for six hours. Weekly also refreshes every six hours while active. The app opens titles through Seerr as in For you.

## Explore genres

In **Discover → Popular**, tap **Explore genres** below Top rated. The page starts on **All** and uses the saved rating filter. Switch to **Movies** or **Series** to narrow both the categories and their results independently of Discover. Tap the magnifying glass beside the sliders to filter displayed genre names as you type. Search respects **All genres** and **Selected genres** and ignores title names. Close search to clear the query.

Tap a genre heading to see its three-column grid. After opening a title from the grid, use the header back button or Android system back to return to the same scroll position and loaded pages. Go back again to see the filtered genre list. Further results load on scroll. If loading fails, tap the error to retry.

Use the sliders in the header to choose **All genres** (default) or **Selected genres**. The device remembers the choice. All genres works with the existing TMDB credential alone for genre data. Selected genres reads the current Diskovarr account's preferred genres. Saving Taste preferences in the app updates the selection immediately. If no favorites are set, the page links to Taste preferences. A preference may have no corresponding genre for the selected media type.

| TMDB v3 endpoint | Use |
| --- | --- |
| `GET /genre/movie/list` | Movie genre IDs and localized names |
| `GET /genre/tv/list` | Series genre IDs and localized names |
| `GET /discover/movie` | Movies for a movie genre ID |
| `GET /discover/tv` | Series for a TV genre ID |

Shared IDs appear once in All. Distinct TV categories such as Action & Adventure retain their own IDs. When matching Diskovarr preferences in another language, the app also looks up English names by ID and uses the existing genre aliases.

Each discovery request uses `with_genres`, `sort_by=vote_average.desc` and `vote_count.gte=100`. The minimum vote count limits the influence of very small samples. It can leave some genres empty. The optional rating threshold adds `vote_average.gte`. All merges by score and defers lower-ranked results until the next page of the higher-ranked feed is available.

The app caches genre lists and result pages for six hours. Rows load within a small scroll window, with at most two genre result requests running at once. The existing poster fallback, Seerr details and request flow apply.

## Mobile Discover details

Opening a poster shows the title, year, movie or episode runtime, TMDB score, genres and overview when supplied. The primary action follows Seerr permissions, request records and availability, including 4K. Requested and Processing are read-only. Series use the existing season picker and quota rules. Request more remains available below the recommendations when Seerr permits additional seasons. The request sheet loads on demand. A numeric TMDB ID lets the existing request refresh update the open detail query.

Play starts a movie or asks Jellyfin for the next episode. With no next episode it opens the library series page. If Seerr reports availability without a Jellyfin ID, tapping Play searches the current user's library by title and requires a matching TMDB ID.

Watch trailer accepts valid YouTube trailers from Seerr, preferring the app language and official releases. Missing trailers use the configured TMDB plugin and localized Seerr lookups, including the original language. The six-hour cache includes empty results. The app tries YouTube first and falls back to an HTTPS link.

Discover uses Jellyfin Thumb artwork or a language-tagged TMDB backdrop as a wide cover. Language tags indicate text but cannot guarantee the film title is present. A clean backdrop with a logo comes next, followed by the poster and finally a backdrop alone. Diskovarr backdrop paths also reach the detail page. Images fit inside the header without cropping.

With a saved TMDB credential the app requests images for titles without Jellyfin Thumb artwork and videos if Seerr lacks a trailer. Without a key, Jellyfin artwork, Seerr posters and localized Seerr trailer lookups remain available.

Why recommended displays a nonempty reason from the current account's cached recommendations or similarity results, matched by media type and TMDB ID. More like this reuses the similarity query and genre, history and dismissal filters. It excludes the current title and repeated media IDs. Each poster opens another Discover detail page. Empty sections disappear. Earlier dismissals still apply, and the detail page no longer submits feedback.

## API evidence

Checked [Diskovarr 3.4.12 at 5d0429c](https://github.com/Lebbitheplow/diskovarr/tree/5d0429c2d1325716e91c8daac3f0b175f949b645) in `server/server.js`, `server/routes/{auth,api}.js`, `server/db/database.js` and `server/services/{discoverRecommender,tmdb}.js`.

| Method and path | Contract used |
| --- | --- |
| GET `/auth/providers` | Jellyfin enabled flag |
| POST `/auth/jellyfin/login` | JSON username and password, authorized status and HttpOnly `diskovarr.react.sid` |
| GET `/auth/check-auth` | authenticated flag and Jellyfin user identity. Linked Plex identities also use GET `/api/user/link` to check the Jellyfin name |
| GET `/api/user/taste/suggest?type=genre` | results with genre names |
| GET and PUT `/api/user/taste` | entries with kind, entity_name and sentiment love or avoid. Full replacement returns ok |
| GET `/api/explore/recommendations` | topPicks, movies, tvShows, anime and optional item reasons, or status building. Trending and upcoming lists are discarded |
| GET `/api/search/similar?tmdbId=…&type=movie&hideLibrary=true` | type movie or tv, similar array and optional sourceTitle |
| POST `/api/explore/dismiss` | tmdbId and mediaType, success flag |
| GET `/api/blacklist` | items with explore dismissals. No native hard genre blacklist in this revision |

## Verification limits

The official website returned HTTP 403 from the Cloud network. Contract checks used the official repository and mocked HTTP responses. On a real installation verify cookie capture and restore on both platforms, server sync, unavailable and expired sessions, request and playback permissions, and the switch and poster rows in portrait and landscape. No native build was run.
