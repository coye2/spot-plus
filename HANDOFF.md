# Spot+ handoff (for Gemini, Cursor, Codex)
## 6.0.4 (2026-12-22): /match search failing at the worker; device-side Piped search fallback
6.0.4: root cause of the stuck/failed cold songs: the canvas worker's /match (youtubei/v1/search, WEB client) times out
from Cloudflare and answers 503 'Search unavailable' (checked with curl 2026-12-22: 6 s → 503 for every new query, while
the same request from a non-Cloudflare IP answers in 0.6 s). api.js fetchBridgeItems(): a failed or timed-out /match
sets bridgeSearchDown for 3 min, and searches go through pipedTextSearch(q) (Piped /search?filter=videos from the
device, CORS *, mapped to the /match item shape; tries the last good server, the registry and PIPED_FALLBACK, 5 at most,
3.5 s each). Checked live: api.piped.private.coffee answers with the right results. Worth doing next: the same Piped
fallback inside canvas-bridge/youtube-match.js (so the edge cache fills again), or a different YouTube client context
there. Test: tests/piped-search.test.mjs. Shell spotplus-shell-v6040.

## 6.0.3 (2026-12-22): the stuck lookup was the background (prewarm) lookup
6.0.3: 6.0.2's report line said 'waiting on: background lookup' (Windows Chrome too, so not iOS-only). api.js joinWithin():
a play joins a warmups promise for at most 3.5 s and an in-flight coalesced lookup for 7 s, then runs its own search (the
stale in-flight entry is dropped). prewarm() aborts itself and leaves warmups after 20 s. Still open: why resolveUncached
sometimes ignores its own 14 s deadline (some await inside it doesn't watch `combined`). Shell spotplus-shell-v6030.

## 6.0.2 (2026-12-22): hard time limit on the song lookup
6.0.2: owner's report: cold songs ("play-list, cold") sat in RESOLVING 17 s+ with no 'couldn't load' line, three in a row; the
next tap always worked. No error means api.resolve never settled: something inside awaited without a limit (candidates: the
prewarm promise, the in-flight coalesced lookup, or an await that ignores resolveUncached's 14 s deadline). player.js
resolveWithin() races api.resolve against 10 s (14 s screen off or unstable network), aborts the load controller, and the
catch retries once with opts.freshResolve → api.resolve({fresh:true}) skips the saved-opening path, warmups and
inFlightResolves. A second timeout goes through the normal failure path (Automatic: skipUnavailable). api.resolve reports
its stage via options.onStage ('memory', 'saved opening', 'background lookup', 'shared lookup', 'search'); the report line
'still looking for … (waiting on: X)' names it. If reports show 'shared lookup' or 'background lookup', add a timeout there.
Not reproduced here; untested on iPhone. Shell spotplus-shell-v6020.

## 6.0.1 (2026-12-19): Covers on Your week
6.0.1: owner saw no album or artist photos on Your week (history records from imports have cover ''). app.js knownArt() fills from the library (recent, likes, playlist tracks, followed artists' pictures, spArtists.photoFor) and spotplus.artcache.v1; fillArt(view) (run after every route render) looks up any remaining [data-art-artist] placeholder via api.trackArtwork / api.artistPicture, 4 at a time, max 24 a page, cached (misses cached too). Artist tiles prefer the artist photo; data-art-fallback holds the album cover. Checked in Chromium with history stripped of covers and mocked Deezer. Shell spotplus-shell-v6010.

## 6.0.0 (2026-12-19): Your week, Taste profile, Blend, Credits & story, lyrics pronunciation
6.0.0: five new features, no player or relay changes. (1) js/week.js weekModel(records, now): last 7 local days vs the 7 before (plays ≥30 s), top songs/artists, minutes per day, top hour, discoveries (artists with no play before the window), streak, 4-week trend, highlights; renderWeekCard → 1080×1920 PNG. Page #/week (viewWeek in app.js), first card in Home → Made for you, profile menu. 'Play your top songs' resolves history songs with api.trackById / api.matchCatalogTrack via playableTracks() (6 at a time, memoised) and queues the rest. (2) js/taste.js: localStorage spotplus.taste.v1 {songs, artists}; excludeSong/includeSong, hideArtist(name,{days:30|null}), filterRecommended(), cleanHistory(), tasteSummary() (core/rising/fading/eras/newShare). Applied ONLY to recommendations: continueQueue (Smart Radio), viewMix (Daily Mixes + feed mixes), ensureMixes/ensureFeed history input, dj.js buildNext + getProfile. Never to playlists, likes, albums or search. Page #/taste; track menu 'Exclude from your taste profile'. Not synced to the Spot+ account yet. (3) js/blend.js: taste code = deflate(JSON {v,n,a,s}) base64url in #/blend/<code> (~300–1500 chars); blendOf() orders shared songs, shared-artist songs, then alternating turns; match % from rank-weighted artist overlap + shared songs. Saved in spotplus.blends.v1. 'Send yours back' shares your own code. (4) js/song-info.js: MusicBrainz (ISRC via api.trackIsrc, else recording search; recording?inc=artist-rels+work-rels+recording-rels+genres; work?inc=artist-rels+url-rels; 1 req/s) + Wikipedia (wikidata sitelink, else search, accepted only if the summary names the artist and says song/single). Cache spotplus.songinfo.v1, 30 days, 150 songs. Track menu → 'Credits & story' (showSongInfo sheet). (5) lyrics-engine needsPronunciation/romanizeLines: translate.googleapis.com dt=rm (same endpoint as translation), 24 lines a request, one at a time if line breaks are lost; 'Pronunciation' chip in the lyrics toolbar (setting lyricsPronounce, default on). CSS in css/v6.css (theme variables only). Tests: week, taste, blend, song-info, lyrics-pronounce. Checked in Chromium at 390×844 with seeded history and mocked MusicBrainz/Wikipedia. Not checked: real MusicBrainz/Wikipedia responses from a phone, and the lyrics pronunciation line on an iPhone. Shell spotplus-shell-v6000.

## 5.8.7 (2026-12-13): Faster starts with AutoEq on
5.8.7: owner's 5.8.6 report: September sat 6 s in PREPARING (fx.prepare → corsOK range-probe of the song URL on a new relay region; AutoEq on means wantGraph) after a 7.7 s resolve. cors-probe.js now returns true for https://spot-plus-*.pwr97pnmkn.workers.dev (secureHandle sets ACAO for ALLOWED_ORIGINS incl. coye2.github.io). Test in relay-region.test.mjs.

## 5.8.6 (2026-12-13): Skipping while the DJ talks, and fewer slow servers
5.8.6: owner's 5.8.4 report (15:12). (1) sayNatural's own start-of-speech pause still paused a BUFFERING song on iOS (Figure You Out: BUFFERING→PAUSED at 'Jack speaking', then USER_PAUSED code 4): now only when phase PLAYING; the 'state' guard pauses it once it plays. (2) warmRegion() ignored keepRegion and odds: relay-west (31%) and eu (41%) served first while canvas was 77%. Now requires keepRegion and odds ≥ best − 0.2 (bestRegionOdds).

## 5.8.5 (2026-12-13): Your place is kept when you lock your phone
5.8.5: 5.8.4 report confirmed the blob fix (Follows: 55 ms hand-off). Can't Lie (ytrelay/memory) restarted at 0 after hand-off: iOS ignored #t. handOffToPlainElement now also seeks on loadedmetadata/canplay/playing when >0.75 s off (blob: never gets a fragment). The ~1.4 s gap at screen off is the hand-off itself, which only happens when fx/DSP capture the element (some effect on; all default off). Report gains an 'Audio effects:' line (dsp + fx) to confirm which.

## 5.8.4 (2026-12-13): Downloaded songs keep playing when you leave the app
5.8.4: handOffToPlainElement used src#t=<sec> for the new element; Safari rejects a media fragment on a blob: URL (media code 4 → UNSUPPORTED_CODEC, offline-blob, hidden; owner's 5.8.3 report, twice on Bowser's Castle at 12 s and 17 s right at screen off). blob: sources now load plain and set currentTime on loadedmetadata. Recovery: offline-blob failing mid-song (recoveryPosition > 1) reloads once at the same position (was straight to FAILED, recoveries 0/2). Start-of-song failures unchanged (tests 317/318). Not yet confirmed on the iPhone.

## 5.8.3 (2026-12-13): Loops fixed on Pocket and every player, plus a UI bug pass
5.8.3: js/app.js frameLoop() (MutationObserver on #np class/data-mode + ResizeObserver on .np-art): on phones, layouts other than original/spotplus get .loop-framed and --loop-x/y/w/h/radius from #npArt (fallback .np-art); css/dj-polish.css places .np-canvas there (z 3, cover, no scale, no shade), keeps .np-bg, rounds/pads .np-foot. Disc/orbit radius 50%. New css/ui-fixes.css (loaded last): icon-only #npVideo on phones, settings search full width, chip fades, .box.jam-join padding, cartridge label colour, white .dj-go on the always-dark DJ stage. moments.js within() caps fetchFeed/friendsListening at 6 s. Downloads hides the empty 'Downloaded playlists' section. Checked: all 48 base players' Now Playing with a loop + Video + lyric line, and 20 pages × original/pocket/paper at 390×844 in Chromium.

## 5.8.2 (2026-12-13): Songs start faster when a server is slow
5.8.2: player.js watchStall: first relay start waits 3 s when warm (was 5) and 6.5 s cold (was max(ms,12 s)). Owner's 5.8.1 report: every first attempt sent nothing for 5 s (NETWORK_STARVATION, ready 0/1) and the retry on the hedge-warmed region played in ~1 s (Can't Lie: asia 5 s dead → west 5 s dead → canvas 967 ms). The plain <audio> path has no race (seamless.race only runs in gapless mode). If buffered grew >0.5 s during the window, one rearm (slowStartRearmed, reset in load). Not addressed yet: one 6.3 s RESOLVING (Congratulations, cold lookup).

## 5.8.1 (2026-12-13): Smoother playback, a polished DJ page and back arrows
5.8.1: dj-voice.js guard pauses on iOS only when phase==='PLAYING' (pausing a BUFFERING element with readyState 0 killed the load: USER_PAUSED media code 4 → cold retry, seen in the owner's report). api.js relayRegionKept: any relay-* region with ≥8 samples and odds <0.35 is skipped (owner's relay-west was 32%); canvas (main) never. device-voice.ensure waits up to 30 s while player.loading; viewDJ now warms Phonon instead of Kokoro. DJ polish in css/dj-polish.css (chip w/o description + chevron, pill request box, edge-faded ideas, .dj-how steps, styled details). Back arrow: .top-back in .mobile-top, body[data-sub]; pageTrail so Back never leaves the app; hidden where .st-back exists. js/version.js (written by build-changelog) holds APP_VERSION; changelog.js is dynamically imported. Profiled startup at 4x CPU: ~0.25 s JS self time, first page ~0.9 s.

## 5.8.0 (2026-12-13): Your DJ now talks with an on-device voice
5.8.0: js/device-voice.js (Phonon 31M via js/vendor/phonon). dj-voice.js voiceJob: device first when ready (setting djDeviceVoice !== false), else serverJob (Aura, then Kokoro off-iOS, then words). ensure() starts on unlockAudio (a DJ tap); lines are generated one at a time and levelled like polishWav. Host map in dj-hosts.js device: Sunny Zoey, Milo Trevor, Ollie Alfie, Ray Miles, Quinn Delia, Harper Harper, Atlas Easton, Dallas Juniper, Mia Pippa, Jack Teddy, Jade Everly, Phoebe Hadley (no Australian voices in the catalog). Weights/voices come from huggingface.co at run time and are browser-cached. Headless Chromium CPU: all 12 hosts ~1.2 s a line; not yet tested on iPhone.

## 5.7.5 (2026-12-13): Voice Lab: blind-test a new on-device DJ voice
5.7.5: voice-lab.html (uses namespace imports + its own forVoice so a phone with a stale shell cache still loads it; js/voice-lab-guard.js shows errors on the page) (scripts/build.mjs now copies it into dist) + js/voice-lab.js. Blind A/B of Aura (canvas /dj-voice) vs Phonon 31M on-device (js/vendor/phonon = blixt/phonon dist, Apache-2.0, LICENSE/NOTICE/SOURCE.txt; weights 43.7 MB from huggingface.co/blixt/phonon-31m-en-webgpu, browser-cached). Both sides levelled the same (-16 dBFS) so loudness can't decide. Score in localStorage spotplus-voice-lab. DJ itself unchanged. Tested headless Chromium on the CPU tier: 37 voices, ~3.4 s a line; not yet tested on iPhone.

## 5.7.4 (2026-12-13): A steadier, clearer DJ voice
5.7.4: canvas-bridge/dj-voice.js polishWav() levels each WAV line to about -16 dBFS (speech RMS), soft-limits peaks, 12 ms fades; cache path /v2/. Client sends forVoice(text) (dj-script.js): straight quotes, Spot+ → Spot Plus, & → and, all-caps words of 4+ letters in normal case, no emoji. Needs the worker redeploy (gh-deploy coye2/spot-plus canvas-bridge).

## 5.7.3 (2026-12-13): Smoother, more human DJ voices
5.7.3: canvas-bridge/dj-voice.js asks Aura for linear16/wav at 24 kHz (MP3 from Aura is low bitrate); cache keys gain 'wav24:' (worker redeploy needed for WAV; until then MP3 still plays). HOSTS: all Aura-2, none of the breathy voices (pandora, delia, juno, cora); Sunny thalia, Quinn selene, Harper aurora (was Poppy, id dublin), Atlas atlas (was Finn, id mumbai), Jade harmonia, Phoebe phoebe (was Delia, id delia). Milo apollo and Ollie draco unchanged (owner asked to keep them). EN lines in dj-script.js rewritten shorter, with contractions.

## 5.7.2 (2026-12-13): Hear your DJ clearly, and play works the first time
5.7.2 from the 2026-12-17 11:37 report: (1) dj-voice sayNatural adds a player 'state' guard while speaking (iOS: pause any song that starts and resume it after; elsewhere re-duck); startSession pauses the old song before the hello. (2) player 'pause' handler: an os-interruption pause within 1.5 s of 'playing', within 3 s of a play press (toggle sets lastUserPlayAt), app visible, real src → reload the song fresh at the same position (once per 20 s). Seen 4× as 'playing … via ?' then 'paused by iOS'. Background screen-off auto-advance in that report worked (10:41–10:56).

## 5.7.1 (2026-12-13): Every layout's colors, right on Themes
5.7.1: themeHome's .st-players row lists colorFamilies(active): the current layout first, then pocket/stick/wave, then every other layout with colors (A–Z), as a horizontal snap scroller (css/studio.css). Tint families show 5 spread dots.

## 5.7.0 (2026-12-13): Music videos, colors for every look, and better DJ voices
5.7.0: (1) Music videos: js/music-video.js (YouTube nocookie embed with enablejsapi; onError → itag 18 file via api.musicVideoFile), api.findMusicVideo (canvas /match?type=video + matchMusicVideo, cached), Video button #npVideo (looked up while NP is open), css/music-video.css. (2) Tints: ui-engine TINTS (12) generated for every layout except original/spotplus/pocket/wave/stick, ids <layout>-t-<tint>; applyUIEngine sets data-tint and --ui-tint/-day/-ink; css/ui-tints.css maps them to --mark/--signal/--day/--play-ink/--accent and forces the play button, selected NP tab and seek. LIGHT_LAYOUTS use the day shade. (3) Layouts deck, pivot, terminal, polaroid in css/ui-new.css, added to the shared :is() lists in ui-shared.css and ui-infinity.css. Polaroid caption = .np-art[data-caption]. (4) DJ voices: Aura-2 (worker accepts m=2 with its own voice list), 12 hosts. NP shows the DJ's words (#npDJSays) and pulses while it talks. NEEDS A WORKER REDEPLOY (gh-deploy coye2/spot-plus canvas-bridge) for Aura-2; until then the Aura-2 hosts return 400 and the DJ shows words, Finn (Aura-1) still talks.

## 5.6.0 (2026-12-13): Your DJ speaks with a natural voice
5.6.0: the DJ voice is made server-side. canvas-bridge/dj-voice.js: GET /dj-voice?v=<aura voice>&t=<text ≤320> runs @cf/deepgram/aura-1 (mp3) on the Workers AI free allowance (10k neurons/day ≈ 7k chars ≈ 50–60 intros), caches each line 30 days (caches.default), 400 for unknown voice or long text, 503 without AI binding or when the allowance is used up. wrangler.jsonc gains "ai": {"binding": "AI"}. OWNER MUST DEPLOY canvas-bridge (spot-plus-canvas) for voices to work. Client (dj-voice.js): cloudVoice → Kokoro fallback (never on iPhone) → words only; iPhone plays via the speechAudio element (unlocked on the DJ tap; music paused and resumed); others via Web Audio with ducking. HOSTS[].cloud = Aura voice; Dev renamed Finn (Irish, angus). Lines said one at a time (sayLines) so hellos and 'Switching it up' come from the cache. Intros prepared only while visible. Tested in Chromium as iPhone and desktop with a stubbed /dj-voice: 0 ms to first word.

## 5.5.4 (2026-12-13): Safer song changes with the screen off
5.5.4: seamless-stream roomRetryMs(left): 30 s while over 2 min of the current song is left, 10 s under 2 min, 3 s under 45 s (seamlessFeed polls on timeupdate). One log line per song plus a warning under 30 s left. From the 2026-12-16 report: the next song always fit 80–130 s before the end. Relays reviewed and left as they are: starts 0.05–1.5 s with no failures; the adaptive ranking already puts refused regions last.

## 5.5.3 (2026-12-13): Your DJ talks again
5.5.3: DJ speech plays via its own AudioContext (dj-voice unlockAudio/playBlob/sayNatural), unlocked on Start DJ, Switch it up, the NP DJ button and Pick your DJ. iOS: player.pause() while speaking and player.toggle() after, only for the same song (player.duck sets audio.volume, which iOS ignores). startSession speaks hello+intro before playList when the voice is ready (deadline 9 s). Hello pre-made in background (dj.js nextHello/readyHello) when voice ready; viewDJ calls ensureNatural. dj-script sayable() cleans titles. Default host daylight (af_heart). Playback log lines start 'DJ voice:'. Measured in desktop Chromium: hello plays 0 ms after tap when pre-made. Not verified on iPhone: Kokoro generation speed (gaps between sentences if slower than real time).

## 5.5.2 (2026-12-13): The DJ no longer crashes Safari
5.5.2: live-voice-worker.js now runs Kokoro-82M q8 (onnx-community/Kokoro-82M-v1.0-ONNX, kokoro-js 1.2.1 vendored at js/vendor/kokoro.web.js, Apache-2.0) instead of Supertonic 3 (~400 MB, crashed iPhone Safari on DJ start). Same worker protocol. HOSTS: 10 English hosts with Kokoro voices (af_*/am_* American, bf_*/bm_* British); Spanish hosts removed (kokoro-js phonemizer is English-only). dj-voice.prepareLine() pre-generates set intros in topUp; beginReply takes prepared chunks. Old cache spotplus-live-voice-v1 deleted on start. Measured in desktop Chromium (2 slow cores, 1 WASM thread): load 10 s, a 6.5 s line in ~16 s. Not verified on iPhone: memory and generation speed.

## 5.5.1 (2026-12-13): A natural-sounding DJ, and a cleaner DJ page
5.5.1: hosts map to Supertonic voice styles (HOSTS[].voice M1–M5/F1–F5, lang, speed); live-voice-worker.js imports dj-hosts.js for style/lang/speed. dj-voice: ensureNatural() starts liveVoice.load() on DJ start/picker; speak() uses system speech only for Premium/Enhanced/Google voices (pickVoice), else caption. Accents removed (the model has none). UI: green DJ_DOTS on NP button, stage header, Home .dj-pill-play; compact .dj-stage; #djVoiceNote shows download progress. Not verified on device: Spanish output quality and memory on older iPhones while the 400 MB model loads.

## 5.5.0 (2026-12-13): A DJ that plays sets, talks, and takes requests
5.5.0 DJ rebuild: js/dj-session.js (tasteProfile from history+likes+recent, segment kinds onrepeat/throwback/discover/deepcuts/rediscover/fresh, nextSegment with fallback, promptIdeas), js/dj-script.js (lines per personality, en/es), dj-hosts.js now 11 hosts (3 originals keep recorded previews), dj-voice.js speaks with speechSynthesis when live voice isn't downloaded (synthSay, pickVoice, unlockSynth, beep). dj.js: startSession/switchUp/topUp (keeps ~7 songs ahead), whyFor, isOn, currentSegment; requests become a 'request' segment. UI: viewDJ rewritten, openDJPicker sheet, #npDJ row in index.html (tap=switch, hold=request), Home .dj-home-go. CSS css/dj-session.css. Not verified on a real iPhone: speechSynthesis while audio plays, and voice quality per installed voices.

## 5.4.3 (2026-12-16) — Instant starts and busy relays
The iPhone report showed a 502 followed by a long plain URL retry. Separately, a single 429 could show a daily limit and suppress backups for hours. Scope throttling to the responding server, honor Retry-After, and keep 502 refusals specific to a song. Use saved upload metadata before lookup, give cold requests a backup after 700 ms, cancel every pending download on skip and exclude attempted URLs on cold fallback. No Worker changes. Five new regression tests cover saved starts, throttling, failures, timeouts and cancellation. Tested the built Chromium player with synthetic AAC, delayed continuation, 502 and hung primary. No physical iPhone test. Changelog, build, check and lint passed. Tests had 572 passes and four skips. Shell spotplus-shell-v5430.

## 5.4.2 (2026-12-16) — Smooth cover swipes
Reproduced the diagonal jump from the iPhone recording in Wave. A later relative positioning rule put the next cover one image below the first. Keep both in the same slot, measure once, update at frame cadence, ease the release and reconcile with the current song. A right swipe goes to the previous track while the button still restarts after three seconds. Checked alignment in all 44 layouts at 390×844 and 375×667 in Chromium with sample covers, plus touch cancellation, short drags, rapid reversals and reduced motion. No physical iPhone test. Changelog, build, lint and check passed. Tests had 567 passes and four skips. Shell spotplus-shell-v5420.

## 5.4.1 (2026-12-16) — Direct player colors and Wave options
Themes now opens with Pocket, Stick and Wave color pickers. Each choice applies the player and its color together. All layouts uses search and named groups without paging. Wave adds eight AMOLED glass colors and seven adaptive colors alongside orange. Chromium checks covered all 53 player choices, Back, search and Undo, plus Wave controls in both modes at 390×844 and 375×667 with sample art. No physical iPhone test. Changelog, build, check and lint passed. Tests had 565 passes and four skips. Shell spotplus-shell-v5410.

## 5.4.0 (2026-12-16) — Themes gallery and ten Studio layouts
Replaced the long grouped picker with Layouts, Colors, Adjust and Saved. Search covers finishes, which otherwise stay behind the active layout’s Finishes button. Saved looks include the layout and older color files still load. Added ten Studio interfaces in css/ui-editions.css and kept the 5.3.3 swipe changes. Checked search, saving, undo, restoring Pocket, light mode and all ten players in Chromium at 390×844 and 375×667 with sample art in both modes. No physical iPhone check. Changelog, build, lint and check passed. Tests passed with 563 successes and four skips. Shell spotplus-shell-v5400.

## 5.3.3 (2026-12-16): Swipe lands on the next cover
The next cover is a second image inside .np-art, so it uses the same shape as the cover on screen. The finger moves both. player.next() runs on release, but syncNP does not replace #npArt while data-swipe-lock is set. When the slide finishes, the next image is copied onto #npArt with transitions off, so the old cover does not snap back. Shell spotplus-shell-v5330.

## 5.3.2 (2026-12-16): Swipe shows the next cover
The cover strip (.np-swipe-stage) holds the current artwork and the neighbor. The finger moves both. The title follows once the drag passes about a fifth of the cover. Commit animates the rest of the way and skips immediately. The old path slid the same cover out and back, then snapped the real next song in after the animation. Shell spotplus-shell-v5320.

## 5.3.1 (2026-12-16): Swipe skip and grouped layouts
Cover swipe commits on pointerup and slides the next artwork in (js/player-gestures.js). Themes groups layouts into Spot+, Classic, Retro, and Modern; Pocket Liquid Glass stays a finish row on the Pocket card (renderStyleCard). A saved opening can start playback before the rest of the file is appended. Germany and a poor Europe drop out of the relay race once this phone has samples. Shell spotplus-shell-v5310.

## 5.3.0 (2026-12-15) — Pocket AMOLED Liquid Glass and instant play
Added eight true-black Pocket finishes alongside the metallic colors. A refused Safari refill now preserves the buffer, and a failed stream retries directly without disabling instant starts for subsequent songs. Checked all eight finishes in Chromium at 375×667 and 390×844 in both modes. With 270 synthetic AAC openings and a simulated 1.4 s relay delay, five play() calls resolved in 5–31 ms and playback advanced. Physical iPhone untested. Changelog, build, check and lint passed. Tests passed with 554 successes and four skips. Shell spotplus-shell-v5300.

## 5.2.2 (2026-12-14): Wave, Stick, and new Pocket & Stick colors
Fixed `css/ui-wave.css` (removed black background boxes on `#npTitle`/`#npArtist` and stacked them cleanly) and `css/ui-infinity.css` Stick controls (replaced lopsided uncentered rounded box with a centered circular click wheel with 12/3/6/9 o'clock icon placement and centered title/artist across every Stick finish). Added 8 new Pocket colors (`noir`, `cobalt`, `teal`, `lime`, `yellow`, `orange`, `coral`, `rose` — 15 total) in `js/ui-engine.js`, `css/ui-pocket.css`, and `css/ui-controls.css`, plus 10 new Stick anodized colors (`black`, `indigo`, `teal`, `lime`, `gold`, `orange`, `copper`, `coral`, `red`, `purple` — 14 total) in `js/ui-engine.js` and `css/ui-infinity.css`. Grouped Pocket under a single `.ui-family.ui-family-rich` card with metallic `44×44` touch-target swatch dots matching Stick, with live miniature preview and label sync on swatch tap. Bumped version to `5.2.2` (`package.json`, `js/changelog.js`) and `SHELL_CACHE` to `spotplus-shell-v5202` (`sw.js`) so installed PWAs on `5.2.1` automatically detect and pull the updated CSS/JS. Verified with 555 unit tests (551 pass, 4 skipped, 0 fail), `npm run build`, `npm run check`, `npm run lint`, and Chromium at 390×844; physical iPhone untested. Shell spotplus-shell-v5202.

## 5.2.1 (2026-12-14): Instant play and skip fixes
Root causes found from the 5.2.0 iPhone playback report (`openings saved: 270`, `from a saved opening: 0`, `Instant starts: 0/5`, `warmStartupMs: 4224 ms`, `resolutionMs: 6 ms`, `failures: {"client": 2}`): (1) Since 4.2.0 `intro-cache.js` kept only 40 openings in `hot` RAM while `player.js` called synchronous `getIntro()`, so 230+ saved openings returned `null` on tap/skip; `getIntroAsync()` now reads cold saved openings from IndexedDB in parallel with `sourceopen` (bounded by 180 ms timeout), `promoteIntro()` works before `loadIntros()` completes, `used` recency persists lazily, and `pointerdown`/list-open/queue changes/gapless advances promote and warm upcoming openings. (2) Since 5.0.0 `dsp.isDSPActive()` and `fx.needsAudioGraph()` ignored `pureAudio: true`, leaving `effectsOn()` true over saved EQ/FX and silently disabling `seamlessEligible()`, `streamFirstEligible()`, `intro-cache`, and `trackPrefetch`. (3) Cached `ytrelay` hits in `api.js` returned stale `warm`/region info without interactive backup-region hedging, turning 6 ms memory hits into 4+ s waits on cold/degraded regions. (4) Transient `sourceopen` timeouts and truncated server replies in `seamless-stream.js` tripped `streamFirstBroken` and the 24h `GAPLESS_OFF_KEY` lockout (reset once via `spotplus.gapless.reset521`), `scheduleDownload()` waited 8 s / 30 s headroom before prefetching the next song in memory (now starts at 3 s with 8 s headroom, 6 s, or 18 s headroom), and `recoverMedia()` compared uppercase `FAILURE_CATEGORY` against lowercase strings. Shell spotplus-shell-v5201.

## 5.2.0 (2026-12-14): Lyrics follow the song
Lyrics read the media element’s currentTime (js/lyrics-engine.js mediaLyricPosition). Playback rate is recorded and not applied a second time, because currentTime already moves with the rate. Seek, pause, play, rate change, and timeupdate on both audio elements call the lyric update while Now Playing is open. Returning to the page, including from the back-forward cache, syncs the line before the animation loop starts. An unreadable time does not reset the line to the start. Word timings are still only shown when the lyric file includes them. Shell spotplus-shell-v5200.

## 5.1.0 (2026-12-14): Listening tools
Journey (`#/journey`) orders songs already on this device by real play counts, or toward songs played less, and stops near the chosen length. Missing durations count as 3 minutes and the page says so. Listening profiles (`#/profiles`) apply quality, motion, Pure Audio, or an existing equalizer preset only when tapped. Home layout (`#/home-layout`) hides and reorders Home sections and always leaves one visible. Playlist Check lists same title-and-artist repeats and does not delete them. The queue marks a later copy. Time capsule (`#/capsule`) groups history plays of at least 30 seconds by year and links to search. Private notes stay in `spotplus.notes.v1` on the device. Spot+ Doctor (`#/doctor`) reports browser audio support and storage, and its copy leaves out the display name and account fields. The equalizer adds a 5-band view (pairs of the 10 bands), low pass and high pass (bypassed filters return to a flat shelf or peak), and A/B slots. A low-pass boost is not counted as extra gain. Speed chips use the existing 0.5–1.5 speed control. The vocal control is labeled as a center cut. The 5.0.1 launch symbol stays. Shell spotplus-shell-v5100. Checked with the test suite. Chromium at 390×844 for the new pages, not a physical phone.

## 5.0.1 (2026-12-14): Adaptive splash
Replaced the opaque app icon on the launch screen with a transparent inline Spot+ symbol. Boot reads the saved top and bottom colors and uses the saved accent when contrast reaches 4.5:1, otherwise black or white. The installed icon and launch timing are unchanged. Tested all 33 theme presets in both modes, the red screenshot colors and older saved settings. Checked centering for 60 interface choices in light and dark Chromium at 390×844. Physical iPhone untested. Shell spotplus-shell-v5001.

## 5.0.0 (2026-12-14): Sonic Engine
Pure Audio bypasses the existing equalizer and effects without deleting them. Streaming quality adds Automatic, Highest available, and Standard. Automatic and Highest available request the same relay file as High (Opus about 160 kbps, or AAC about 128 kbps on iPhone). Standard requests AAC at about 128 kbps. Data saver stays about 48 kbps. None of these are lossless. Playback details lists Source, Decoder, Processing, and Browser output, and says Unknown when the browser does not expose a value. Equalizer or bass boost past 3 dB pulls the preamp down. Sound setups save as spotplus-audio version 1 and reject markup. The player, gapless path, and relay are the same ones as 4.16.4 when Pure Audio is off and quality stays High. What was not built is listed in docs/RESONANCE.md. Checked with the test suite and Chromium at 390×844 for the settings controls, not on a physical phone. Shell spotplus-shell-v5000.

## 4.16.4 (2026-12-14): Status bar matches the top
4.16.3 colored the home-indicator strip and the tab bar. The status bar was still the theme canvas, which is black on an amoled theme, because iOS reads that color from the theme-color tag at launch and the tag was the canvas. The tag is now the color at the top of the page (Pocket shell head, otherwise the page color), the safe-area strip is painted that color, and the value is saved in spotplus.chrome as status so the next launch is already right. The bottom strip stays the foot color. A wallpaper leaves the in-page strip clear so the photo continues, and the system bar still uses the interface color. Checked in Chromium at 390×844. Shell spotplus-shell-v4164.

## 4.16.3 (2026-12-14): Screen edges match the page
The top status strip and the bottom home-indicator strip follow the interface. Pocket uses the shell (head at the top, foot at the bottom). Other skins use their page color. Spot+ and Original keep the theme color, and follow the song only while Now Playing is open. The phone tab bar is the page surface instead of a fade to black. Checked in Chromium at 390×844. Shell spotplus-shell-v4163.

## 4.16.2 (2026-12-14): Cover inset
Track rows on every interface pad the thumbnail in from the screen edge (about 36px at a 390-wide phone, was about 22px). A Now Playing loop no longer fills the bezel: the canvas sits under the header, centered, with space on both sides. Pocket keeps a smaller frame so the wheel still fits. Checked in Chromium at 390×844 on Pocket, Spot+ UI, Vinyl, Stick and Original. Shell spotplus-shell-v4162.

## 4.16.1 (2026-12-14): Player frames
The new players were letting a square cover paint outside its frame, so edge type from the artwork crossed the header and the lyric line (seen on Stick, silver and pink, on a phone). The cover is now clipped to the frame, the frame is sized to the space above the controls, and the lyric stays under the art. Stick’s pad is darker so the white glyphs read. Carry’s player background stays on the shell color instead of fading to black, so silver ink stays readable. Checked in Chromium at 390×844 with a cover that has type on its edges. Shell spotplus-shell-v4161.

## 4.16.0 (2026-12-14): Interface collection
Sixteen original players in css/ui-infinity.css, registered like the other skins (data-ui, ui-shared list, index.html, sw.js). Finishes use data-finish; Pocket colors still use data-pocket. Names are Spot+ names (Carry, Disc, Poster, Stick, Mono, Cartridge, Tile, Cross, Tonal, Glyph, Float, Journal, Desk, Bloom, Bitmap, Paper), not manufacturer names. Album flow (#/flow) is recent plays on this device, seven covers at most, not the full catalog. Automatic looks are one preset (interface-rules.js): night, wide, or narrow. They call applyUIEngine and do not touch audio. Driving layout and the quieter player are settings, not CarPlay, Android Auto, or a system fullscreen lock. New visualizer modes (bars, ring, pixel, vu) draw from the existing AnalyserNode; CORS-blocked audio still reports and draws nothing. Theme files are spotplus-theme version 1 and reject markup. Not in this release: a full home-module builder, Document Picture-in-Picture, genre-based rules, and a headphone workshop beyond the existing equalizer. Checked in Chromium at 390×844, not on a physical phone. Shell spotplus-shell-v4160.

## 4.15.0 (2026-12-14): Release finish
Shared chrome, not a new skin. Search suggestions hide the duplicate recent-search chips while the list is open. Spot+ sheets are a solid mix of the surface so the tab bar does not read through the notes. Library and folder search inputs are their own pill (they had no outer field). Header and home profile controls are 44px. Horizontal chip rows, DJ hints and shelves fade at the clipped edge. Selected Pocket chips use the solid shell foot (the screen-bar gradient is too light at the top for one text color). Gold uses dark screen ink, including over a wallpaper. The floating dock no longer underlines the selected tab. Shell spotplus-shell-v4150.

## 4.14.3 (2026-12-14): Pocket glass
Colored Pocket surfaces (What’s new, search, cards, chips) are a tint of the shell. The 4.14.2 lift was 86% white, so the notes sheet was a white panel with light text, including over a wallpaper. Clear + scene uses the same tint as frosted glass. Shell spotplus-shell-v4143.

## 4.14.2 (2026-12-14): Pocket chrome
Colored Pocket players paint the header, search, cards, mini player and tab bar in the shell color. They were near-black bars (`--paper` / `--panel`) sitting on the bright shell, because the shared skin rule lists `#np` inside `:is()` and that id specificity kept those bars on the dark paper. Shell spotplus-shell-v4142.

## 4.14.1 (2026-12-14): Label credits
Church by Promoting Sounds failed: the library credit is the label, the upload is "Promoting Sounds & Tommy Ice - Church", and "Promoting Sounds Church" only returns church bells. Deezer contributors now add one search (`creditedSearch`) when the title search is weak, and rankAudioMatches counts an artist named anywhere in the credit list. skipUnavailable clears the audio element so a seek cannot play the previous song. Shell spotplus-shell-v4141.

## 4.14.0 (2026-12-13): Pocket colors
Pocket Blue, Green, Pink, Red, Purple and Gold share the Pocket layout. applyUIEngine keeps data-ui=pocket and sets data-pocket to the color; the stored uiStyle is pocket-blue and the rest. Shuffle and repeat on the wheel are 30px circles (the 4.12 44px tap size was the square). Shell spotplus-shell-v4140.

## 4.13.0 (2026-12-13): Bring your whole Spotify history
4.13.0: lifetime listening history now rides in the account's existing 'spotify' section as compact 'life' (compactHistory/expandHistory/mergeCompact in listening-history.js; ids kept so merges never double). Uploaded after an import (50+ new) or daily; never uploaded when this phone couldn't read its history. Rewind: yearsSummary (Wrapped per year) + importCard guide. No worker change.

## 4.12.0 (2026-12-13): Mobile controls across all 18 styles
- css/ui-controls.css loads last. The cover uses the height left by the controls. The lyrics card scrolls below the footer, and all five tabs share a grid. Shared tap sizes, focus and selection states, clearer Settings text and an alert on retry screens.
- Chromium production build with fixture data at 375×667 and 390×844, light and dark (72 cases). Checked Settings width, Now Playing tab overflow, 44px buttons and selected Cover contrast (minimum 10.91:1). Physical iPhone, WebKit and full AA audit still outstanding. npm test 523 passed, 4 existing skips. Build passed.
- Sound reported working again. No audio or Cloudflare changes. Live /match with rankAudioMatches returned Esham's Ex-Girlfriend (176s, score 192). Jay Park's Sex Trip returned no items for five query variants. No full-stream check.

## 4.11.0 (2026-12-13): Download liked songs
- Extends the existing keepFavourites job (app.js): wanted = favourites (if keepFavorites) + likedForDownload() (if downloadLiked; newest likes, max = likedCap MB / 5). Same AUTO_KEY bookkeeping, so only automatic downloads are ever removed. New enoughRoom(): skip when storage.estimate shows < 400 MB free.
- Triggers: 45 s after start (as before), 20 s after a likes change when on, 1.5 s after turning the setting on.
- Settings: toggle 'downloadLiked' (default false) + 'likedCap' select (default '1000'); settings view re-routes on toggle so the cap appears. Checked in Chromium at 390x844.
- Wi-Fi only isn't possible on iOS (no navigator.connection); the setting text says so.

## 4.10.0 (2026-12-13): Instant skips, screen off too
- intro-warm.js: pump used to sleep while document.hidden, so lock-screen skips found no saved opening. Now queue items (warmIntros front:true -> urgent set) keep warming while hidden; browsing extras (liked songs, opened lists) still wait. Session cap 80 -> 150.
- player.js: load warms upcomingTracks(10) (was 6); playNext/addToQueue also warm the next 10 after 800 ms.

## 4.9.0 (2026-12-13): More songs found
- audio-selection.js buildMatchQueries: after primary / official audio / raw, adds '<title> <artist>', '<artist> <title> lyrics', '<title> <artist> audio' and '<artist> <album> <title>' (album from track.album), brackets stripped.
- api.js bridgeMatches: previously only queries[0..1] ever ran. Now, if still no matches, tries queries[2..5] one at a time until best() returns something. Only costs time for songs that would otherwise fail.
- player.js skipUnavailable(t, trigger): on skip-prev, play-list or queue-jump it stops on the song with 'isn't available right now' instead of next(). Auto-advance and skip-next still skip.
- Not verified live: couldn't run the in-browser resolver from this sandbox. Real test is the user playing Esham 'Ex-Girlfriend'.

## 4.8.0 (2026-12-13): Starts every time
- Likely cause of the user's blank start-up: iOS WebKit sometimes never completes indexedDB.open in home-screen apps; store.ready() (awaited by gate.js and app.js top level) and app.js's await photo.loadPhoto() both used IndexedDB with no timeout, so app.js never ran (shell drawn, no icons, nothing tappable).
- store.ready() now memoizes loadSaved() and races it with 2.5 s; loadSaved emits 'spotifyAccount' when it finishes late. photo.loadPhoto raced with 1.5 s.
- store read()/readHot(): values whose shape doesn't match the default (array vs object vs primitive) fall back to the default.
- tests/startup-resilience.test.mjs: hung IndexedDB + wrong-shape saved data.

## 4.7.3 (2026-12-13): on-screen start-up error + reset
- The user's iPhone stayed blank on 4.7.1 (4.7.2's Pages deploy took >5 min). 4.7.1 starts fine fresh and from its SW cache in Chromium, so the crash depends on that phone's data; the error was never visible.
- js/shell.js: records start-up errors; 10 s without `spotplus-ready` shows a full-screen "Spot+ couldn't start" with the errors and a "Reset and reload" button (clears spotplus-shell caches + unregisters the SW + reloads; never localStorage/IndexedDB). Auto-repair once still runs on a matching error or at 30 s.
- sw.js: install only refuses ok=false or empty files (Safari may report compressed Content-Length); activate navigates open windows so they reload into the new version.

## 4.7.2 (2026-12-13): self-repair on broken start-up
- User saw a blank Home with no nav icons on iPhone. Live files were correct; in WebKit tests, launches that got a cut-off module crashed with "i.ready is not a function" (gate.js store namespace) or "Importing binding name 'normalizeFolders' is not found". Cause: a module in the cache incomplete/empty; the SW used cache.addAll with no completeness check and shell files are served cache-first, so a bad copy persists.
- sw.js install: fetch each shell file, require ok + non-empty + Content-Length match (when not compressed), then put; any failure rejects install (old version stays).
- js/shell.js (deferred classic, runs before the gate.js module): before `spotplus-ready`, a start-up error matching module/link failures, or 30 s without start, deletes `spotplus-shell*` caches, unregisters the SW and reloads once (sessionStorage guard 2 min). Records `spotplus.lastRepair` in localStorage. Tested in Chromium: healthy = no repair; emptied folders.js = repair + one reload.

## 4.7.0 (2026-12-13): Jukebox and Media
- css/ui-jukebox.css (old-iTunes-like: metal bars, LCD status in .np-info, striped rows via nth-child(even), blue selection) and css/ui-media.css (old Windows Media Player-like: gloss bars, curved .np-ctrls bar, orb play button). Registered in ui-engine, ui-shared, index.html, sw.js. Original names only. Checked at 390x844.

## 4.6.0 (2026-12-13): Pulse, Atlas, Radio
- css/ui-pulse.css (Deezer-like; CSS equalizer on `.trow.playing .tdur::after`), css/ui-atlas.css (Amazon Music-like), css/ui-radio.css (Pandora-like). Registered in ui-engine UI_STYLES, ui-shared.css selector list, index.html and sw.js. Original names only, no brand names or logos. Checked by screenshots at 390x844.

## 4.5.0 (2026-12-13): Glass, Stream, Hi-Fi and Wave styles
- Asked for: Apple Music, YouTube Music, Tidal and SoundCloud style UIs. Built as styles in their spirit with neutral names (no brand names, logos or icons anywhere in the app): css/ui-glass.css, css/ui-stream.css, css/ui-hifi.css, css/ui-wave.css; registered in js/ui-engine.js, ui-shared.css list, index.html, sw.js.
- Glass re-enables `#np .np-bg` (blurred cover) that ui-shared hides for the other styles. Wave masks the seek `input[type=range]` with an SVG waveform and fills it with `--p` (set by app.js on input/time).
- Checked by screenshots at 390x844.

## 4.4.0 (2026-12-13): song comments in Now Playing
- js/song-comments.js (data + safety) and js/comments-ui.js (the tab), css/comments.css. comments-ui is loaded lazily the first time the tab opens (`commentsUI()` at the end of js/app.js); `setNPMode('comments')` and `syncNP` call `show(track)`.
- Storage: no server. NIP-22 kind 1111 events on the Moments relays (jam-mesh RELAYS), `i` = `spotplus:song:<sha256(artist|title) first 32 hex>` (songKey tidies feat./brackets/case), `t` = `spotpluscomments`. Replies: `e` + `p`. Moment: `spotplus-at` seconds. Media: `imeta` (url, m, x, dim, fallback) on the Moments Blossom HOSTS. Likes kind 7, reports kind 1984, removals kind 5 (only the author's count).
- Safety rules (all tested in tests/song-comments.test.mjs): signatures verified by query/subscribe; text only via textContent-equivalent escaping; media only from HOSTS with the URL containing the `x` hash and m = jpeg/png/webp/gif; photos redrawn through canvas (EXIF/GPS gone) with optional filters; GIFs kept as-is, 8 MB cap, magic-byte check; MASK words masked, SLURS hidden behind "Show"; 8 s rate limit + repeat-text refusal; block (moments block list), report hides for the reporter and for everyone at 3 distinct reporters; reported media blurred until tapped.
- No GIF search: GIF APIs (GIPHY, Tenor, Klipy) all need an API key. GIFs come from the phone for now. If the user wants search, a free key on the Spot+ Relay worker would be the way.
- Checked in Chromium at 390x844 with a fake relay (sample comments, likes, a reply, a moment chip).

## 4.3.0 (2026-12-13): four more interface styles
- New ids in js/ui-engine.js UI_STYLES: amp, pocket, tape, aero (picker cards come from UI_STYLES automatically; previews are `.ui-mini-<id>` at the end of each CSS file).
- css/ui-amp.css (VT323 LCD, steel bevels), css/ui-pocket.css (screen + 3x3-grid control wheel; nth-child placement assumes the 7 buttons in .np-ctrls), css/ui-tape.css (cassette shell via .np-art padding + ::before reels, Permanent Marker label), css/ui-aero.css (gloss + orb buttons, -webkit-box-reflect cover).
- ui-shared.css selector list extended to the four ids, plus a rule that makes the Now Playing header/footer transparent for them.
- Fonts added with licenses: fonts/vt323.woff2 (OFL), fonts/permanent-marker.woff2 (Apache-2.0), from @fontsource. Both are in sw.js's shell list.
- Researched: classic desktop player skins and 2000s pocket players; on GitHub, Webamp and a "Spotify 2006" project with three retro skins over a modern player. Nothing was copied (no skins, logos or code); the styles are original CSS in the spirit of those eras.
- Checked by screenshots at 390x844, dark and light.

## 4.2.0 (2026-12-13): background memory, swipe to queue, Vinyl/Neon redesign
- Report: playback stopped ~4 min into "Without You" with the screen off and came back at 0 s (iOS closed the page); the user saw Apple Music take over the lock screen. Cause found: `SeamlessStream.segments[i].blob` (a whole-song copy) was kept for every song in a gapless session. `evictOld()` now nulls blobs before `cur - 1`. `heal()` only uses segments from `cur`, so this is safe.
- intro-cache.js: `memo` holds metadata only; bytes live in `hot` (40 most recent, ~7.5 MB). `getIntro` returns null (and promotes) when bytes aren't hot; `promoteIntro` loads from IndexedDB; intro-warm promotes queue songs.
- Logs: "paused by iOS ..." (pause classified os-interruption) and "iOS closed Spot+ while it was playing ..." (checkpoint restore with intent playing).
- Swipe a song row right (>=80 px, clearly sideways) to add to queue: end of js/app.js, CSS at end of css/refinements.css.
- Vinyl and Neon CSS rewritten (css/ui-vinyl.css, css/ui-neon.css). Vinyl was designed in Figma ("Spot+ UI styles: Vinyl and Neon redesign", the user's Figma drafts); the Figma MCP hit the Starter plan's call limit before Neon, so Neon was designed in CSS directly. Checked by screenshots at 390x844 in Chromium (dark and light). Minimal unchanged (the user likes it).
- The iOS lock-screen player opening another home-screen web app (e.g. kinako) is iOS behavior; nothing in Spot+ controls it.

## 4.1.1 (2026-12-13): queue openings, paced appends
- From the 4.1.0 report: saved openings start in 29–38 ms (15/19 starts under 0.5 s), but lock-screen skips to cold songs took 850–950 ms, and "the cure" (297 s) hit QuotaExceeded 1 s in, fell back, then stalled screen-off (NETWORK_STARVATION).
- player.js `load`: 1.5 s after each load, `warmIntros(upcomingTracks(6), {front: true})`. intro-warm session cap 40 → 80.
- seamless-stream.js `appendWithRoom(bytes, {pace})`: for the playing song's own stream (`segments[cur] === seg`), when still full after the quick retries, `paceAppend` waits (2 s steps, up to 10 min) while >8 s is buffered ahead, frees heard audio minus 15 s, and appends then. Queued songs keep the fast "no room" path.
- Test added in tests/seamless-quota.test.mjs.

## 4.1.0 (2026-12-13) — Vinyl, Neon, and Minimal
- Settings → Appearance selects any registered interface. Themes shows five live previews. Shared mobile rules live in css/ui-shared.css; each new style has its own sheet. Fraunces and Oswald are bundled with their OFL licenses.
- Checked the production build in Chromium at 390×844 in both modes with a local WAV. Audio time advanced on the same element through picker switches. Checked lyrics, library, search, Settings, cover controls, and reduced-motion record behavior. Physical iPhone performance remains unverified. No audio or worker changes.

Last updated 2026-12-13, version 4.1.0. Research on Metrolist/NewPipe/ViMusic/OuterTune: docs/relay-research.md. Read this before changing playback.

## 4.0.0 (2026-12-13): instant start from saved openings (iPhone)
- `js/intro-cache.js`: IndexedDB `spotplus-intros`, first 196,608 bytes of a relay file per track+fmt, with the upload id (`X-Spotplus-Video`), itag and total length from `Content-Range`. Max 500, least recently used go first.
- `seamless-stream.js appendStream`: with `meta.intro`, appends the saved bytes at once, then races `continueUrl()` (id pinned to the saved upload, `alt` removed) with `Range: bytes=<intro>-`. The 206 must start at that byte, end in the same total, same video/itag, or it throws `introMismatch` and `meta.onIntroBad` drops the opening. Normal streams save their opening via `meta.onIntro`; `track-prefetch.js` saves from downloaded songs.
- `js/intro-warm.js`: fetches openings (Range 0..INTRO) for the newest 25 liked songs 9 s after start and for the first 8 songs of a list you open; iPhone only, 2.5 s apart, 40 per session, not on data saver/2g/preload off.
- Telemetry: `fastStarts` (tap to sound <= 500 ms), `introStarts`, `fastStartRate`; shown in the playback report.
- Tests: tests/intro-start.test.mjs (5), all 513 pass, smoke-gapless PASS. Not yet heard on a real iPhone. No worker change.

## 3.9.2 (2026-12-12): renamed to Spot+ Relay
- Every user-facing "Spot+ YouTube Relay" / "YouTube Relay" (Now Playing, playback details, Settings, notices, the worker's error text, changelog, docs) is now "Spot+ Relay". Internal names (`ytrelay`, `youtube-relay.js`) are unchanged.

## What Spot+ is
A music PWA (GitHub Pages: https://coye2.github.io/spot-plus/) plus a Cloudflare Worker
(`canvas-bridge/`, https://spot-plus-canvas.pwr97pnmkn.workers.dev). The owner plays it as an
iPhone home-screen app.

## Owner's non-negotiable rules
- No home PC/self-hosted server, no native app (IPA/APK/sideload), no required paid services.
- Full-length songs only: **no 30-second previews, no ads** (never use the YouTube embed player in Automatic).
- Real iPhone PWA playback: background audio, lock-screen controls, automatic queue advance, fast start.
- Don't break existing features. Don't claim something works until tested.
- Every fix: add an entry at the top of `js/changelog.js`, bump `package.json` version and the
  `SHELL_CACHE` name in `sw.js` (`spotplus-shell-vNN`), then `npm run changelog`.
- The owner deploys the worker from his phone with CF Term (cfterm.pwr97pnmkn.workers.dev): push worker code to
  main, then give him `gh-deploy coye2/spot-plus canvas-bridge` (relays: `gh-deploy coye2/spot-plus canvas-bridge/relay-eu.jsonc`,
  same for relay-asia/de/west). gh-deploy follows relative imports (incl. ../js/*.js), no npm packages, no assets or
  wrangler.toml. First used 2026-12-08: install count (Durable Object) survived the deploy.
- Older way, from his PC (via his assistant Takumi, PowerShell):
  `cd $HOME\spot-plus; git pull; cd canvas-bridge; ..\node_modules\.bin\wrangler.cmd deploy`
  App changes go live on push (GitHub Pages).
- Maintenance mode is ON (`js/boot.js` `MAINTENANCE=true`, `js/maintenance.js` `MAINTENANCE_MODE`).
  Only turn it off when the owner says so.
- Do not use piracy sources (shared Tidal/Qobuz/Deezer accounts) or scraped private API keys.

## How audio works now (Spotube-style relay)
1. App asks the worker `/match?q=artist title` → ranked YouTube uploads.
2. App probes `/yta?id=<videoId>&fmt=aac|opus|low|low-opus` with `Range: bytes=0-1` (js/api.js `relayStream`).
   Probes are hedged: next upload starts after 1.5 s if the first hasn't answered; max 2 in flight.
3. The `<audio>` element plays the `/yta` URL directly. The worker (`canvas-bridge/youtube-relay.js`)
   gets a googlevideo link via InnerTube and streams it, stitching bounded slices
   (1 MB first, then 4 MB) into one response with exact Content-Length (Safari needs that).
4. SponsorBlock `music_offtopic` segments are skipped (`js/sponsorblock.js`, player `skipNonMusic`).

Key facts learned the hard way:
- YouTube client: **VISIONOS (id 101, v1.02)** is primary, **ANDROID_VR 1.43.32** the fallback (1.65.x gets
  SABR-only / refused since 2026-08-17); IOS needs a PO token and is not asked.
- The worker must not pass the incoming request's abort signal into upstream audio fetches: live in 1.9.48 that
  cut every stream after ~100 bytes. Lookups per song are capped (RESOLVE_BUDGET) under Cloudflare's 50 subrequests.
- Only one audio element may make sound: pause()/toggle() call silenceOthers() (1.9.49 fix for "paused but still playing"). Check yt-dlp's `yt_dlp/extractor/youtube/_base.py` when it breaks again.
- googlevideo links are tied to the requesting IP and refuse open-ended ranges → the worker must fetch
  in the same invocation, in bounded slices.
- Links can be cut off after the first chunk; the worker checks the last 2 bytes before using a link,
  and re-resolves once if a slice is refused mid-song.
- YouTube's bot check ("Sign in to confirm you're not a bot") still refuses some uploads at random;
  the app tries up to 3 uploads in 2 rounds. Not 100% guaranteed.
- Safari misreads the duration of YouTube's fragmented audio (shows 6-9 min). The player uses the
  match's real length for relay sources (`knownLength()` in js/player.js).

## Learned 2026-12-07 (2.2.18–2.2.23)
- **Relay regions differ a lot.** Fresh-song HEAD checks: main, Asia, US West ~5/6 OK (0.3–0.8 s); Europe ~2/6;
  Germany 0/6 (YouTube refuses its IPs). `RELAY_REGIONS` order is the new-device default; each device learns its own
  odds, seeded by the hourly GitHub check (`.github/workflows/relay-health.yml` → `scripts/relay-health.mjs` →
  `relay-health.json` on the `relay-health` branch, read via raw.githubusercontent.com; `applyRelayHealth` in api.js).
- **iPhone doesn't buffer a second `<audio>`** until it plays, so "Player B" preloading did nothing there.
  `js/track-prefetch.js` downloads the next relay song into a Blob (after 8 s played / 30 s buffered, at once when
  hidden) and `load()` plays it from memory (`cacheLayer: 'prefetched'`); the last one is kept for Previous.
- **Screen off:** prefetch runs stage A at once when `document.hidden`; if no link is ready when a song ends,
  `bridgeWithSilence()` loops a silent WAV on the same element so iOS keeps the audio session (listeners ignore it).
- **Touch prewarm** (`api.prewarm(t, {interactive:true})`) gets backup-region hedges; background prewarm doesn't.
- **Playback log:** `js/playback-log.js` (localStorage, survives restarts) + Settings → Copy playback report.
  Ask the owner for a report after any playback problem.
- **Worker deploy workflow fails:** `CLOUDFLARE_ACCOUNT_ID` secret is empty (owner will add it later). Until then
  worker changes go out only via Takumi on his PC. Pending worker idea: try alternate uploads in parallel and
  a one-request `/play` (match + relay) to cut first-tap latency.
- **Spotify helper (2026-12-24):** on iPhone Safari, open.spotify.com/collection shows a "Continue in the Spotify app" wall even with Request Desktop Website; the home page works. Connect links now open `/`, and helper 1.9.5 `leaveWall()` moves off the wall once (keeps query + #fragment). The wall page still loads web-player.js, so detect it by its text, not by scripts.
- **Spotify helper:** Spotify's phone site hides the library and rate-limits the Web API (429). Phones should use
  Request Desktop Website; helper 1.9.x falls back to the Web API, then to public playlists via the worker.
- **DJ:** `moodFor()` in dj.js turns plain-words requests into moods/decades; moods use `api.buildPlaylist(q, n,
  {titleSongs:false})`, which returns `{tracks, from}` (not an array).

## Learned 2026-12-07 evening (2.2.26–2.2.34)
- **AirPlay:** iOS sent the muted Canvas `<video>` to TVs ("This video is playing on…"): `#npCanvas` now has
  `x-webkit-airplay="deny"` + `disableremoteplayback`. Audio elements set `x-webkit-wirelessvideoplaybackdisabled`
  so AirPlay streams the sound from the phone (Roku spun forever when handed the relay URL). `receiverFetchesSong()`
  in player.js keeps blob:/memory playback off only when the receiver fetches the song itself (Cast, or AirPlay
  that ignored sound-only).
- **Now Playing artwork:** one 512 px square blob: JPEG made on the phone (`squareArtwork`), small 250 px cover first.
  iOS shows nothing if the chosen artwork is too big. Roku still showed a placeholder at 2.2.29; 2.2.31 is the
  blob version — confirm with the owner whether the lock screen shows covers.
- **Search spelling:** `nearSpellings()` in api.js ("alestorm" → Alastorm) runs after results show (`raw.spelled`);
  uses YouTube /match once only when an exact-name artist has no such song. Small Deezer artists have empty
  `/artist/{id}/top`, so it re-searches with the corrected name.
- **Startup:** background-catalog.js (336 KB) loads on demand (`scene.loadCatalog()`), QR lib after start. Modules
  already modulepreload; remaining cost is JS execution (~2.2 s at 4× CPU throttle ≈ 0.5 s on a recent iPhone).
- **Wallpapers:** phone "All" stopped cascading through ~60 categories when Alpha Coders returns nothing.
- **Audit tooling:** /tmp scripts aren't kept; the approach: seed library via store APIs, visit routes at 390×844
  dark+light, check overflow / tap targets < 32 px / `.btn` style variants, screenshot contact sheets.
  Each run costs worker requests (keep runs lean; the account has a 100k/day cap).

## 3.9.1 (2026-12-12): quota on a fresh stream
- Owner's 3.9.0 report: the doubled-length fix works ("reached the song's real end (241 s; Safari guessed 482 s)"), and gapless transitions work with the screen off. A fresh stream hit QuotaExceeded on its first song (the old one's memory not yet freed): `appendWithRoom` now retries up to 3× with 350 ms waits when nothing heard can be removed. `streamQuotaUntil` is now 20 s instead of 60 s.

## 3.9.0 (2026-12-12): Spotify-style cover player, swipe to skip
- Swipe: `player-gestures.js` takes the drag anywhere in `.np-body`/lyric line (art found by querySelector; the canvas hides `.np-art` with pointer-events none). The cover follows the finger and is thrown out and slid in on skip. iOS never fired the swipe before because `.np-body` had `touch-action: pan-x` (Safari took horizontal pans and sent pointercancel); now body is `pan-y` and `.np-art` is `none`. Harness `/tmp/cover.mjs`: mouse drag on the art skips.
- Layout (`css/now-dj.css`, max-width 767px): art `min(100vw - 48px, 46dvh, 520px)`, lyric line 17–20 px. Video loops: `.np.has-canvas:not(.living)::before` gradient at z 1, canvas z 0, content z 2. Living cover shows the art over a blurred drift.
- Queue quota loop (owner's report: 30+ "no room" lines per song): `append()` skips a key for 30 s after a no-room (`this.noRoom`). `appendWithRoom` now removes everything heard more than 15 s ago, the current song's start included (heal can refill from the blob).

## 3.8.3 (2026-12-12): race join, stale stream errors, memory on detach
- Owner's report: songs logged "gapless stream on, streaming" twice, 1.5–2.5 s apart (3–4.5 s starts). `api.onRelayReady` called `playAssigned` on the faster region, restarting the stream. Now, while streaming, it calls `seamless.joinRace(url)`, which launches that URL in the running race at once.
- `onError` ignores errors from a stream whose song (`seamless.current?.key || seamless.firstKey`) is no longer `current()` (a stale quota error skipped "Charmer"). A quota error makes the next minute use the normal start (`streamQuotaUntil`). `detach()` aborts and removes the SourceBuffer to free iPhone memory.

## 3.8.2 (2026-12-12): doubled lengths, full iPhone buffer
- Owner's iPhone report: prefetched/offline songs ran exactly 2× (Twin Size Mattress 265 s → 530 s; relay file verified single, 4.29 MB). Safari's guess is wrong and plays silence to it. `trueLength()` in player.js = relay length, else listed length when the element's guess > 1.4× listed; `timeupdate` calls `songFinished()` once at real + 0.75 s when the guess is > real + 3 s (not while the gapless stream is active).
- `QuotaExceededError` during gapless: `appendWithRoom()` removes played audio right away (the old `evictOld` queued the removal after the retry, so the retry always failed), retries once; a queued next song that still doesn't fit is left out (normal start). Quota errors don't count toward the day-off; flag cleared again (`spotplus.gapless.reset382`). Tests: `tests/seamless-quota.test.mjs`.

## 3.8.1 (2026-12-12): network failures no longer disable streaming/gapless
- `SeamlessStream.race` marks download failures `err.network = true`; the player's `onError` only sets `streamFirstBroken` and counts toward the 24 h `spotplus.gapless.offUntil` for real engine errors. One-time clear of that flag (`spotplus.gapless.reset381`). WebKit test (`/tmp/wk-times.mjs`): start 1.5 s, pause/resume fine, gapless into the queued next song, skip 0.5 s; times match (244 vs 243 s metadata).

## 3.8.0 (2026-12-12): lyrics like Spotify
- Search: the lyrics slot moved below the Top result/songs; `queryIsATitle()` skips the lyrics search when ≥75% of the query words are a listed song's title/artist/album or an artist name; `renderLyricMatches` drops songs already on screen (Top result `b`, `.trow .ttitle` text) and their live/remix/cover versions (`base()` title), puts the best-overlapping (≥50%) lyric line under the Top result (`.lyric-under`), and lists at most 3; `highlightLyric` starts long lines near the first matching word.
- Player card: all lines rendered once (`.nlc-track`), active line kept second from the top by translateY, fixed 236 px height with a bottom fade mask, header "Lyrics preview". Full lyrics (`.np[data-mode="lyrics"]`): song color background, 24–32 px bold lines, white / 72% / 45%.

## 3.7.0 (2026-12-11): ISRC matching
- YouTube search for an ISRC in quotes (`"US5261521802"`, through the normal /match bridge) returns the official upload (Topic art track or the artist's official channel) when one exists: 7/16 hit in a mixed sample, all correct (Belmont “Bowser's Castle” Topic 178 s, which title search never surfaced; Movements “Nineteen”, whose correct label upload is titled “(Live Video)”). `api.trackIsrc` gets the ISRC from Deezer (`/track/{id}`; for Spotify imports a plain search + exact title/artist/length match; Deezer's `artist:"" track:""` syntax returns nothing for many songs), cached in `spotplus.isrc` (misses retried after 14 days). `bridgeMatches` runs it beside the normal search (≤1.5 s extra); hits within 8 s of the length get `isrc: true` → score 1000 in `rankAudioMatches`. `MATCH_VERSION` 7 → saved picks and downloads re-checked.

## 3.6.1 (2026-12-11): Belmont again + downloads
- “Bowser’s Castle” has no studio upload on YouTube or YouTube Music (checked: search, “Provided to YouTube by”, YTM search) and isn't on Deezer; candidates are the label's music video (+36 s), instrumental/karaoke/live uploads, a city-tagged concert video “(Des Moines)” and a clean 172 s copy. `unexplainedTag()` (−45) for non-artist/non-Topic uploads whose bracket text isn't harmless (official audio, HQ, lyrics, feat., year…) or part of the song's own title. `MATCH_VERSION` 6 (exported).
- Downloads kept their old (live) audio: `recheckDownloads()` (app.js) re-ranks each download whose remembered match predates `MATCH_VERSION` and re-downloads only when the pick changed (not on cellular, one at a time, skips manual picks; `spotplus.dlRecheck`). `pickMatch` re-downloads a downloaded song with the chosen version. Verified in Chromium: planted download from the concert video → re-matched to the clean upload and saved (2.0 MB).

## 3.6.0 (2026-12-11): iOS start racing (tested in WebKit)
- Playwright WebKit (`node /tmp/lk/node_modules/playwright-core/cli.js install webkit`, PLAYWRIGHT_BROWSERS_PATH=/tmp/pwb) runs the live site with an iPhone UA: it has MediaSource (not ManagedMediaSource) and plays AAC, so the stream-first path runs. Note: the page's upgrade-insecure-requests sends localhost subresources over https, so test routes must match both schemes; use waitUntil 'domcontentloaded'.
- Found: a region that answers the warm probe but then stalls the download held the first song for up to 12 s (stall budget for cold relay starts) before a retry. `SeamlessStream.race()`: if no audio within 1.6 s, the next-best region (`api.relayHedgeUrls`, up to 3, best odds first, never one that refused the song) is asked too; first audio wins, the rest are aborted; a fast failure moves on at once. Normal WebKit starts 0.8–1.4 s; with stalling regions ~4 s (was 12 s+).
- Not testable here: ManagedMediaSource and lock-screen behavior on a real iPhone. A/B: Settings → Playback → Gapless playback off returns iOS to the plain `<audio src>` path.

## 3.5.0 (2026-12-11): friends on Moments
- Follow (`spotplus.momentsFollowing`, ⋯ menu), Following tab (`fetchFeed({authors})`, live feed filtered to followed authors), "Listening now" strip (`friendsListening`: NIP-38 kind 30315, d=music, `expiration` = song end, `spotplus-song` tag), opt-in sharing (`spotplus.momentsShareListening`, default off; published from app.js on song change). Follows sync in the account `moments` section (merged as a union).

## 3.4.0 (2026-12-11): favorites offline, Smart Radio, devices
- `keepFavourites()` (app.js): On Repeat (25) + most-played (n ≥ 3) up to 30, downloaded quietly every 30 min (not on cellular / data saver), tracked in `spotplus.autoKept`; songs that stop being favorites are removed unless in a kept list. Setting `keepFavorites` (default on).
- Smart Radio (`mixes.radioAfter`): artists related to ≥2 of the last 3 artists add 2 top songs each (every third pick); per-song skips (`spotplus.songSkips`, early skip +1, finish −1, ≥2 = left out) also apply to Daily Mixes.
- Account `devices` / `revoke` routes (need a worker deploy) and a devices list + synced line on the account page. Lyrics card checked on screen (soft white / bright white).

## 3.3.0 (2026-12-11): niche-artist matching + buffer ahead
- Owner: “only live performances get pulled for Belmont”. Real results showed: a fan concert video titled with “Buffalo, NY - 06/09/2023” (no “live”) won; a “Sub. Español” fan copy tied the label’s own upload. `audio-selection.js`: `SHOW_RE` (dates, “City, ST”, full set, tour/festival year, in concert, pro-shot, front row) joins live detection; `FAN_COPY_RE` −30; label channels (Records/Recordings/Music Group/Entertainment) with the artist in the title +18. `MATCH_VERSION` 5 re-checks saved picks. Tests in `match-accuracy.test.mjs`. Note: YouTube has no studio art track for some songs (Bowser’s Castle): only the music video and fan uploads exist.
- Buffer ahead (`player.js` `downloadAhead`): after the next song is in memory, songs +2 (and +3 on Wi-Fi/ethernet) download too, with retries at 20 s / 60 s / 2 min; `track-prefetch` keeps 3 ahead + 1 played and `cancelExcept` takes a list. Live: song +2 in memory, next song started from memory in 33 ms.

## 3.2.0 (2026-12-11): discovery
- `js/discovery.js`: `tasteArtists` (history ms with 45-day decay, On Repeat, recent, likes, Spotify import likes, Spotify stats top artists short/medium/long, minus skips), `withIds` (Deezer ids by exact name, cached in `spotplus.artistIds`; misses retried after 7 days; 14 lookups per build), `discoverWeekly` (related artists of top 10, consensus boost per extra favourite, 1–2 top songs each, unknown songs only, no artist twice in a row), `releaseRadar` (top 25, 30 days or 90 when thin).
- `feed.js` uses them when `taste` is passed (cache keys `spotplus.feed.discover2` / `releases2`). Before this, Spotify-imported songs (no artistId) were invisible to the feed. Live check with the owner's kind of library: 30 midwest-emo picks (Joyce Manor, The Hotelier, Tiny Moving Parts…) in ~4 s.

## 3.1.0 (2026-12-11): reliability + playback check
- YouTube's bot check targets Cloudflare's addresses (same songs always play from a home connection), and each request leaves from a different one: ~70% get through per try (live sample across 6 regions × 6 songs × 2). Relay `WAVES` gained a third wave (visionos ×2, +1.2 s), skipped when YouTube says the video itself is unavailable. `innertubeStream` also retries bot-check refusals in rounds (default 3, 9 s budget) for callers that use `retryLogin`. Needs a worker deploy.
- Backups checked 2026-12-11: Monochrome audio now needs a session (401 SESSION_REQUIRED) → app opens the audio before using it and rests Monochrome 12 h (`spotplus.monoOffUntil`); JioSaavn's public proxy is over its Cloudflare quota (1027) and JioSaavn's own API lacks most Western songs from the US; SoundCloud needs registered credentials. No keyless non-YouTube full-song source is left.
- Playback check (`js/session-check.js`, Settings → About → `#/playback-check`): records ticks, song changes, log lines and screen on/off to localStorage (resumes after a reload), `analyze()` scores start median, gaps between finished songs, stalls (wall clock − song clock > 1.5 s), failures, refills. Tests: `tests/session-check.test.mjs`.

## 3.0.6 (2026-12-11): one-time repair of copied device settings
- Signed-in devices reset `DEVICE_SETTINGS` to `store.settingDefault(k)` once (`spotplus.deviceSettingsRepaired`) with a toast: 3.0.0–3.0.2 had copied them from other devices. Note: patching settings with `undefined` leaves undefined in the store's hot cache until reload, so use real defaults.

## 3.0.4 (2026-12-11): relay circuit breaker skipped every song
- Owner's Android report: each song went RESOLVING→FAILED ~10 ms after load (“Couldn’t find the full version”, 4 in a row). Cause: `noteRelaySong` circuit breaker (2 relay failures → `relayOff` 3→15 min) removed the relay from the race and from the final “patient try”; with SoundCloud off (`sc:false`) and Monochrome failing, nothing was left. Fix: the final try ignores `relayOff` (`relayStream(..., {force: true})`, clears the breaker on success); max pause 6 min. Verified: breaker tripped in the Android test, song plays in ~2 s.
- Seen in the same test: Monochrome answered with audio Chromium couldn't decode (UNSUPPORTED_CODEC) before the relay took over: worth a look.

## 3.0.3 (2026-12-11): device-only settings
- Owner report: Android showed unavailable audio / no songs after signing in. Live Android check (search + play) worked, so the cause was the synced settings: `source`, `quality`, custom servers, Spotify client/relay, `sidebarWidth`, `preloadNext`, `gapless` and uploaded-photo `scene` are now in `DEVICE_SETTINGS` and never sent or applied (`shareableSettings`). Devices already overwritten keep the copied value until changed in Settings.
- Also seen tonight: YouTube's bot check refuses some uploads from every relay region (e.g. c5gGIn3VvaY) while others play; the relay's `alt=` fallback covers it.

## 3.0.2 (2026-12-11): sections new in an update
- Bug (owner report, iOS → Android): devices signed in on 3.0.0 only uploaded dirty sections, so the new `spotify`/`downloads` sections were never sent. `syncAccount` now uploads (merging) any section missing from `state.at`; empty ones are recorded as `at[name]=0`. Sync errors are saved (`lastError`) and shown on the account page.

## 3.0.1 (2026-12-11): Spotify import in the account
- New section `spotify` = {account: Spotify import snapshot, adds: spotifyAdds, covers: plCovers}, sent as `{gz: base64}` (CompressionStream gzip; a 4 MB test import compressed >4×). Merge: newer `capturedAt` wins for the same Spotify account, adds/covers are combined.
- Server stores each section as an index entry in `d:<user>` plus chunks `c:<user>:<section>:<i>` (1 MB each; 8 MB per section, 16 MB per account). `pull` takes `have` (section → at) and returns only newer sections. Old inline `v` entries still read.
- Section `downloads` = {devices: {<deviceId>: {name, songs, kept}}}: each device writes only its own entry (`spotplus.deviceId`); other devices' entries are kept in `spotplus.accountDownloads`. `missingDownloads()` → one-time sheet (“Download your music here too?”, remembered in `spotplus.accountDownloadsAsked`); yes = mark the kept lists + download single songs. Kept-list changes (localStorage, not the store) are noticed via `keptSig`.
- Owner: redeploy the worker (`gh-deploy coye2/spot-plus canvas-bridge`).

## 3.0.0 (2026-12-11): accounts, live Moments, GIF backgrounds
- **Accounts** (`canvas-bridge/accounts.js`, Durable Object `AccountStore`, binding `ACCOUNTS`, migration tag v2): username + TOTP (RFC 6238, SHA-1, 30 s, ±1 step, a code works once), 10 backup codes, per-device sessions (400 days). Only SHA-256 hashes of tokens and backup codes are stored. 6 wrong codes in 15 min lock sign-in. 6 sign-ups per network per day. Routes POST `/account/{start,create,login,me,pull,push,codes,logout,delete}`, JSON sent as text/plain (no CORS preflight). Until the worker is deployed the app shows “Accounts aren’t switched on on this server yet.”
- **Sync** (`js/account.js`): sections library/settings/history/moments, each with its own timestamp; newer wins; library and history merge instead (`mergeLibraries`). Store changes mark sections dirty (3 s debounce); rounds every 45 s while open and on return to the app. The Moments posting key + name are a section, so posts are the same author on every device. The older key-based “Sync another device” still works alongside.
- **Live Moments** (`moments-social.subscribe/liveFeed`): relays stay open while the feed is shown; new posts go in at the top (or behind a “new” pill when scrolled), deletions remove cards.
- **GIF backgrounds**: uploaded GIFs are shown as-is (`rec.animated`, never repainted to JPEG). Worker `/images?gif=1` = Openverse `extension=gif`; `/images?link=` accepts Giphy/Tenor pages and media links and `.gif` files.
- Tests: `tests/accounts.test.mjs` (RFC vectors, full flow, two-device sync), GIF cases in `tests/images.test.mjs`. Browser check (iPhone size, account server run locally behind the page): sign up, wrong code, backup codes, auto-sync, sign-in on a wiped device with a backup code, GIF upload stays a GIF.
- **Owner: deploy the worker** (`canvas-bridge`, `wrangler deploy`) to switch on accounts, GIF search and GIF links.

## Learned 2026-12-11 (2.2.53): iOS drops buffered audio
- Owner screenshot: lock screen frozen at 2:49 of a 3:49 song. ManagedMediaSource may evict buffered data under memory pressure (`bufferedchange` on the SourceBuffer); playback then stalls at the hole.
- Fix: every segment keeps its Blob (streamed songs are re-assembled from their chunks). `SeamlessStream.heal()` runs on `bufferedchange` and from `tick()` when `covered()` finds no audio from the playhead to the song's end (or 20 s ahead): it removes from the current song's start, sets `timestampOffset` back to it and re-appends the current and queued songs. Throttled to once per 2.5 s.
- smoke-gapless removes audio ahead of the playhead and checks it is refilled and playback continues (`player.gaplessStream` is exported for this).

## Learned 2026-12-11 (2.2.52): iPhone stream-first start
- Owner report: Android and PC start instantly, iPhone did not. Cause: a plain relay `src` on iOS makes AVPlayer send a 2-byte probe request (a full relay → YouTube round trip) and buffer a big reserve before playing.
- Fix: on iPhone (`prefersAac()`), a cold relay song (`ytrelay`, `/yta?`, AAC, not prefetched) goes through `SeamlessStream.beginStreaming()`: one `fetch`, chunks appended to the (Managed)MediaSource as they arrive (first piece 40 KB, then 256 KB). The song is a segment with `complete:false` until the download ends; `onEnd`/`atEnd` wait for `complete`, the next song is only appended after it (`pendingKey` stops repeat queuing), and duration/seek use the known song length while downloading.
- Errors from a replaced stream are ignored (`failIf(gen, …)`): the relay-region race (`api.onRelayReady`) re-assigns the song ~100 ms later and the aborted first download used to count as a failure.
- One streaming failure sets `streamFirstBroken` for the session → classic start. Android/desktop never take this path.
- smoke-gapless (iPhone UA, Chromium): song 1 first audio 236 ms, whole 175 s song in 258 ms, song 1→2 now gapless. Set `EXPECT_STREAM_FIRST=0` to skip that assertion. Still unverified on a real iPhone.

## Learned 2026-12-11 (2.2.47): gapless stream
- **js/seamless-stream.js** plays songs back to back from ONE (Managed)MediaSource on the main `<audio>`. When a song
  starts from a full download (track-prefetch), `assignSrc()` opens the stream instead of the blob URL; each next song,
  once downloaded, is appended behind it (`seamlessFeed()`, AAC/MP4 only, 'sequence' mode). The element never changes
  source, so there is no gap and nothing new for iOS to start with the screen locked. `next()` jumps into a queued song
  (17-28 ms in tests).
- While active, `audio.currentTime/duration/buffered` are own-property shims reporting the CURRENT song; the player
  is told at each boundary (`seamlessAdvance()`), which switches `state.index`, `state.source`, lock screen, save.
- Not used with AirPlay/Cast, effects (Web Audio), AutoMix, repeat-one. Any `assignSrc()`, the silence bridge, unlock
  or embed upgrade calls `seamless.detach()` first. Stream errors fall back to `load({startAt, keepSkip})`; two errors
  in a day turn it off on that phone (`spotplus.gapless.offUntil`). Switches: Settings → Gapless playback
  (`gapless`), flag `sPlusGaplessStream`.
- Tests: `scripts/smoke-gapless.mjs` (live worker; crosses song changes visible and hidden; skip). In some sandboxes
  Chromium sends even localhost through the proxy; that script serves dist/ through page routes for that reason
  (smoke-playback.mjs still fails there with 405s).
- **Not yet verified on an iPhone**: ManagedMediaSource opening, background crossing, lock-screen title at the change.
  Ask the owner for a playback report: look for "gapless stream on", "gapless into", "gapless: … back to normal".
- Next step if it holds up: stream the FIRST song into the stream too (append the relay response progressively), so
  even song 1 → 2 has no source change.
- Earbuds: AutoEq/EQ/limiter (dsp.js) only run while the app is open; `handOffForBackground()` drops Web Audio when
  hidden, and iOS ignores `audio.volume`. The AutoEq tab points to iOS Headphone Accommodations for screen-off tuning.

## Open issues (in priority order)
1. **Songs sometimes stop playing until the app is restarted (iPhone).** Cause not confirmed.
   Fixed suspects so far: /health failure disabled the relay for 5 min (1.9.40); a dropped relay
   stream made the app give up on the song (1.9.42 retries with another upload). Remaining suspect:
   the effects engine (`js/fx.js`) holding the audio element in a suspended AudioContext after
   background/interruption. Ask the owner what the screen shows when it happens.
2. Not yet verified on the owner's iPhone: 1.9.40–1.9.42 (song times, stuck playback), background
   playback + lock-screen controls + queue advance with the relay, SponsorBlock.
3. Skips are not always instant: check that the next track's relay probe is prewarmed (`prewarm` in js/api.js).
4. Backgrounds: phones get portrait Alpha Coders phone wallpapers (`device=phone` on `/wallpapers`,
   1.9.41, worker deployed). Not yet checked on a phone. Pinterest was declined (no public search API).
   Wallhaven (free official API with portrait filter) was offered as a second source.

## Testing
- `npm test` (265 tests) and `npx eslint js canvas-bridge`.
- Live worker check, Safari's request pattern: request `bytes=0-1`, then `bytes=0-`, and confirm
  the body length equals the Content-Range total.
- `scripts/smoke-playback.mjs`: end-to-end in Chrome (iPhone UA) against the live worker:
  `npm run build && node scripts/smoke-playback.mjs` (set `CHROME=` and `PLAYWRIGHT_CORE=` if needed;
  `DEBUG=1` logs network). The server must run on port 8080 (worker CORS allowlist). It has not had a
  full pass yet: the last run hit the dropped-stream bug fixed in 1.9.42.

## Learned 2026-12-08: iOS lock-screen player opened the wrong web app
- WebKit bug 267810: tapping Now Playing opened another Home Screen web app. Fixed by a bare-name manifest `id` ("spot-plus"; path-style ids don't work) plus re-adding the icon, since iOS reads the manifest only at install. Confirmed working on the owner's iPhone.
- `start_url` carries `?app=2`; `js/ios-launch-fix.js` uses it to spot icons added before the fix and shows a one-time backup + re-add guide (also Settings → Lock-screen player). Don't remove the `id` or the marker, or every user's icon breaks again.
