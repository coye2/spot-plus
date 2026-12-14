# Spot+ 5.0 — what actually shipped

This is the inventory for Operation Resonance. It separates what the app already did, what 5.0.0 adds, and what was not built. Measurements below were taken in this workspace. They are not phone benchmarks.

## Already in the app before 5.0.0

- Gapless playback and a second audio element for the next song (`js/player.js`, `js/seamless-stream.js`).
- A 10-band equalizer, headphone correction profiles, preamp, compressor, limiter, bass, stereo width, crossfeed, and balance (`js/dsp.js`, `js/autoeq.js`, `js/fx.js`).
- Stream choice of Opus about 160 kbps, AAC about 128 kbps, or a data-saver file about 48 kbps (`relayFormat` in `js/api.js`).
- Source ranking that prefers the right recording over a louder or longer upload (`js/audio-selection.js`).
- Downloads, offline shell, listening history, Rewind, lyrics, comments, jams, and the interface collection through 4.16.4.

## Added in 5.0.0

- Pure Audio. A bypass of the equalizer and effects. The saved sound settings stay. Turning it off brings them back. The browser and the phone can still process audio.
- Streaming quality names: Automatic, Highest available, High, Standard, Data saver. Automatic and Highest available request the same file as High. Standard requests AAC at about 128 kbps. None of these are lossless masters.
- Signal path on Playback details: Source, Decoder, Processing, Browser output. Reported fields are labeled as reported. Missing fields say Unknown.
- Headroom. When the equalizer or bass boost passes 3 dB, the preamp is pulled down so the sum is less likely to clip. The path shows that number.
- A sound file (`spotplus-audio` version 1) to save and open the sound setup. Markup and scripts are rejected.
- Extra equalizer presets with real gains: Balanced, Warm, Podcast, Small Speaker, Metal. Reference remains Flat.

## Added in 5.1.0

- Journey, from songs already on this device, ordered by saved play counts. Missing lengths count as 3 minutes and the page says so.
- Listening profiles that apply only when tapped: Everyday, Pure Audio, Data saver, Late night, Podcast, Focus.
- Home sections that can be hidden and reordered, with one section always left visible.
- A playlist check for repeated title and artist, and a queue line when a later copy is the same song.
- Time capsule for listening history, grouped by year. A song opens search. It does not pick a recording for you.
- Private notes stored on the device.
- Spot+ Doctor: browser audio support and a copyable report that leaves out the display name and account fields.
- A 5-band view of the existing 10-band equalizer, low pass and high pass, and an A and B comparison of the sound setup.
- Speed presets on the existing speed control. The vocal control is labeled as a center-channel cut.

## Not in 5.0.0 or 5.1.0

These were requested and are not implemented. They are not hidden behind a button.

- A second playback engine (WebCodecs, Media Source, or a WASM resampler). The current player is still the one that starts songs.
- Sample-accurate gapless from encoder delay, beat-matched AutoMix, or a transition waveform editor.
- Machine-learning vocal separation, ReplayGain analysis, or true-peak metering of the live signal.
- Fabricated headphone measurements. The existing profile list is unchanged.
- Dolby Atmos, bit-perfect output, CarPlay, Android Auto, AirPlay device discovery beyond what the browser already exposes, or Spotify Connect.
- A free-form home builder with resizeable cards, new interface skins beyond the set already in the app, or a second theme workshop. Home can hide and reorder the sections it already has.
- Offline OPFS migration, a new download manager, or local FLAC decoding beyond what the browser plays.
- Multi-hour memory traces, physical iPhone and Android runs, and relay load at 1,000 or 10,000 listeners.

## Baseline measured here

| Check | Result |
| --- | --- |
| Version before this work | 4.16.4, shell `spotplus-shell-v4164` |
| Automated tests before this work | 537 tests, 533 passed, 4 skipped |
| Automated tests after 5.0.0 | 542 tests, 538 passed, 4 skipped, about 38 s |
| Automated tests after 5.1.0 | 551 tests, 547 passed, 4 skipped, about 42 s. Includes the 5.0.1 splash tests. |
| Where it was run | Linux container, Node test runner, Chromium at 390×844 for the status-bar work |
| Cold start, 120-minute memory, stall rate, relay cost | Not measured on a phone. Not invented. |

Playback with Pure Audio off and quality left on High uses the same relay file as 4.16.4.
