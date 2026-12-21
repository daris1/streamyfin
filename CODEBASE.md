# Streamyfin fork

Expo 58, React Native TV 0.88, TypeScript and Bun. One app for Android, iOS and TV.

| Task | Start here |
| --- | --- |
| Startup, routing | `index.ts` registers audio, `app/_layout.tsx` wires providers, Query cache and navigation. Routes under `app/(auth)/(tabs)`. Use `hooks/useAppRouter.ts` for offline navigation. |
| Mobile Home and tabs | `(tabs)/_layout.tsx` uses Expo Router JS tabs on phones and tablets. `(home)/_layout.tsx` owns Cast and Downloads. `components/home/Home.tsx` uses `HomeCards.tsx` for direct resume and posters. `HomePosters.tsx` shares Jellyfin pages with `(home)/posters.tsx`. `hooks/useHiddenVideoIds.ts` shares exclusions with Library. |
| Search | `components/search/SearchHeader.tsx` debounces both mobile inputs. The combined Library in `(libraries)/[libraryId].tsx` keeps temporary filters and uses Jellyfin searchTerm with a separate cache key. The server ranks matches. TV keeps its provider choices and sort controls in `components/search/TVSearchScreen.tsx`. |
| Discover | `DISCOVER_TAB` in `utils/seerr/navigation.ts` retains `(search)` for shared routes and TV. `(search)/index.tsx` opens Discover on mobile. `components/seerr/SeerrIndexPage.tsx` renders Seerr movie and series results. `components/seerr/discover/Discover.tsx` places Recent requests above `components/diskovarr/Feed.tsx` or `Charts.tsx`. Both use `PosterRow.tsx`. Rows and details share `hooks/useDiscoverArtwork.ts` and `utils/tmdb/artwork.ts`. TMDB settings in `settings/plugins/tmdb/page.tsx` share `hooks/useTmdb.ts` and `utils/tmdb/` with charts and details. Mobile rows reuse `components/library/LibraryTabs.tsx` and `hooks/usePosterLayout.ts`. See `hooks/useDiskovarr.ts`, `utils/diskovarr/` and [server setup](docs/diskovarr.md). TV uses `utils/seerr/sliders.ts` for rows and focus. |
| Mobile Discover details | The shared `seerr/page.tsx` route uses `components/seerr/discover/DiscoverDetails.tsx` in Discover. See `hooks/useDiscoverMedia.ts` and `utils/seerr/discoverDetails.ts` for artwork, status and trailer selection, `components/seerr/RequestModal.tsx` for seasons and `DiskovarrDetails` in `components/diskovarr/Feed.tsx` for cached reasons and similar posters. |
| Mobile Library | `(libraries)/index.tsx` uses the combined grid in `[libraryId].tsx`. Home preloads All through `hooks/useLibraryPreview.ts`, sharing the grid key and page request. Genre options, grid and queue share video types in `utils/library/libraryItemsQuery.ts`. `utils/library/videoGenres.ts` groups German and English names for the combined grid. `components/filters/ActiveLibraryFilters.tsx` shares `FilterChip.tsx` with `FilterButton.tsx` and keeps reset on the right. `videoSortOptions` in `utils/atoms/filters.ts` limits combined sorting. See `hooks/useLibraryPlayQueue.ts`. |
| Mobile details | `components/ItemContent.tsx` and the series route share `hooks/useDetailCover.ts`, `components/item/DetailPlayback.tsx` and `components/item/DetailActions.tsx`. Labelled `RoundButton` controls keep the icon and caption in one touch target. |
| UI | `components/`, `hooks/`, `constants/`. Check TV counterparts and explicit `Platform.isTV` branches. Server images use `components/common/ServerImage`. |
| Mobile Settings | `(more)/settings.tsx`, `(more)/_layout.tsx`, `components/settings/SettingsPage.tsx`, [screen map](docs/settings.md). TV keeps `settings.tv.tsx`. |
| Manual server selection | `providers/NetworkStatusProvider.tsx`, `utils/jellyfin/serverAddresses.ts`, `utils/jellyfin/connectionProfiles.ts`, `utils/jellyfin/checkServer.ts`, [account behavior](docs/local-and-tailscale.md). |
| Server and state | `providers/JellyfinProvider.tsx`, `utils/jellyfin/`, `utils/atoms/settings.ts`, `utils/mmkv.ts`. Seerr lives in `utils/seerr/`. |
| Video and casting | `utils/bitrate.ts` defines streaming presets and legacy migration. `providers/NativePlayerProvider.tsx`, `app/(auth)/player/`, `utils/directPlayer/`, `utils/cast/`, `utils/syncplay/`. Native engines in `modules/mpv-player` and `modules/exoplayer-player`. |
| Music and books | `providers/{Music,Audiobook}PlayerProvider.tsx`, `utils/music/{persistence,nativeQueue}.ts`, `services/PlaybackService.ts`. |
| Language | `i18n.ts` loads catalogues on demand. Settings use `constants/appLanguages.ts`. Edit `translations/en.json`. |
| Native config | `app.json`, `app.config.ts`, `plugins/`, `react-native.config.js`, `modules/*/expo-module.config.json`, `packages/` and `patches/`. Native projects are generated. |
| Checks | Adjacent Jest tests, `test-utils/`, `e2e/`, `workflows.test.ts`. Use `bun run test:unit <path>` with installed dependencies. |
| CI | `.github/workflows/` contains `linting.yml`, `native-tests.yml`, `perf.yml`, `build-apps.yml` → `android-arm64.yml` and `release.yml` (EAS and GitHub draft). |

See [CLAUDE.md](CLAUDE.md) for the provider order, conventions and platform pitfalls.
