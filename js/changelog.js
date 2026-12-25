// Release notes: the single source for the in-app "What's new" screen and CHANGELOG.md.
// Newest first. Add an entry with every fix.
export const CHANGELOG = [
  {version: '6.0.7', date: '2026-12-24', title: 'Spotify import on iPhone: around the app wall', items: [
    'On iPhone, Spotify shows “Continue in the Spotify app” on its Your Library page in Safari, even with the desktop site requested. Connecting now opens Spotify’s home page instead, and the Spotify Library Companion 1.9.5 moves off that wall page by itself.',
  ]},
  {version: '6.0.6', date: '2026-12-24', title: 'Clearer Spotify import on iPhone', items: [
    'When Spotify shows its phone page (“Continue in the Spotify app”), the Spotify Library Companion now tells you how to switch to the desktop site instead of showing a confusing error. Companion 1.9.4.',
  ]},
  {version: '6.0.5', date: '2026-12-24', title: 'Spotify import fixed for playlists', items: [
    'Spotify updated its website and renamed the request it uses to open playlists, so the Spotify Library Companion could fail on playlists. Companion 1.9.3 uses the new name. Your userscript app updates it by itself, or reinstall it from Settings.',
  ]},
  {version: '6.0.4', date: '2026-12-22', title: 'New songs play again', items: [
    'Fixed: songs you hadn’t played before wouldn’t start, and kept getting skipped. YouTube has started refusing searches from the Spot+ server, so no new song could be found. When that happens, Spot+ now searches YouTube from your own device through a public Piped server, and switches back by itself a few minutes later. Songs you’ve played before were never affected.',
  ]},
  {version: '6.0.3', date: '2026-12-22', title: 'Stuck songs: the cause', items: [
    'Your new report showed what a stuck song was waiting on: a lookup Spot+ starts in the background to get the next song ready, which sometimes never finished. A song you play now waits at most a few seconds for that lookup, then searches by itself, and a background lookup is dropped after 20 seconds. Songs that used to hang start normally, or move on within seconds.',
  ]},
  {version: '6.0.2', date: '2026-12-22', title: 'Songs that got stuck loading', items: [
    'Fixed: a song could sit on “loading” forever without playing or showing an error (your report: three songs in a row). Finding a song now has a hard time limit. After 10 seconds Spot+ looks again from scratch, and if that also gets nowhere the song is skipped with a note, like any other song that can’t be found.',
    'The playback report now says what a slow song was waiting on, so a stuck song can be traced.',
  ]},
  {version: '6.0.1', date: '2026-12-19', title: 'Covers and artist photos on Your week', items: [
    'Fixed: Your week and Taste profile showed blank squares instead of covers and artist photos for songs whose plays didn’t save a cover, like imported Spotify history. Spot+ now finds them in your library first, then looks each one up once and remembers it.',
    'Top artists on Your week and Taste profile now show the artist’s photo instead of an album cover.',
  ]},
  {version: '6.0.0', date: '2026-12-19', title: 'Spot+ 6.0: Your week, Taste profile, Blend and Credits', items: [
    'Your week: a weekly snapshot of your listening, like Spotify’s new listening stats. Minutes and how they compare with last week, a chart of each day, your top songs and artists, highlights (on repeat, new artists, your biggest day, streaks), your listening time of day and a four-week trend. Play your top songs in one tap, or share the week as a story image. Home → Made for you → Your week.',
    'Taste profile: see how Spot+ reads your taste (your core artists, who’s rising, who’s fading, your eras and how much new music you play) and steer it. Snooze an artist for 30 days or hide them from recommendations, and exclude a single song from any song menu so one-off listens don’t shape your mixes. Daily Mixes, Smart Radio, Discover Weekly and the DJ all follow it. Your playlists and likes are never changed.',
    'Blend: one playlist from you and a friend, with a taste match score. Send an invite link; your friend opens it and the Blend appears on their phone, then they send theirs back. Songs you both love come first, then turns from each of you. Save it as a playlist. No accounts and no server: the link carries only your top artists and songs.',
    'Credits & story: open any song’s menu to see who wrote, produced, mixed and sang on it, which songs it samples and which songs sample it, its genres and release year, and the story behind it from Wikipedia. Tap a name to explore their music. Credits come from MusicBrainz, the open music encyclopedia.',
    'Fixed: the What’s new screen, or any menu you had open, could close by itself a moment later when Home finished loading your mixes. Now Playing no longer closes on its own when Home refreshes in the background either.',
    'Lyrics pronunciation: songs in Japanese, Korean, Chinese, Russian, Greek, Arabic, Hindi, Thai and more show each line in Latin letters too, so you can sing along. It works with translations, and you can turn it off with the Pronunciation button.',
  ]},
  {version: '5.8.7', date: '2026-12-13', title: 'Faster starts with AutoEq on', items: [
    "With AutoEq or another audio effect on, every song used to wait on an extra check with the server first, which could add up to 6 seconds. Spot+'s own servers no longer need that check, so songs start as fast as with effects off.",
  ]},
  {version: '5.8.6', date: '2026-12-13', title: 'Skipping while the DJ talks, and fewer slow servers', items: [
    'Fixed: skipping to a song right as the DJ starts talking could stop that song from loading. It now keeps loading and waits for the DJ.',
    'Spot+ now sticks with the most reliable server instead of a weaker one that happened to prepare the song first, so songs start faster.',
  ]},
  {version: '5.8.5', date: '2026-12-13', title: 'Your place is kept when you lock your phone', items: [
    'Fixed: a song could restart from 0:00 after you locked your iPhone. It now carries on from the same second.',
    'The playback report now lists which audio effects are on, since an effect makes the song switch players when the screen locks.',
  ]},
  {version: '5.8.4', date: '2026-12-13', title: 'Downloaded songs keep playing when you leave the app', items: [
    'Fixed: a downloaded song stopped when you left Spot+ or locked your iPhone. It now keeps playing in the background.',
    'If a downloaded song ever stops mid-song, Spot+ opens it again from the same spot instead of giving up.',
  ]},
  {version: '5.8.3', date: '2026-12-13', title: 'Loops fixed on Pocket and every player, plus a UI bug pass', items: [
    'Loops now sit exactly where the cover goes and fill it, on Pocket and every other player: round on Disc and Orbit, inside the screen on Carry and Cartridge, and inside the rings on Sonar (where they were hidden before). No more extra zoom or dark fade on music videos.',
    'With a loop playing, players keep their own background, and the panel under the controls is a rounded card with room around the text.',
    'The Video button on Now Playing is an icon on phones, so the title no longer gets cut to "NOW…".',
    'Fixed: Moments could get stuck on "Loading music…", the Settings search box was too narrow, Cartridge’s header label was unreadable, Join a Jam’s text touched its card edge, Paper’s Start DJ button was dark on dark, and Downloads showed "No matching items" when empty.',
  ]},
  {version: '5.8.2', date: '2026-12-13', title: 'Songs start faster when a server is slow', items: [
    'When a server sends nothing, Spot+ now moves to another one after 3 seconds instead of 5, or 6.5 instead of 12 on a first play. The backup is already warmed up, so it usually starts in about a second.',
    'A song whose audio is arriving slowly gets a little more time instead of being restarted somewhere else.',
  ]},
  {version: '5.8.1', date: '2026-12-13', title: 'Smoother playback, a polished DJ page and back arrows', items: [
    'Songs that start while the DJ is talking keep loading instead of starting over, so skipping during the DJ is much smoother on iPhone.',
    'Spot+ now stops using a server region that keeps failing on your phone, so songs start faster and stall less.',
    "The DJ's voice downloads only when no song is loading, so it never slows a song down.",
    'The DJ page is cleaner: a tidy host button, a proper Ask box, ideas that scroll to the edge and a simple three-step guide.',
    'Every page now has a back arrow at the top, except Home, Search and Library.',
    "Spot+ opens faster: the full update history now loads only when you open What's new.",
  ]},
  {version: '5.8.0', date: '2026-12-13', title: 'Your DJ now talks with an on-device voice', items: [
    "The DJ's voice is now made right on your phone: more human, no account, and nothing sent anywhere. It downloads once (about 44 MB) the first time you start the DJ; until then, the DJ uses the server voice.",
    "Every host has their own voice, and Milo and Ollie are still here. Mia and Jack now sound British, because the new voices don't have an Australian accent yet.",
  ]},
  {version: '5.7.5', date: '2026-12-13', title: 'Voice Lab: blind-test a new on-device DJ voice', items: [
    "New Voice Lab page (voice-lab.html): the same DJ line read by today's DJ voice and by Phonon, a new voice that runs on your phone with no account. You don't know which is which; pick the more human one and keep score.",
  ]},
  {version: '5.7.4', date: '2026-12-13', title: 'A steadier, clearer DJ voice', items: [
    'Every DJ line is brought to a steady, radio-like volume, so the DJ is as easy to hear as your music, with no clicks at the start or end.',
    "The DJ reads song names the way a person would: all-caps titles like PILLOWTALK aren't spelled out letter by letter anymore, and symbols like & are read as words.",
  ]},
  {version: '5.7.3', date: '2026-12-13', title: 'Smoother, more human DJ voices', items: [
    'DJ voices now come in full audio quality instead of compressed audio, so they sound smoother and less robotic.',
    'No more breathy voices: Poppy, Delia and Finn are replaced by Harper, Phoebe and Atlas, with clear, energetic voices. Sunny, Quinn and Jade have new, clearer voices too. Milo and Ollie stay as they are.',
    'The DJ talks with more energy, in shorter, more natural sentences.',
  ]},
  {version: '5.7.2', date: '2026-12-13', title: 'Hear your DJ clearly, and play works the first time', items: [
    'While the DJ is talking, no song plays over it. A song that was still loading waits until the DJ is done, then starts. Starting the DJ also stops the song from before, so the hello comes first.',
    'Fixed: after coming back to Spot+, pressing play sometimes stopped the song a moment later. Spot+ now starts it again right away from the same point.',
  ]},
  {version: '5.7.1', date: '2026-12-13', title: "Every layout's colors, right on Themes", items: [
    "The color cards on Themes now include every layout that comes in colors, not just Pocket, Stick and Wave. The layout you're using comes first; swipe the row to see the rest.",
  ]},
  {version: '5.7.0', date: '2026-12-13', title: 'Music videos, colors for every look, and better DJ voices', items: [
    'Watch music videos: when a song has an official video, a Video button appears on Now Playing. It plays the full video with its own sound, then picks the song back up when you close it (from the same point when the video is in sync).',
    'Twelve colors for every interface: Mint, Ocean, Cobalt, Iris, Violet, Berry, Coral, Amber, Lemon, Lime, Ice and Red. Pick them from the color dots under any layout in Settings › Look.',
    'Four new interfaces: Deck (a club DJ deck with your cover in the jog wheel), Pivot (huge lowercase type), Terminal (a green screen with scanlines) and Polaroid (an instant photo with a handwritten caption).',
    'More natural DJ voices, with real Southern, British, Irish and Australian accents. Two new DJs: Jack and Delia.',
    'While the DJ talks, its words show on Now Playing and the DJ button pulses.',
  ]},
  {version: '5.6.0', date: '2026-12-13', title: 'Your DJ speaks with a natural voice', items: [
    'Your DJ now talks with natural, human-sounding voices made on the Spot+ server. Nothing to download, no extra memory on your phone, and the DJ starts talking the moment you tap.',
    'Real accents: American, British (Ollie, Niamh) and Irish (Finn, new).',
    'Voice previews in Pick your DJ work again.',
    'Fixed: tapping the DJ button no longer interrupts your music on iPhone.',
    "If the DJ's voice is ever unavailable, its words show on screen and the music keeps going.",
  ]},
  {version: '5.5.4', date: '2026-12-13', title: 'Safer song changes with the screen off', items: [
    "With the screen off on iPhone, the next song is now queued the moment it fits in the iPhone's audio memory. Before, it was tried only every 30 seconds, so a long next song could miss its chance and the music could stop between songs.",
    "The playback report no longer repeats 'no room to queue' every 30 seconds. It says it once per song, and again only if a song still doesn't fit near the end.",
  ]},
  {version: '5.5.3', date: '2026-12-13', title: 'Your DJ talks again', items: [
    'Fixed: the DJ was silent on iPhone. Its voice now plays through its own audio channel that your tap on Start DJ or the DJ button unlocks, which iPhone allows alongside your music.',
    "On iPhone the DJ talks between songs: the music pauses for a few seconds while the DJ introduces the next set, then carries on. iPhone doesn't let web apps turn music down, so this keeps the DJ clear instead of talking over a loud song. On other devices the music just gets quieter.",
    'The DJ says hello first, then your music starts, like a radio show. Your next hello is made ahead of time, so the DJ starts talking the moment you tap.',
    "The DJ gets its voice ready while you're on the DJ page, so it can talk from the first song.",
    'Song names are read the way a person says them, without things like (feat. …) or - Remastered 2009.',
    'New listeners start with Sunny, the most natural-sounding voice. Pick any DJ in Pick your DJ.',
    'The playback report now shows what the DJ voice did, to make any problem easy to find.',
  ]},
  {version: '5.5.2', date: '2026-12-13', title: 'The DJ no longer crashes Safari', items: [
    "Fixed: starting the DJ on iPhone could crash Safari. The DJ's natural voice now uses a model about a quarter of the size (about 90 MB instead of 400 MB), downloaded once and saved after that. The old 400 MB download is removed from your phone to free the space.",
    '10 DJ voices, American and British, each with its own personality.',
    "Each set's intro is made while the songs before it play, so the DJ starts talking right when the set begins.",
    "Spanish-speaking DJs are paused until there's a natural Spanish voice that runs on iPhone. Requests in Spanish still work.",
  ]},
  {version: '5.5.1', date: '2026-12-13', title: 'A natural-sounding DJ, and a cleaner DJ page', items: [
    "Every DJ now speaks with a natural voice that runs on your phone, never the robotic built-in voices. The voices download once the first time you start the DJ (about 400 MB, best on Wi-Fi) and are saved after that. Until they're ready, the DJ shows its words on screen.",
    '12 hosts, each with their own natural voice and personality, including two Spanish speakers.',
    'The DJ buttons now use the same green dots as the request bar on Home.',
    'A cleaner, more compact DJ page: Start DJ and Switch it up stay on screen above the mini player.',
    'On Home, the DJ starts from a DJ button in the request bar instead of a separate button on its own line.',
  ]},
  {version: '5.5.0', date: '2026-12-13', title: 'A DJ that plays sets, talks, and takes requests', items: [
    "Your DJ now plays short themed sets: songs you have on repeat, throwbacks from your listening history (with the year), new artists picked for you, deep cuts, favorites you haven't played in a while, and new releases from artists you love. New sets keep coming, so the music never runs out.",
    "Your DJ talks: a hello, an intro for each set, and facts from your history like how many times you've played a song since when. It uses your phone's built-in voices, so it's free and needs no download.",
    'Pick your DJ: 11 hosts with American, Southern, British, Irish, Australian, Indian, Mexican and Spanish accents, each with their own personality and a preview.',
    'Choose how much the DJ talks: intros and facts, or just a quick hello and when you switch it up.',
    "A DJ button on Now Playing: tap to switch it up, press and hold (you'll hear a beep) to ask for anything by voice or text. Now Playing also shows why the DJ picked each song.",
    'Ideas for you: request suggestions built from what you actually play and the time of day.',
    "The DJ understands requests in Spanish, like 'clásicos de reggaetón de los 2000'.",
    'A DJ button on Home starts your DJ in one tap.',
  ]},
  {version: '5.4.3', date: '2026-12-16', title: 'Faster starts when a server is busy', items: [
    'One busy server no longer pauses backups for hours or shows a daily playback limit. Skipping cancels the old song’s outstanding audio requests.',
    'Saved openings can start without waiting for another song lookup. A failed download now tries a different route.',
  ]},
  {version: '5.4.2', date: '2026-12-16', title: 'Smoother cover swipes', items: [
    'Covers glide side by side and slow down as they settle. Swipe right to go straight to the previous song, even after three seconds.',
  ]},
  {version: '5.4.1', date: '2026-12-16', title: 'Pocket, Stick and Wave colors', items: [
    'Choose Pocket, Stick or Wave colors right from Themes. Wave now has 16 choices, including eight AMOLED glass colors. Browse all layouts by group or search by name, with no page numbers.',
  ]},
  {version: '5.4.0', date: '2026-12-16', title: 'A simpler way to customize Spot+', items: [
    'Search layouts and finishes, pick colors, and save your whole look in Themes.',
    'Explore ten new layouts in the Studio collection, from the circular Orbit player to the split controls in Relay.',
  ]},
  {version: '5.3.3', date: '2026-12-16', title: 'The swipe lands on the next song', items: [
    'The cover you drag is the real one, and the next cover rides in beside it. When you let go, that picture stays. It no longer slides the old cover back and then jumps.',
  ]},
  {version: '5.3.2', date: '2026-12-16', title: 'The next cover moves with the swipe', items: [
    'Swiping the cover shows the next song’s artwork as your finger moves, and the title changes with it. Letting go finishes that motion. A short drag returns the cover you were on.',
  ]},
  {version: '5.3.1', date: '2026-12-16', title: 'Swipe to skip, and a shorter style list', items: [
    'Swiping the cover follows the finger and commits the skip when you let go. The next cover slides in. A short drag springs back. Hold for 2× and double-tap seek stay.',
    'A saved opening can start playing before the rest of the file is appended. A codec error reported as the screen locks no longer reloads the song.',
    'Themes groups layouts into Spot+, Classic, Retro, and Modern. The group you are using stays open. Pocket colors, including Liquid Glass, stay finishes on the Pocket card. Settings lists layouts, not every finish.',
    'Germany is left out of playback once this phone has seen it lose. Europe rests when its own recent answers are poor.',
  ]},
  {version: '5.3.0', date: '2026-12-15', title: 'Pocket Liquid Glass', items: [
    'Choose from eight AMOLED finishes in Themes under Pocket, including Neon Green and Black. Each keeps a true black background with a glass wheel and matching controls.',
    'Skips can start on the first playable chunk. A buffer error during a song no longer switches off fast starts for the rest of the session.',
  ]},
  {version: '5.2.2', date: '2026-12-14', title: 'Wave, Stick, and new player colors', items: [
    'Wave now displays the song title and artist cleanly stacked without black background boxes.',
    'Stick players now use a centered round control wheel with balanced icon placement and centered song titles across every finish.',
    'Added 8 new Pocket colors (Noir, Cobalt, Teal, Lime, Yellow, Orange, Coral, Rose Gold) and 10 new Stick colors (Black, Indigo, Teal, Lime, Gold, Orange, Copper, Coral, Red, Purple) with live metallic swatch previews in Themes.',
  ]},
  {version: '5.2.1', date: '2026-12-14', title: 'Instant play and skip fixes', items: [
    'All saved song openings on your phone now start immediately on tap or skip, not just the 40 kept in RAM. Opening a list or touching a song pulls its saved opening ready before the tap lands, and long gapless sessions keep warming the next songs in your queue.',
    'Pure Audio now truly bypasses saved equalizer and sound effects so it never turns off instant start or gapless playback.',
    'Cached songs now check live relay health and warm a backup region on tap instead of waiting on a cold or slow region, and temporary stream hiccups no longer lock out instant start for the session or the day.',
    'The next song starts downloading into memory sooner while the current one plays, so skipping early starts from memory instead of waiting on the network.',
  ]},
  {version: '5.2.0', date: '2026-12-14', title: 'Lyrics follow the song', items: [
    'Lyrics use the song’s playback position. Seeking, pausing, or changing speed moves the line with the audio, and coming back to Spot+ catches up immediately.',
    'A missing playback time leaves the current line where it is instead of jumping to the start.',
  ]},
  {version: '5.1.0', date: '2026-12-14', title: 'Listening tools', items: [
    'Journey builds a session from songs already on this device, ordered by how often you have played them. It does not invent a mood or a tempo.',
    'Listening profiles switch quality, motion, or a saved equalizer when you tap one. They do not switch by themselves.',
    'Home can hide and reorder its sections. A playlist check lists repeated titles without removing them.',
    'Time capsule shows a year from listening history on this device. Spot+ Doctor lists what this browser reports, and the copied report leaves out your name and account.',
    'The equalizer has a 5-band view, low pass and high pass, and an A/B comparison. Speed presets sit on the existing speed control. The center vocal cut is labeled as a stereo cut, not separated stems.',
  ]},
  {version: '5.0.1', date: '2026-12-14', title: 'A cleaner launch screen', items: [
    'The Spot+ symbol now sits directly on your theme with no black square. Its color adjusts to stay readable.',
  ]},
  {version: '5.0.0', date: '2026-12-14', title: 'Sonic Engine', items: [
    'Pure Audio bypasses the equalizer, headphone correction, and sound effects. The settings stay saved for when you turn it off.',
    'Streaming quality adds Automatic, Highest available, and Standard. These are lossy streams. Automatic and Highest available use the same file as High.',
    'Playback details shows the path from the source to the browser, and says Unknown when the phone does not report something.',
    'A loud equalizer turns the preamp down so the boost is less likely to distort. You can save and open that sound setup as a file.',
  ]},
  {version: '4.16.4', date: '2026-12-14', title: 'The status bar matches the page', items: [
    'The top bar uses the color at the top of the page, on every interface. Pocket’s status bar is the shell color.',
    'That color is saved, so the next time the app opens the top is already right.',
  ]},
  {version: '4.16.3', date: '2026-12-14', title: 'The screen blends past the bars', items: [
    'The status bar and the home indicator use the same color as the page on every interface, including Pocket.',
    'The tab bar no longer fades to black.',
  ]},
  {version: '4.16.2', date: '2026-12-14', title: 'Covers sit in from the edge', items: [
    'Song lists keep the album art in from the side of the screen, on every interface.',
    'A loop on Now Playing sits under the header with space on both sides, instead of running to the edge of the phone.',
  ]},
  {version: '4.16.1', date: '2026-12-14', title: 'Covers stay in their frames', items: [
    'Album art on the new players stays inside its frame. It no longer spills over the header or the line being sung.',
    'Stick’s buttons sit on a darker pad so they stay visible on silver and pink.',
    'Carry keeps the shell color behind the song title, so the silver player stays readable.',
  ]},
  {version: '4.16.0', date: '2026-12-14', title: 'A collection of players', items: [
    'Sixteen new interfaces in Themes, with material finishes. Switching does not restart the song.',
    'Album flow shows the albums from listening already on this device, a few covers at a time.',
    'An automatic look can switch to Paper at night, Desk on a wide screen, or Stick on a phone. Off leaves your choice alone.',
    'A quieter full-screen player, and a larger driving layout. The driving layout is not CarPlay or Android Auto.',
    'Retro bars, a ring, pixel bars and level meters use the same live audio analysis. If the browser cannot read the audio, they stay quiet.',
    'Export and import a theme file. The file is data only and cannot contain a script.',
  ]},
  {version: '4.15.0', date: '2026-12-14', title: 'Finish across the app', items: [
    'Search suggestions no longer repeat the same recent searches underneath the list.',
    'Notes and other sheets stay readable. The tab bar does not show through them.',
    'Search in Your Library is a field you can see, and filter rows fade instead of cutting off a word.',
    'The profile button is easier to tap. On a colored Pocket player, the selected filter uses that color. Gold keeps dark text.',
  ]},
  {version: '4.14.3', date: '2026-12-14', title: 'Notes in the Pocket color', items: [
    'What’s new, search and cards on a colored Pocket player are a tint of that color, including over a wallpaper.',
  ]},
  {version: '4.14.2', date: '2026-12-14', title: 'Pocket colors, one piece', items: [
    'On the colored Pocket players, the header, search, cards, mini player and tab bar are the same color as the player. The dark bars on the bright shell are gone.',
  ]},
  {version: '4.14.1', date: '2026-12-14', title: 'Songs credited to a label', items: [
    'A song listed under a label now also searches the other people on that recording. Church by Promoting Sounds plays, instead of stopping with no audio server.',
    'Seeking a song that could not be found no longer plays the previous song.',
  ]},
  {version: '4.14.0', date: '2026-12-13', title: 'Pocket in more colors', items: [
    'Pocket now comes in blue, green, pink, red, purple and gold. Same little screen and round wheel.',
    'Shuffle and repeat on the wheel are round icons on the ring, sized to the wheel.',
  ]},
  {version: '4.13.0', date: '2026-12-13', title: 'Bring your whole Spotify history', items: [
    "Rewind now shows a Wrapped for every year you've listened: minutes, plays, top artist and top song.",
    "A clear guide on Rewind to bring every song you've ever played on Spotify into Spot+ (Extended streaming history).",
    'Your imported Spotify history and your Spot+ plays are now backed up to your Spot+ account, so a new phone gets all of it.',
  ]},
  {version: '4.12.0', date: '2026-12-13', title: 'More room for playback controls', items: [
    'Now Playing fits all five tabs on smaller phones. The cover adjusts to leave room for lyrics and controls.',
    'Larger tap targets, clearer labels and more visible selections across all 18 styles.',
  ]},
  {version: '4.11.0', date: '2026-12-13', title: 'Download liked songs', items: [
    'New in Settings → Playback: Download liked songs. Your liked songs download by themselves, newest first, so they play offline and start instantly. Pick how much space they can use (500 MB to 5 GB, about 200 songs per GB).',
    'A new like starts downloading within a minute. Unliking a song removes only its automatic download; songs you downloaded yourself stay.',
    "It pauses on data saver, on mobile data where your phone reports it, and when your phone is low on space. iPhone doesn't tell apps whether you're on Wi-Fi, so on iPhone it runs whenever Spot+ is open.",
  ]},
  {version: '4.10.0', date: '2026-12-13', title: 'Instant skips, screen off too', items: [
    'Skipping from the lock screen now starts instantly much more often: Spot+ keeps saving the openings of your next songs while the screen is off, which is exactly when you skip from the lock screen. Before, it waited until you opened the app.',
    'The next 10 songs in your queue get their openings saved (was 6), and adding songs to the queue saves theirs right away.',
  ]},
  {version: '4.9.0', date: '2026-12-13', title: 'More songs found', items: [
    'Niche songs play more often: when the usual searches find nothing, Spot+ now also looks for lyric videos, uploads titled the other way round (song then artist), and the song under its album name.',
    "Fixed: going Back to a song that can't play no longer bounces you between it and the next song. Spot+ stays on it and tells you it isn't available right now.",
  ]},
  {version: '4.8.0', date: '2026-12-13', title: 'Starts every time', items: [
    "Fixed: Spot+ could open to a blank Home with no icons on iPhone and stay that way. iPhone sometimes never finishes opening the app's saved-data storage; Spot+ waited for it forever. It now waits at most a couple of seconds and opens anyway, then loads your account copy when it's ready.",
    "Saved data in an old or damaged format can no longer stop Spot+ from starting: it's ignored and the default is used instead.",
  ]},
  {version: '4.7.3', date: '2026-12-13', title: 'Never stuck on a blank screen', items: [
    'If Spot+ can’t start, it now says so on screen with what went wrong and a Reset and reload button, instead of a blank Home. Reset downloads a fresh copy of the app and keeps your library, playlists, settings and downloads.',
    'When an update arrives, open copies of Spot+ reload into it right away.',
  ]},
  {version: '4.7.2', date: '2026-12-13', title: 'Fixes itself if an update breaks', items: [
    'Fixed: if a file of an update arrived cut off (a weak connection while the update downloaded), Spot+ could open to a blank Home with no icons and stay that way. Spot+ now checks every file is whole before keeping it for offline use.',
    'If Spot+ still can’t start, it now clears its offline copy and reloads once by itself. Your library, playlists, settings and downloads are never touched.',
  ]},
  {version: '4.7.1', date: '2026-12-13', title: 'Media fits the screen', items: [
    'Fixed: in the Media look, the tabs under the controls were cut off at the bottom of shorter iPhones. The control bar is slimmer and the cover never takes more than about 40% of the screen height.',
  ]},
  {version: '4.7.0', date: '2026-12-13', title: 'Two 2000s classics', items: [
    'Jukebox: the 2000s desktop music library. Brushed-metal bars, the song on a rounded grey status display, glossy round buttons, a reflection under the cover, and blue-and-white striped lists with a blue bar on the song that’s playing.',
    'Media: the 2000s Windows desktop player. Glossy black and deep blue, a blue glow behind the cover, and a curved control bar with a glowing round play button.',
    'Both in Settings → Appearance → Interface Style, with dark and light versions.',
  ]},
  {version: '4.6.0', date: '2026-12-13', title: 'Three more looks', items: [
    'Pulse: violet-black and rounded, with a purple accent and a little dancing equalizer on the song that’s playing, like the French streaming app.',
    'Atlas: deep navy with a bright cyan accent and the song’s color pooled under the cover, like the big online store’s music app.',
    'Radio: a calm blue gradient, soft rounded controls and a blue mini player, made for letting a station play, like the classic internet radio app.',
    'All in Settings → Appearance → Interface Style, with dark and light versions.',
  ]},
  {version: '4.5.0', date: '2026-12-13', title: 'Looks like your other music apps', items: [
    'Glass: the cover’s colors blurred behind Now Playing, a big rounded cover that shrinks a little when paused, plain white controls and fading lyrics, like the big iPhone music app.',
    'Stream: near-black, pill-shaped chips, a white round play button and the song’s color fading in from the top, like the video site’s music app.',
    'Hi-Fi: pure black, square covers, thin lines, small spaced capitals and one cool cyan accent, like the audiophile streaming apps.',
    'Wave: scrub the song on a waveform instead of a bar, with a warm orange accent and the title on black labels, like the creator-first sites.',
    'All in Settings → Appearance → Interface Style, with dark and light versions.',
  ]},
  {version: '4.4.0', date: '2026-12-13', title: 'Comments on every song', items: [
    'New Comments tab in Now Playing: talk about any song with everyone else on Spot+. Sort by top or newest, reply, like with the heart or a double tap, and see the reply count like on Instagram.',
    'Add a photo or a GIF to a comment. Photos get filters before you post (Pop, Warm, Cool, Mono, Fade, Vintage, Night). GIFs post as they are, up to 8 MB.',
    'Pin a comment to a moment in the song: tap the time next to the box. Tapping that time on someone’s comment jumps the song there.',
    'Quick emoji row for one-tap reactions.',
    'Safety: photos are redrawn on your phone before upload, so location and camera details are removed. Strong words are masked, comments with slurs are hidden unless you choose to see them, and you can report or block anyone. A reported comment is hidden for you at once and for everyone after 3 reports; a reported photo is blurred until you tap it. Posting is limited to one comment every 8 seconds, and only photos stored on Spot+’s media hosts can load, so a comment can’t track you with an outside link.',
    'Comments are Spot+ only: people on the official Spotify app don’t see them.',
  ]},
  {version: '4.3.0', date: '2026-12-13', title: 'Four new looks', items: [
    'Amp: a late-’90s desktop player. Brushed steel, the song and time glowing on a green screen, bevelled buttons, and a blue bar on the song that’s playing.',
    'Pocket: a 2000s pocket player. The song sits on a bright little screen with a blue title strip, and the controls are on a round wheel: back and next on the sides, play in the middle.',
    'Tape: a ’70s cassette deck. The cover sits in a cassette with two reels, the song is written on the tape label in marker, the buttons are chunky deck keys, and a sunset stripe runs above the tabs.',
    'Aero: Y2K glossy glass. Sky gradients, shiny glass panels, aqua bubble buttons and a soft reflection under the cover.',
    'Find them in Settings → Appearance → Interface Style. Each has a dark and a light version, and switching never stops the music.',
  ]},
  {version: '4.2.0', date: '2026-12-13', title: 'Stays playing, new Vinyl and Neon', items: [
    'Fixed: on iPhone, a long listening session kept a full copy of every song already played in memory. After a while iOS closed Spot+ in the background, the music stopped and the lock screen went to Apple Music. Songs you’ve heard now give their memory back, and only 40 saved song openings are kept in memory at a time.',
    'The playback report now says when iOS paused Spot+ (a call, Siri or another app taking the audio) and when iOS closed it while it was playing.',
    'Swipe a song to the right to add it to your queue.',
    'Vinyl, redesigned: the cover sits in a paper sleeve with the record sliding out behind it and spinning while it plays, liner-notes lyrics, round hi-fi buttons, and a mini player that is a little spinning record.',
    'Neon, redesigned: deep black with one soft glow taken from the cover, a rounded cover floating in its own light, a glowing play button and glass panels. The hard offset shadows and striped boxes are gone.',
  ]},
  {version: '4.1.1', date: '2026-12-13', title: 'Instant skips from the lock screen', items: [
    'The next songs in your queue now save their opening too, so skipping from the lock screen or headphones starts at once instead of after about a second.',
    'Fixed: on iPhone, a long song could fill the audio memory a second after starting. Spot+ gave up on the stream and the song stalled with the screen off. It now waits for the music to catch up, frees what you’ve heard, and keeps going.',
  ]},
  {version: '4.1.0', date: '2026-12-13', title: 'Three new ways to see your music', items: [
    'Choose Vinyl, Neon, or Minimal in Settings → Appearance. Open Themes to preview all five layouts while your music keeps playing.',
    'Vinyl spins your cover on a record. Neon lights up with colors from the artwork. Minimal gives your music more space with larger controls and flat surfaces.',
  ]},
  {version: '4.0.0', date: '2026-12-13', title: 'Instant start', items: [
    'On iPhone, songs now start the moment you tap them. Spot+ keeps the first few seconds of your songs on your phone and plays them right away while the rest of the song streams in behind them.',
    'The openings of your newest liked songs, and of the first songs on any playlist or album you open, are saved in the background, a few at a time. This is skipped with data saver on, on slow connections, or with preload next turned off.',
    'Songs you play or that load ahead save their opening too. Up to about 500 openings are kept (under 100 MB); the ones you haven’t played for the longest go first.',
    'The playback report shows how many songs started in under half a second and how many started from a saved opening.',
  ]},
  {version: '3.9.3', date: '2026-12-12', title: 'One look for Now Playing', items: [
    'The song title, artist and lyric line on Now Playing now use the same type style as the buttons at the bottom (bold instead of extra-heavy, normal spacing), so the whole screen looks like one design.',
  ]},
  {version: '3.9.2', date: '2026-12-12', title: 'Spot+ Relay', items: [
    'The YouTube relay is now called Spot+ Relay everywhere: in Now Playing, playback details, Settings and messages.',
  ]},
  {version: '3.9.1', date: '2026-12-12', title: 'Fewer slow starts on iPhone', items: [
    'Fixed: right after switching songs, an iPhone sometimes hadn’t freed the last song’s audio memory yet, and the new song fell back to the slow start (2–4 seconds), along with the songs after it for a minute. Spot+ now waits a moment for the memory and tries again, and if it still has to fall back, fast starts return after 20 seconds instead of a minute.',
  ]},
  {version: '3.9.0', date: '2026-12-12', title: 'A player like Spotify’s', items: [
    'Swipe the cover left for the next song and right for the previous one. The cover flies off and the next one slides in. On iPhone the swipe never worked before; now it works anywhere on the cover, even while a video loop plays.',
    'A big cover that fills the width of the screen, with a shorter lyric line under it, like Spotify.',
    'Video loops: the bottom of the screen is shaded so the song title and controls stay easy to read.',
    'Songs without a video loop show their cover over a soft, slowly moving background, instead of the background alone behind the text.',
    'Fixed: when the iPhone had no room to line up the next song, Spot+ tried again every half second. It now frees the part of the song you’ve already heard and, if there’s still no room, waits 30 seconds before trying again.',
  ]},
  {version: '3.8.3', date: '2026-12-12', title: 'Faster starts when skipping', items: [
    'Faster: when a second server had the song ready first, Spot+ restarted the song’s download from scratch, which cost 1.5–2.5 seconds. It now adds that server to the download already in progress, and whichever answers first plays.',
    'Fixed: skipping quickly could skip one song too many. A late error from the song you just left landed on the new one.',
    'Fixed: skipping through many songs quickly filled the iPhone’s audio memory. Each song you leave now gives its memory back right away.',
  ]},
  {version: '3.8.2', date: '2026-12-12', title: 'Right song lengths, no more stuck songs', items: [
    'Fixed: on iPhone, songs downloaded ahead of time or saved offline showed about double their length (a 4:25 song as 8:50) and played silence after the music until that wrong time ran out, so the next song seemed never to come. Songs now show their real length and move on as soon as they end.',
    'Fixed: when the iPhone’s audio memory filled up, Spot+ switched off instant play for the day. It now clears songs you already heard to make room. If there’s still no room, the next song simply starts the normal way, and instant play stays on. Phones that had it switched off get it back.',
  ]},
  {version: '3.8.1', date: '2026-12-12', title: 'Instant play stays on', items: [
    'Fixed: when one of our servers failed to send a song (YouTube blocks some of them now and then), Spot+ switched off fast streaming for the rest of the session, and after two failures switched off instant play on the phone for a whole day. That mostly hit iPhones. Now a failed download just retries that song, and fast play stays on. Phones that had it switched off get it back with this update.',
  ]},
  {version: '3.8.0', date: '2026-12-12', title: 'Lyrics, more like Spotify', items: [
    'Search: lyrics no longer flood the top. When you type a song’s name or artist, you just get the song. When you type a line from a song, its lyric shows right under the Top result, and other songs with that line appear further down: at most three, no repeats of songs already listed, one short line each.',
    'Player: the Lyrics preview card scrolls smoothly as the song plays, with the line being sung in bright white, the sung lines softer and the next ones dimmer.',
    'Full lyrics: the song’s color behind big, bold lines, like Spotify.',
  ]},
  {version: '3.7.0', date: '2026-12-11', title: 'The official recording, found by its code', items: [
    'Every released recording has an official code (its ISRC). Spot+ now looks it up and finds the exact album recording that labels and artists upload to YouTube, whatever its title says. Movements’ “Nineteen” and “Colorblind” and Belmont’s “Bowser’s Castle” now play the real studio recordings, not live or fan uploads.',
    'When a recording has no official upload, Spot+ falls back to its careful title matching. Songs you played before and your downloads are matched again.',
  ]},
  {version: '3.6.1', date: '2026-12-11', title: 'Right recordings, downloads included', items: [
    'Smaller artists: an upload by someone other than the artist or their label that adds unexplained words in brackets (like “Bowser’s Castle (Des Moines)”, a concert video) no longer counts as the song.',
    'Your downloads get fixed too: Spot+ checks each downloaded song against the new rules in the background (not on mobile data) and downloads the right recording only where it was wrong.',
    '“Wrong song? Pick another version” now works on downloaded songs: the version you pick replaces the saved one.',
  ]},
  {version: '3.6.0', date: '2026-12-11', title: 'Faster starts on iPhone', items: [
    'iPhone: if the Spot+ server you’re on hasn’t sent any music within about 1.6 seconds, Spot+ now asks the next-best server at the same time and plays whichever answers first. Before, a stuck server could make a song wait up to 12 seconds before Spot+ tried another.',
  ]},
  {version: '3.5.0', date: '2026-12-11', title: 'Friends on Moments', items: [
    'Follow people on Moments: tap ⋯ on a Moment and choose Follow. The new Following tab shows only Moments from people you follow, and who you follow syncs with your Spot+ account.',
    'See what friends are playing: under Following, “Listening now” shows the song each person you follow is playing; tap it to play it too.',
    'Share what you’re playing: off unless you turn it on (Moments → Following). When on, anyone on Moments can see the song you’re playing right now under your Moments name; it disappears when the song ends.',
  ]},
  {version: '3.4.0', date: '2026-12-11', title: 'Favorites on your phone, smarter radio, your devices', items: [
    'Your favorites stay on this device: your 30 most-played songs download by themselves in the background (not on mobile data), so they start instantly and play offline. Turn it off in Settings → Playback.',
    'Smart Radio, which keeps the music going after your queue ends, now mixes in artists that the songs you just played have in common. A song you skip in its first 30 seconds twice stops coming back, while the rest of that artist’s songs still can.',
    'Your account page lists every signed-in device, so you can sign out a lost phone, and shows what’s synced (after the next server update).',
  ]},
  {version: '3.3.0', date: '2026-12-11', title: 'The right recording for smaller artists, and songs ready in advance', items: [
    'Smaller artists get their real studio recording. Spot+ now spots fan concert videos even when they don’t say “live” (a show date, a “City, ST” place, a full set or tour), ranks subtitled or translated re-uploads below the real thing, and trusts a record label’s channel (like Pure Noise Records) as an official source. Songs you played before are matched again with these rules.',
    'Songs ready in advance: while one song plays, Spot+ now keeps the next two ready (three on Wi-Fi). If YouTube turns one away, Spot+ quietly tries again long before you get there, so you don’t hear a skip.',
  ]},
  {version: '3.2.0', date: '2026-12-11', title: 'Discover Weekly that knows you', items: [
    'Discover Weekly now learns from everything: your Spotify likes and top artists, what you play and for how long, your likes and On Repeat, and the artists you skip. Before, songs from your Spotify import were invisible to it.',
    'It picks artists that several of your favorites have in common, then each one’s best songs you haven’t heard. You see why each song is there, and no artist plays twice in a row.',
    'Release Radar checks your top 25 artists instead of 8. When the last month was quiet, it shows the last three months.',
    'Daily Mixes now include your Spotify likes too.',
  ]},
  {version: '3.1.0', date: '2026-12-11', title: 'Playback that keeps going, and proof of it', items: [
    'Fewer skipped songs: when YouTube turns a song away, the Spot+ server now asks again a moment later before giving up (after the next server update).',
    'Monochrome now asks for a sign-in to play audio, so Spot+ checks that its audio opens before using it and leaves it out otherwise. Songs no longer stall on it before playing.',
    'New: Playback check (Settings → About). Tap Start, play some music, lock your phone and listen. Spot+ scores every song start, the gap between songs, stalls and refills, so you can see playback hold up with the screen off.',
  ]},
  {version: '3.0.7', date: '2026-12-11', title: 'Clearer playback reports', items: [
    'The playback report (Settings → Copy playback report) now says exactly why a song couldn’t load, plus how full this device’s storage is and how your account synced. Send it if songs keep skipping.',
  ]},
  {version: '3.0.6', date: '2026-12-11', title: 'Repairs audio settings copied by account sync', items: [
    'Fixed: before 3.0.3, signing in to your account copied another device’s audio source, quality and server setup onto this one, which could stop songs from playing (an iPhone’s settings on an Android phone). Once, on every signed-in device, Spot+ now puts those back to Automatic and tells you. Your themes and everything else stay as they are.',
  ]},
  {version: '3.0.5', date: '2026-12-11', title: 'Easier-to-read lyrics', items: [
    'The lyrics card under the cover now shows upcoming lines in soft white instead of dark gray, with the line being sung in bright white. Before, every line looked black when nothing was playing.',
  ]},
  {version: '3.0.4', date: '2026-12-11', title: 'No more songs skipped one after another', items: [
    'Fixed: when YouTube refused a few songs in a row, Spot+ paused its main audio source for up to 15 minutes, and with the backup sources down too, every song was skipped instantly (“Couldn’t find the full version”). Now Spot+ always gives the main source one more try before skipping, and the pause is shorter.',
  ]},
  {version: '3.0.3', date: '2026-12-11', title: 'Each device keeps its own audio setup', items: [
    'Fixed: signing in on a second device copied the first device’s audio source and server setup, which could leave songs unavailable there (for example an iPhone setting on an Android phone). Audio source, quality, custom servers, Spotify Playback setup, gapless and preloading now stay on each device. Themes, colors and everything else still follow your account.',
    'A background photo you uploaded stays on the device it’s on (the photo itself isn’t in your account); backgrounds from the gallery still sync.',
  ]},
  {version: '3.0.2', date: '2026-12-11', title: 'Spotify playlists reach your other devices', items: [
    'Fixed: if you signed in on 3.0.0, your Spotify import (Spotify liked songs and “Spotify copy” playlists) was never sent to your account, so your other devices didn’t get it. It’s sent on the next sync now.',
    'The account page now says when a sync didn’t finish, and why.',
  ]},
  {version: '3.0.1', date: '2026-12-11', title: 'Your Spotify library and downloads sync too', items: [
    'Your Spot+ account now also keeps what you brought over from Spotify: its liked songs, playlists and stats, songs you added to Spotify playlists in Spot+, and your custom playlist covers. Sign in on another device and it’s all there.',
    'Big libraries are fine: it’s compressed before upload (up to 20,000 songs), and each sync only downloads what changed on your other devices.',
    'Downloads follow you too: your account remembers what each device has downloaded. Sign in on another phone or computer and Spot+ offers to download the same songs and lists there. It asks first, since it can be a lot of data. Removing a download on one device never deletes it anywhere else.',
  ]},
  {version: '3.0.0', date: '2026-12-11', title: 'Spot+ 3.0: accounts, live Moments and GIF backgrounds', items: [
    'New: Spot+ accounts (Settings → Spot+ account). Pick a username and sign in with a code from any authenticator app: Google Authenticator, Authy, 1Password or Apple Passwords. No email, no password, no phone number.',
    'Everything follows your account: library and playlists, settings, themes and text colors, listening history, and your Moments name. Sign in on another phone or computer and it’s all there. If both devices added songs, nothing is lost.',
    'Lost your phone? You get 10 one-time backup codes when you sign up. Make new ones any time on your account page.',
    'Moments are live: new posts show up while you watch, and removed posts disappear. Your Moments identity is the same on every device you sign in on.',
    'New: GIF backgrounds. Upload a GIF and it stays animated. Paste a Giphy or Tenor link, or tap GIFs in background search.',
  ]},
  {version: '2.2.53', date: '2026-12-11', title: 'No more frozen songs on the lock screen', items: [
    'iPhone: when memory gets tight, iOS can quietly throw away music Spot+ already loaded, so a song froze partway (for example at 2:49 on the lock screen). Spot+ now keeps each song and puts the missing part back before playback reaches it.',
  ]},
  {version: '2.2.52', date: '2026-12-11', title: 'Instant playback on iPhone', items: [
    'iPhone: the first song you tap now starts as soon as its first piece arrives. Spot+ downloads the song itself in one go instead of letting Safari check the server first and wait for a large reserve.',
    'iPhone: the first song now joins the gapless stream too, so the change from your first song to the second has no pause, even with the screen locked.',
    'If a phone can’t stream this way, Spot+ switches back to the normal start for that session, so nothing gets slower. Android and computers are unchanged.',
    'New: Reset text to default (Themes → Color & Surface) puts text color and text shadow back to the theme’s own in one tap.',
  ]},
  {version: '2.2.51', date: '2026-12-11', title: 'Updates install completely', items: [
    'Fixed: part of the new gapless player was missing from Spot+’s offline copy. Opening Spot+ without a connection, or right after an update, could mix old and new parts, so new settings (like text color) didn’t take effect. Every part of the app is now saved together with each update.',
    'A new automatic check makes sure no part of the app can be left out of an update again.',
  ]},
  {version: '2.2.50', date: '2026-12-11', title: 'Color picker fix for Android and iPhone', items: [
    'Tapping the rainbow dot now opens your phone’s color picker directly. Before, the dot sat on top of the picker, so some phones needed a second tap.',
    'Checked on Android: text color, subtitles, accent color, custom colors, light themes and reopening the app all apply right away.',
  ]},
  {version: '2.2.49', date: '2026-12-11', title: 'Many more colors', items: [
    'Text color now has 25 colors: whites and silvers, blues, greens, golds and oranges, pinks and purples, plus any color you pick.',
    'New: Accent color swatches. One tap sets the color of buttons, highlights and progress bars, with 19 choices from Spotify green to white. Works with every theme, on iPhone and Android.',
    'Colors are shown as a compact grid of dots, with the chosen color’s name above, so Themes stays short on a phone.',
  ]},
  {version: '2.2.48', date: '2026-12-11', title: 'Pick your text color', items: [
    'New in Themes → Color & Surface: Text color. Choose White, Light blue, Sky, Mint, Pink, Lavender, Gold, Peach or any color you like. Titles and labels use it, and subtitles use a softer shade of the same color.',
    'Spot+ keeps your color readable on every theme: on light themes it uses a deeper shade of the same color, so text never disappears.',
    'Text over backgrounds: a soft shadow behind text keeps labels readable on wallpapers and moving scenes, and grey subtitles are brightened while a background shows. Choose Automatic (only with a background), Always soft, Strong or Off.',
    'Saved and shared theme files now include your text color and text shadow choice.',
  ]},
  {version: '2.2.47', date: '2026-12-11', title: 'Gapless playback: no more pauses between songs', items: [
    'Songs now flow straight into each other with no pause, the way Spotify does it. Spot+ plays one continuous stream and adds each next song behind the current one as soon as it has downloaded, so the music never stops between tracks.',
    'This also works with the screen off: your iPhone no longer has to start a new song in the background, which is where songs used to stall or start over.',
    'Skipping to a song that is already downloaded is now instant.',
    'If anything goes wrong, Spot+ switches back to the previous way of playing by itself. You can also turn it off in Settings → Playback → Gapless playback.',
    'Sound studio: tips for louder, clearer AirPods and Beats that work in every app with the screen off (iPhone’s Headphone Accommodations).',
  ]},
  {version: '2.2.46', date: '2026-12-08', title: 'Relay recovery and complete-song preloading', items: [
    'The first relay that answers stays selected. Slower checks can no longer switch playback to another server, and failed links are no longer remembered as ready.',
    'If the next song fails to download, Spot+ tries another relay while the current song plays. Incomplete downloads are rejected instead of saved for playback.',
    'Repeated playback failures keep your position in the song. Relay streams that end well before the expected duration now trigger recovery instead of skipping the rest of the song.',
    'Hourly relay checks now read complete songs, so a server that answers but cuts off the audio fails the check.',
  ]},
  {version: '2.2.45', date: '2026-12-08', title: 'Steadier playback with the screen off', items: [
    'When the next song isn’t ready while your screen is off, Spot+ now tries again 12, 30 and 60 seconds later while the current song plays, instead of waiting until the song is reached. YouTube’s refusals come in short bursts, so a second try usually works, and the next song then starts from memory.',
    'Spot+ servers in US East, Australia and Brazil are now online and measured every hour. The app will start using any of them that prove reliable.',
  ]},
  {version: '2.2.44', date: '2026-12-08', title: 'Install count shows right away', items: [
    'The install count and people listening now in Settings load as soon as you open the page. Before, they only appeared after about 2 minutes, so the count looked missing. Nothing was lost: Spot+ is at 1,124 installs.',
  ]},
  {version: '2.2.43', date: '2026-12-08', title: 'Get your downloads back', items: [
    'New: Download my whole library, at the top of Downloaded music. One tap downloads Liked Songs and every playlist, including your Spotify copies, and keeps them downloaded as you add songs.',
    'Backups now include which songs and playlists you downloaded. Importing a backup on a new phone or a re-added icon offers to download them all again.',
    'The lock-screen fix guide now explains that downloaded songs stay with the old icon and need to download again.',
    'Fixed: posting a Moment without a caption or nickname no longer cancels the post.',
  ]},
  {version: '2.2.42', date: '2026-12-08', title: 'Moments: clean, whole songs, no picking', items: [
    'Moments now look clean by default: no lyrics, visualizer, grain, color tint or flashes unless you turn them on. Cuts follow the beat, with straight cuts when the song drives and soft dissolves when it breathes. The song credit is small text in the corner.',
    'Moments use the whole song by default. Best 1 min, Best 30s and Best 15s are still there and pick the strongest part.',
    'No more picking pictures: Spot+ adds the artist’s photo and their other album covers by itself. Covers show whole over a soft blurred copy, so no words get cut off.',
    'Photos and clips you add are kept and used in every future Moment, until you remove them with the ✕.',
    'Styles are simpler: Clean, Cinematic, Energetic and Lo-fi.',
  ]},
  {version: '2.2.41', date: '2026-12-08', title: 'Moments edits itself', items: [
    'Moments now listens to the whole song first (about 2 seconds): it finds the tempo and every beat, where each bar starts, and how intense each part is.',
    'It picks the best part for you, like the chorus or a build that lands, starting and ending on a bar. Choose 15s, 30s or 1 min and it finds the best stretch of that length. Dragging the start or end snaps to the nearest bar.',
    'Cuts land exactly on the beat: quick cuts when the song hits hard, longer shots when it’s soft. Transitions match the moment: slow dissolves, slides, zooms, or a hard punch with a flash on drops.',
    'Smart framing: Spot+ finds the subject of each photo and clip (faces first) and keeps it in frame while the camera slowly pushes in, pulls out or drifts. Lyrics move out of the way of the subject.',
    'Videos and sound fade in and out cleanly, and a mood that fits the song is picked automatically. All of it can still be changed by hand.',
  ]},
  {version: '2.2.40', date: '2026-12-08', title: 'Moments gets the song right away', items: [
    'Fixed “Couldn’t get this song” in Moments. A slow server check (common while a relay wakes up) used to block every song until you restarted Spot+. Now it simply checks again next time. This also fixes some failed downloads.',
    'Moments starts the song in about half a second instead of downloading the whole song first: from your phone if it’s downloaded or playing, otherwise streamed. A Retry button appears if a song can’t load.',
    'Recording now waits until the song is really playing and pauses if it needs to buffer, so videos never freeze or skip.',
  ]},
  {version: '2.2.39', date: '2026-12-08', title: 'Moments goes public: a feed for everyone', items: [
    'Moments now has a For you feed of Moments posted by everyone on Spot+, plus Yours for what you’ve made. Post any Moment with a caption and a nickname.',
    'It runs with no Spot+ server: videos are stored on free public video hosts (on two, in case one goes down), and posts travel over the same public relays Jam uses.',
    'Like Moments, play the song from any of them, or make your own with the same song. Hide a post, hide everything from someone, or report it. Remove your own posts at any time.',
    'Videos are now smaller (about 30 MB a minute), so they post and share faster.',
  ]},
  {version: '2.2.38', date: '2026-12-08', title: 'Moments: turn any song into a video', items: [
    'New: Moments. Pick any song, add your photos and clips (the album art is added for you), choose a mood like Hype, Heartbreak, Nostalgic or Dreamy, and Spot+ edits the video: cuts on the beat, slow zooms, color, film grain, synced lyrics, a visualizer and the song name.',
    'Layouts: full screen, collage, film strip or a lyrics card. Choose any part of the song, from 15 seconds up to the whole thing.',
    'Videos are made on your phone and saved as MP4, ready to share to TikTok, Instagram or Messages, or to save to Photos. Everything you make lives in your Moments feed in Your Library.',
    'Start one from any song’s ⋯ menu (Make a Moment) or from Moments in Your Library.',
  ]},
  {version: '2.2.37', date: '2026-12-08', title: 'Download any playlist, plus a Downloaded music folder', items: [
    'The Spotify-style download button now shows up on your Spotify library copies too, including Spotify Liked Songs and every playlist, and on Spotify album and playlist links. Before, it only appeared on Spotify-free lists.',
    'Playlists you keep downloaded stay up to date: songs added to them later download by themselves.',
    'Your Library has a Downloaded music folder. It lists every playlist you keep downloaded, then all your downloaded songs. Those playlists show “Downloaded” in Your Library and appear under the Downloaded filter.',
  ]},
  {version: '2.2.36', date: '2026-12-08', title: 'Lock-screen player opens Spot+', items: [
    'On iPhone, tapping Spot+ on the lock screen or in Control Center could open a different Home Screen web app. That’s an iOS bug, and it happens when a web app has no fixed identity. Spot+ now has one.',
    'iOS only reads that identity when you add the app, so Spot+ icons added before today show a one-time guide: save a backup, delete the icon, add Spot+ again from Safari, then import the backup. You can also find it in Settings → Lock-screen player.',
  ]},
  {version: '2.2.35', date: '2026-12-07', title: 'Lyrics show up for more songs', items: [
    'Lyrics now find songs whose names carry extras like “- 2004 Remaster”, “(feat. …)”, “Radio Edit”, “(Official Video)” or an “Artist - Song” YouTube title, and songs with several artists listed. In a test of messy song names, lyrics were found for 17 of 18 instead of 13.',
    'Spot+ now checks that found lyrics belong to the same song, by name, artist and length, so you see “no lyrics” rather than another song’s words.',
    'If lyrics fail to load because you were offline, Spot+ tries again the next time you open them instead of waiting for a restart.',
  ]},
  {version: '2.2.34', date: '2026-12-07', title: 'Search forgives small spelling slips', items: [
    'Searching for a small artist with a one- or two-letter slip now finds them: “Alestorm I Miss You” shows “Did you mean Alastorm?” with Alastorm’s “I Miss You” on top, instead of only the famous band and blink-182. It works with the artist first or last.',
    'Your results still appear right away; the corrected song slides in on top a moment later.',
  ]},
  {version: '2.2.33', date: '2026-12-07', title: 'Faster taps from search', items: [
    'Search results now get the top song ready while you read them, so tapping it starts the music in about 0.6–1 second instead of about 2.',
  ]},
  {version: '2.2.32', date: '2026-12-07', title: 'Lighter start', items: [
    'Spot+ loads about 390 KB less before your first screen: the wallpaper catalog now loads only on the Background page (or for an older saved background), and the QR code maker loads a few seconds after start instead of before it.',
    'The Background page on phones no longer fires a request for every wallpaper category when the wallpaper source isn’t answering (about 60 in a few seconds, which also got the server throttled). It stops after a few empty answers and says the wallpapers aren’t available right now.',
  ]},
  {version: '2.2.31', date: '2026-12-07', title: 'Covers on AirPlay, cleaner screens', items: [
    'Album covers for the lock screen, Control Center and AirPlay are now one 512 px square image made on your phone. iOS shows no artwork at all when the image it picks is too big, and Spot+ used to offer a 1000 px one first.',
    'Album, radio and artist mix pages fit their buttons on one row on phones, with Save as a round + button like Spotify.',
    'Home’s top grid fills with your own music first (Liked Songs, mixes, playlists, recent songs); shortcuts only fill in for a new library, and the DJ tile is gone since the DJ bar sits right below.',
    'Fixed overlapping labels on the Background page preview, a cut-off search box, the library sort button’s icon sitting under its label, tiny Edit profile / Share links on your profile, and Settings calling you “Your library” instead of your name.',
  ]},
  {version: '2.2.30', date: '2026-12-07', title: 'Instant, reliable playback over AirPlay', items: [
    'Over AirPlay your iPhone now plays the music itself and streams the sound, so everything that makes Spot+ fast works on your TV or speaker too: the next song ready in memory (0.28 s song changes in testing), instant Previous, downloaded songs, and the screen-off safety net.',
    'Switching songs no longer interrupts the AirPlay connection, because the TV isn’t handed a new song to load each time.',
    'If a device ignores sound-only AirPlay, or you cast to a Chromecast-style speaker that fetches songs itself, Spot+ automatically sends songs from their web address instead.',
  ]},
  {version: '2.2.29', date: '2026-12-07', title: 'Album covers on your TV, lock screen and AirPlay', items: [
    'Album covers now show on AirPlay TVs and speakers (a Roku TV showed a music-note placeholder) and more reliably on the lock screen and Control Center. Spot+ crops each cover into a clean square, removes the black bars from video thumbnails, and sends the image along with the song instead of a link the phone had to fetch.',
  ]},
  {version: '2.2.28', date: '2026-12-07', title: 'AirPlay streams the sound from your phone', items: [
    'AirPlay now works like Apple Music and Spotify: your iPhone plays the song and streams just the sound to the TV or speaker. Before, iPhone handed the TV the song’s address to play itself, which some TVs (like Roku TVs) couldn’t handle, so they spun forever.',
    'The playback report now records when AirPlay turns on or off and any waiting during AirPlay.',
  ]},
  {version: '2.2.27', date: '2026-12-07', title: 'AirPlay sends the music, not the background video', items: [
    'With a song’s looping background video (Loops) showing, iPhone sent that silent video to the TV instead of the music, so the TV sat on “Connected to iPhone” with a spinner and no sound. The background video can no longer be sent over AirPlay, so the music is what goes to your TV or speaker.',
  ]},
  {version: '2.2.26', date: '2026-12-07', title: 'AirPlay to TVs works again', items: [
    'AirPlay to a TV or speaker could spin forever on a black screen. With AirPlay the TV downloads the song itself, but since 2.2.20 the next song played from your phone’s memory, which the TV can’t reach. While AirPlay or Cast is on, songs now always play from their web address, and a song already playing from memory switches over at the same spot when you turn AirPlay on.',
    'Downloaded songs also stream from the web during AirPlay when you’re online, for the same reason.',
  ]},
  {version: '2.2.25', date: '2026-12-07', title: 'Simpler Settings', items: [
    'Settings is reorganized like Spotify’s: short lists under Playback, Appearance, Your music, Devices, Notifications, DJ and About, each option with one line of explanation. It’s now 3 screens long instead of 5.',
    'Your name and photo sit at the top; tap the name to change it.',
    'Technical options (audio source, mix style, Spotify developer playback, custom servers, shortcuts) moved into one Advanced section that stays closed until you open it.',
  ]},
  {version: '2.2.24', date: '2026-12-07', title: 'The right recording, first try', items: [
    'Song matching was tested on 80 songs, including ones famous for live, unplugged, remix, sped-up and demo versions (Layla, Take On Me, Heat Waves, Old Town Road…): 79 got the correct studio recording on the first try. The one miss was a club remix whose uploads are labeled differently.',
    'Alternate mixes and versions are now rejected unless you asked for them: “Smells Like Teen Spirit” no longer plays the Devonshire Mix, and choir, mono, Spanish or sped-up versions are skipped. Remasters, Original Mix, Album Version and Taylor’s Version-style re-records still count as the song.',
    'Songs Deezer labels “Radio Edit” (like Daft Punk’s Get Lucky) now match their normal upload when the length is the same, instead of finding nothing.',
    'The artist’s own upload of the exact song is preferred over fan channels that call themselves “Official Audio”, and an upload a few seconds longer than the song (usually a video intro) now loses to one of the exact length.',
    'Songs you played before are checked again under the new rules the next time they play.',
    'Open a playlist or album and the first song is found while you look at it, so Play starts in about half a second.',
  ]},
  {version: '2.2.23', date: '2026-12-07', title: 'Simpler Spotify connect on phones', items: [
    'The iPhone and Android connect steps now switch Spotify’s website to its desktop version up front. Spotify’s phone site hides your library, which made the helper read “0 songs”.',
  ]},
  {version: '2.2.22', date: '2026-12-07', title: 'The DJ understands you and talks back', items: [
    'Ask the DJ in plain words and it gets the vibe: “Hype me up for the gym” now plays real workout music instead of songs with “work out” in the title, “Throwbacks from 2010 to 2017” plays 2010s hits, “Chill country for a drive” plays country road-trip songs, and “Something like what I played last night” starts from your recent artist. Moods are built from real playlists on the topic.',
    'The DJ panel answers you: your request, then the DJ’s reply and the first song, before it tucks itself away. If it can’t find something, it says so and stays open.',
    'Your last five DJ requests are one tap away under the box.',
    'A DJ mood mix used to come back empty without telling anyone (and fall back to a title search). Fixed.',
    'Downloads shows how much space your songs use, and reminds you to add Spot+ to your Home Screen if Safari might clear them.',
  ]},
  {version: '2.2.21', date: '2026-12-07', title: 'Instant previous, smarter servers, playback report', items: [
    'Going back a song is instant: the song you just heard stays in memory, so Previous plays it again without the network (measured 0.22 s).',
    'Spot+ now checks every relay server once an hour with real songs and every phone uses the results, so a server YouTube is refusing is tried last from the very first song instead of costing seconds until your phone learns it.',
    'Settings → About → Copy playback report: if a song stops, skips or starts slowly, copy this right after and send it. It lists the player’s recent steps (song loads, where the audio came from, stalls, errors, screen on/off) and how each server has done on your phone. It stays on your device until you copy it, and it survives the app being closed.',
  ]},
  {version: '2.2.20', date: '2026-12-07', title: 'Spotify-style instant next song', items: [
    'The next song is now downloaded in full while the current one plays, like Spotify does, and starts from your phone’s memory. On iPhone the old way (a second, hidden player) never actually buffered anything, so every song change waited on the network.',
    'Song changes no longer need the network at all: with the screen off, on weak signal or in a tunnel, the next song is already on the phone. Measured: 0.21–0.29 s from one song to the next, every time, including with the app in the background.',
    'The download waits until the current song has a head start (8 seconds played or 30 seconds buffered) so it never slows the song you’re hearing. Skipped on data saver and 2G. At most two songs are kept in memory.',
  ]},
  {version: '2.2.19', date: '2026-12-07', title: 'Tapped songs get backup servers too', items: [
    'Touching a song starts loading it before your finger lifts. That early load skipped the backup servers, so a refusal on the first server still meant a wait. It now asks the backups too, the same as a tap.',
    'The Spot+ DJ tile on Home opens the new DJ panel instead of the full DJ page.',
  ]},
  {version: '2.2.18', date: '2026-12-07', title: 'Next song starts instantly with the screen off, faster starts', items: [
    'Screen off or app in the background: the next song’s audio link is now fetched as soon as you leave the app, not at a timed moment iOS delays. If a link is still on its way when a song ends, Spot+ holds iOS’s audio session open with silence so the phone doesn’t freeze the app, and the song starts the moment its link arrives.',
    'Faster first song: Spot+ now asks the servers that are actually working first. In tests on fresh songs, Europe and Germany were refusing most songs (Germany every one), and new devices used to try those two first. Cold starts dropped from 5–15 s on unlucky songs to about 1.5–2.5 s.',
    'Cold starts ask two backup servers instead of one, so a refusal no longer means a 5-second wait.',
    'When the next song’s server refuses it, two others are tried before you reach it. Skips with the next song ready measured 0.24–0.29 s.',
    'Fewer wasted server requests: the “listening now” check-in no longer fires three or four times per song start, and a backup music server that is rate-limiting is skipped for 10 minutes instead of being asked on every song.',
  ]},
  {version: '2.2.17', date: '2026-12-07', title: 'Spotify import works even when the phone site hides your library', items: [
    'Spotify’s phone website now hides your library from the helper. Helper 1.9.2 still hands Spot+ your account, and Spot+ brings in your public playlists itself through its own server: no Spotify session needed.',
    'For Liked Songs and private playlists, the panel tells you the one-tap fix: Request Desktop Website in Safari, then Read library again.',
  ]},
  {version: '2.2.16', date: '2026-12-07', title: 'Spotify helper 1.9.1: no more empty library', items: [
    'Spotify’s phone website can answer “0 liked songs, 0 playlists” even when your account is full. The helper now treats an empty answer as a problem and reads your library through Spotify’s Web API instead.',
    'If Spotify still returns nothing, the panel says so and why, instead of “Ready” with nothing to paste.',
  ]},
  {version: '2.2.15', date: '2026-12-07', title: 'Spotify helper 1.9.0: a second way to read your library', items: [
    'Spotify’s phone website no longer shows your library, and its own requests keep changing. If the helper’s usual read fails, it now reads your Liked Songs, playlists, albums and followed artists through Spotify’s official Web API with your signed-in session instead. Nothing has to show on the page.',
    'If both ways fail, the panel shows both reasons, so the exact problem can be fixed.',
  ]},
  {version: '2.2.14', date: '2026-12-07', title: 'Spotify helper 1.8.1: library reading fixed', items: [
    'Spotify updated its website and renamed the requests the helper uses to read your library and playlists, so syncing stopped after your profile loaded. Helper 1.8.1 uses Spotify’s new names.',
    'The helper now repairs itself next time: if Spotify renames those requests again, it reads the new names from Spotify’s own page and tries again, instead of failing.',
  ]},
  {version: '2.2.13', date: '2026-12-07', title: 'Spotify “Open in app” fix in the connect guide', items: [
    'Spotify’s website on phones now says “Open in app” when you tap a playlist. The iPhone and Android connect steps now show the one-tap way around it: switch Safari or Firefox to the desktop website, and playlists open right in the browser so the helper can read them.',
  ]},
  {version: '2.2.12', date: '2026-12-07', title: 'DJ opens right on Home', items: [
    'Tapping “Tell Spot+ what to play” now opens a small panel from the bottom of the screen, like Spotify, instead of the full DJ page. Type what you want or tap the suggestion and the music starts.',
    'The mic in the panel listens right there, and the expand button opens the full DJ if you want voices and settings.',
  ]},
  {version: '2.2.11', date: '2026-12-07', title: 'Lyrics in the player, new DJ prompt', items: [
    'The player shows the line being sung, large, right above the song title, like Spotify. Tap it to open full lyrics.',
    'Scroll down in the player for the Lyrics card: the lines around the one being sung, a share button that makes a lyrics card for your story, and a button to open full lyrics.',
    'The DJ prompt on Home has a new look: one rounded bar with the dotted DJ mark, “Tell Spot+ what to play”, a Beta tag and the mic.',
    'Check for updates no longer gets stuck on “Updating…” when a new version has been made but isn’t live on the website yet; it says it’s on its way.',
  ]},
  {version: '2.2.10', date: '2026-11-29', title: 'Full unlimited playback restored, studio-only song matching & Support & Spread Spot+', items: [
    'Fixed Kesha’s Rainbow album and stylized artist lookups (Ke$ha, P!nk, A$AP, Ty Dolla $ign, Joey Bada$$, MØ, H.E.R.) plus single-word “(Audio)” uploads that previously failed to match.',
    'Upgraded song pulling consistency with automatic clean fallback queries, expanded 12-candidate matching, first-song Monochrome proxy readiness, and strict filtering that blocks live performances, concert/session recordings, clean/radio edits, sped-up/slowed/reverb, and fan edits so every search lands on clean, high-quality studio audio.',
    'Removed all daily playback limits — skips, Insta Play, Insta Choose, seeking, downloads, repeat, Canvas, and next-song preloading are 100% free and unlimited for everyone again.',
    'Added Support & Spread Spot+ ways to help Spot+ grow organically: one-tap Share Spot+ links, personalized 1080×1920 Spot+ Story cards, scannable in-app QR invites, peak-moment sharing after 4–5★ ratings, gentle milestone thank-you prompts, and an optional Supporter badge.',
  ]},
  {version: '2.2.9', date: '2026-11-28', title: 'Fast-start playback engine, precision gapless transitions & iOS audio fluency', items: [
    'Faster song start without breaking the Spot+ Relay: eliminated unnecessary blocking CORS network probes when effects/DSP are off, preconnected primary EU relay regions early in the document and connection warmer, skipped unused Piped/Invidious registry fetches on Automatic/Relay cold starts, fixed warmRelaySource to mark primary regions warm and read X-Spotplus-Duration headers, and added touch-down gesture-intent pre-warming that coalesces cleanly into playback with zero duplicate Worker requests.',
    'Smoother iOS Safari & Home Screen PWA audio: configured navigator.audioSession.type = "playback" on iOS 17+, mounted Player B inside the audio host so iOS permits Stage B preloading, auto-replenished the plain background/AirPlay handoff element after each switch, and added AudioContext statechange auto-recovery so iOS calls, Siri, or app switches cannot leave captured audio silent.',
    'Precision gapless handoff & butter-smooth controls: added a sub-30ms GaplessScheduler timer for zero-gap transitions, seek coalescing to prevent cellular HTTP Range floods during rapid skips/scrubs, O(1) validated storage caching for settings, video matches, and downloads, GPU-composited progress bars with live buffered headroom tracks, battery-safe 60fps Now Playing progress smoothing, and live startup/buffer diagnostics inside Playback details.',
  ]},
  {version: '2.2.8', date: '2026-11-25', title: 'Hardened Spotify helper updates (Helper 1.8.0)', items: [
    'Removed execution of cached helper code from Spotify’s page-owned localStorage (spotplus.helperCore / spotplus.helperCoreAt), removed background spotplus-helper-core.js fetches, and eliminated the eval fallback.',
    'The Spotify companion now runs only the static code packaged inside the installed userscript and updates exclusively through your userscript manager’s packaged @updateURL / @downloadURL flow.',
    'Upgrading from older helper versions safely clears obsolete helper-code cache keys while preserving your sync key (spotplus.syncKey), library data, and Spotify’s own storage.',
  ]},
  {version: '2.2.7', date: '2026-11-25', title: 'Base tier daily limit, unlocked by support', items: [
    'Daily limit: on the base tier, Skip, Insta Play, and Insta Choose share 300 uses a day. The count is kept per device and per network address, and either one running out is enough.',
    'After the limit is reached, the song already playing can finish and the queue can still advance. Skip, Insta Play, Insta Choose, seeking, new downloads, repeat, Canvas, and early loading of the next song stay off until the next day.',
    'Unlock: star coye2/spot-plus on GitHub and verify the star, join the Discord and verify membership, or refer a friend who installs Spot+ and enters your code. Another browser, phone, or VPN on the same device does not count as that friend.',
    'Your own devices are excluded from the limit, including devices linked with the same library sync key. They do not spend the allowance.',
  ]},
  {version: '2.2.6', date: '2026-11-25', title: 'Vehicle integration architecture: Spot+ Drive bridge, OpenSubsonic gateway PoC & Native Microbridge', items: [
    'Path 1 — Browser-Native Vehicle Media Bridge (Spot+ Drive): added capability-adaptive DriveMediaBridge (feature-flagged off by default via vehicleDriveBridge) with WebKit/CarPlay Now Playing and Chromium/Bluetooth AVRCP capability detection, head-unit metadata sanitization, steering-wheel duplicate-pulse debouncing, explicit ±10s suppression so CarPlay keeps Previous/Next buttons, and safe wireless-disconnect interruption classification with zero polling or audio element teardown.',
    'Path 2 — Universal Media Gateway PoC (OpenSubsonic): built an isolated 12-endpoint OpenSubsonic 1.16.1 Cloudflare Worker PoC (workers/media-gateway) with truthful identity, account-free AES-GCM encrypted pairing derived from Spot+ sync keys, direct HTTP 302 stream playback (0 KB/s gateway audio egress), authorized synthetic WAV range-request test audio, anti-SSRF host allowlisting, and a 100–10,000 listener capacity & Cloudflare cost benchmark.',
    'Path 3 — Spot+ Native Microbridge: designed and prototyped the shared spotplus.microbridge.v1 protocol, single-authoritative-engine lock, PWA client adapter (feature-flagged off by default), and minimal isolated Android (Media3 MediaLibraryService + TWA) and iOS (AVQueuePlayer + CarPlay CPTemplateApplicationSceneDelegate + WKWebView) prototypes with zero duplicated Spot+ UI.',
  ]},
  {version: '2.2.5', date: '2026-11-24', title: 'Operation S+: S-tier playback state machine, recovery checkpoints, adaptive transitions & scalable Worker protection', items: [
    'Playback Reliability & State Machine: added explicit PAUSED and SEEKING lifecycle phases with transition tracking, network-aware timeouts, negative match caching, and root-cause telemetry separating upstream, network, codec, and client errors.',
    'Background Playback & Recovery Checkpoints: added durable recovery checkpoints saved on pagehide, visibility hide, blur, and freeze so Spot+ restores your exact song, queue, position, and volume cleanly after OS background termination without silent-loop hacks.',
    'Adaptive Transitions & Preloading: added capability-driven crossfade protection (automatically prioritizing stable native playback when iOS is backgrounded or AirPlay is active) and adaptive next-track preloading responsive to buffer headroom, remaining duration, network quality, skip velocity, device memory, and server pressure.',
    'Infrastructure Scalability & Graceful Degradation: added a client priority request scheduler (tiers 1–8) that automatically sheds nonessential decorative visuals and live counters under load while protecting active playback, paired with layered CGNAT-safe burst/sustained rate limits, malformed-request rejection, cache-busting normalization, stale-while-revalidate caching, runtime feature flags, and a 100–10,000 listener benchmark harness.',
  ]},
  {version: '2.2.4', date: '2026-11-24', title: 'Playlist sharing in the three-dots menu', items: [
    'Added a Share playlist option to every playlist’s three-dots (⋯) menu — both in Your Library / sidebar and right inside every Spot+, Spotify, and catalog playlist view.',
    'Share playlists as a live Spot+ link, a Spotify link (for Spotify playlists), a copied URL, a story-ready 1080×1920 Spot+ playlist card (with cover art or 2×2 track mosaic), or an Edit Together collaborative QR invite.',
  ]},
  {version: '2.2.3', date: '2026-11-24', title: 'Playback continuity, faster relay starts, unified connectivity & refined Settings', items: [
    'Operation Continuity: hardened playback intent and lifecycle recovery across app switches, lock/unlock, back-forward cache (pageshow), page freeze/resume, offline-to-online transitions, iOS interrupted AudioContext states, and Service Worker updates (updates now defer reload while music is playing).',
    'Operation Velocity & Relay Efficiency: added single-flight request coalescing and 10-minute bounded match memoization to prevent duplicate Cloudflare Worker /match calls, eliminated wasted background prewarms aborted on playlist start, bounded next-track preparation to the immediate upcoming track, and added exponential retry backoff with jitter.',
    'Operation Connect & Premium System Media: added a unified capability-aware Connectivity layer (Apple AirPlay target picker & availability tracking, W3C Remote Playback API, desktop audio output selection, and truthful CarPlay / Android Auto capability notes), plus multi-size absolute Media Session artwork and deduped lock-screen updates.',
    'Settings refinement & app-wide polish: reorganized Settings into clear, scannable sections with 44px+ mobile touch targets and iOS safe-area clearance, optimized long playlist scrolling via content-visibility, and moved non-critical Now Playing stats/lyrics work off the play critical path.',
  ]},
  {version: '2.2.2', date: '2026-11-23', title: 'Pro Spot+ UI chrome & Theme Changer layout', items: [
    'Fixed the Spot+ UI floating Liquid Glass navigation dock on mobile so the active tab pill sits cleanly inside the capsule with zero bottom overflow, matched mini-player and dock widths, switched mini-player cover art to concentric rounded corners, and added a soft bottom fade scrim.',
    'Redesigned the Themes & Interface Style changer: centered Undo/Save action buttons with reliable contrast on pure-black OLED accents, side-by-side Original Spot+ vs Spot+ UI comparison cards with live miniature previews and circular checkmarks, and cleanly grouped Player, Glass & Lyrics controls with live px/% readouts.',
    'Restored card, chip, avatar, and DJ bar contrast on pure-black OLED and custom dark themes, fixed mobile select label truncation, and gave desktop floating player bar proper breathing room with smooth sidebar filter fades.',
  ]},
  {version: '2.2.1', date: '2026-11-22', title: 'Zero-hum pause, AirPlay audio, fast Lock Screen & iPhone speed', items: [
    'Fixed the continuous buzzing/humming drone after pausing playback: Web Audio now hard-gates to zero, flushes pitch-shifter ring buffers, and suspends the AudioContext whenever audio pauses or stops.',
    'Fixed AirPlay playing silently without Screen Mirroring: attached the active audio element to the DOM with native AirPlay attributes, added a direct AirPlay picker in Connect, and automatically bypasses Web Audio / crossOrigin whenever a wireless AirPlay target is active.',
    'Eliminated brief audio dropouts when exiting or returning to Spot+: background handoff now runs only on iOS when effects are active (with brief overlap so there is no silence dip), returning to the app never triggers mid-song reloads, and unexpected OS visibility-switch pauses recover automatically.',
    'Upgraded Lock Screen & Notification Bar controls: removed destructive audio teardown between skips, updated Media Session metadata & timestamps instantaneously on skip/seek, added smart Previous-track double-tap rewind, hardened mid-song stall detection so active streams never stop randomly, and accelerated iPhone song switching via fast Stage-A relay prewarming and hot-element reuse.',
    'Added horizontal swipe left/right on Now Playing artwork to skip to the next or previous song.',
  ]},
  {version: '2.2.0', date: '2026-11-21', title: 'Spotify — Official Playback & preview streaming fixes', items: [
    'Added Spotify — Official Playback in Audio sources using standards-compliant OAuth 2.0 PKCE (zero client secrets in browser bundles), official Spotify Web Playback SDK on supported EME browsers, and Spotify Connect remote control for Premium accounts — with truthful availability badges and automatic fallback to Spot+ Relay.',
    'Added a dedicated Cloudflare Worker control-plane service (workers/spotify-relay) with per-user & per-IP rate limiting, request coalescing, circuit breaker, bounded retries, short-lived metadata URI resolution, and strict refusal of unauthorized DRM audio proxying.',
    'Fixed preview-mode audio streaming so relay URLs resolve to the live browser origin without stale service-worker cache interference, defaulted audio-reactive visualizers to off so opening Now Playing never interrupts iOS playback, and prevented Now Playing cover art from overlapping the header on compact viewports.',
  ]},
  {version: '2.1.0', date: '2026-11-20', title: 'Spot+ UI, Audio Studio & Live Visualizers', items: [
    'New Interface Style switcher right inside Theme Studio and Settings: switch live between Original Spot+ and the redesigned Spot+ UI (Liquid Glass floating tab bar, frosted mini-player pill, fluid artwork Now Playing canvas, pause-shrink artwork spring, morphing lyrics header, and centered glass album & playlist headers) with zero page reload and uninterrupted audio playback.',
    'All 33+ color themes, AMOLED, Light/Dark/Auto/Clear modes, and custom wallpapers work across both interfaces, alongside new customization controls for player background style, glass intensity, blur radius, artwork roundness, typography pairing, animation feel, tab labels, hold-for-2× speed preview, and double-tap artwork seek.',
    'Audio Studio (Parametric EQ, AutoEq Headphones & DSP): 10-band configurable parametric equalizer with live frequency response curve and custom presets, searchable AutoEq headphone correction database (65+ models + ParametricEQ.txt importer), and toggleable Web Audio DSP (Master Preamp, Loudness Normalization, Dynamics Compressor, True-Peak Limiter, Sub-Bass Warmth, Mid/Side Stereo Width, Headphone Crossfeed, and Channel Balance) alongside existing Speed, Pitch, Reverb, Lo-Fi, 8D, and Vocal Remover effects.',
    'Upgraded Synced Lyrics: genuine enhanced LRC word-by-word highlight support when timestamps exist (falling back cleanly to line sync without fabricating word timings), progressive soft-focus blur on surrounding lines, configurable Bluetooth timing offset (−200 to +600 ms), adjustable lyrics font size, and cached client-side bilingual/translated lyrics.',
    'Real audio-reactive Music Visualizers (Fluid Hills, Spectrum Bars, Waveform, Ambient Glow, Artwork Glow, Minimal) driven by a real Web Audio AnalyserNode, plus selectable song-mix fade curves (Equal-Power, Smooth S-Curve, Linear).',
  ]},
  {version: '2.0.7', date: '2026-11-20', title: 'Song Mix & stutter-free playback', items: [
    'Spotify-style Mix right on every playlist and Now Playing: tap Mix to blend songs smoothly with Smart Mix, DJ Blend (equal-power crossfade with bass-swap EQ), or Smooth Fade (2–12 s) — now working on iPhone and iPad too via hardware-timed Web Audio transitions.',
    'One-tap Mix this playlist, Smooth-order Up Next (spaces out back-to-back tracks by the same artist), and Start song mix on every track, including synced Spotify songs.',
    'Eliminated audio stuttering: stopped buffering progress events from re-rendering the UI on every chunk, fixed buffer headroom math so the next song waits until the playing song has a real buffer, removed main-thread reverb pre-generation spikes, throttled Canvas color sampling, added zero-gap slice lookahead in the audio relay, and fixed iOS silent-unlock CSP.',
  ]},
  {version: '2.0.6', date: '2026-11-20', title: 'Fewer server requests', items: [
    'Spot+ hit the free server plan’s daily limit (100,000 requests) after a busy day. Each song now asks the servers about half as often: one backup region instead of all of them, the next song warmed in one region, region checks twice a day, and counters remembered on your device.',
    'If the daily limit is ever reached again, Spot+ says so once with the time music is back, and stops retrying in the meantime.',
  ]},
  {version: '2.0.5', date: '2026-11-20', title: 'Open Spotify links, smarter search, a more personal home', items: [
    'Open Spotify links in Spot+: paste a song, album, playlist or artist link into search (or anywhere in the app) and it opens and plays here. On Android you can also share a Spotify link straight to Spot+ from the share sheet.',
    'Search suggests as you type: your recent searches, artists whose name starts with what you typed (with photos) and songs, with arrow keys and Enter on a computer.',
    'Search filters go deep: Songs shows up to 100 songs, and Artists and Albums show a full grid instead of a single row.',
    'Home greets you and starts with eight tiles of your own music (Liked Songs, your mixes, your playlists, what you just played), then adds Your top artists and Because you listen to… rows.',
  ]},
  {version: '2.0.4', date: '2026-11-20', title: 'Share songs', items: [
    'Share from the ⋯ menu in the player (and on any song): a Spot+ card made for stories, with the album art, the song and the Spot+ logo; the song’s Spotify link; or a Spot+ link that opens it right in Spot+.',
    'On a phone the card goes straight to the share sheet (Instagram, Messages, Discord…); on a computer it’s saved as a picture.',
  ]},
  {version: '2.0.3', date: '2026-11-20', title: 'Smooth Snake', items: [
    'The snake glides between squares instead of jumping, keeping an even rhythm, and each bite pops in with a little bounce.',
    'The snake reads like your queue: the song playing now is the head, the next songs follow, and every song you eat joins the tail.',
  ]},
  {version: '2.0.2', date: '2026-11-20', title: 'Snake controls on iPhone', items: [
    'The arrow buttons turn the snake the moment you touch them, and no longer select text or bring up the copy menu.',
    'Swipe anywhere on the screen to turn, not just on the board.',
  ]},
  {version: '2.0.1', date: '2026-11-20', title: 'Snake, for everyone', items: [
    'Play Snake from Up next: the snake is made of your songs’ covers. The head is the song playing now, every bite is the next song in your queue, and the snake grows one cover at a time.',
    'Works on every device: swipe or use the buttons on a phone, arrow keys or WASD on a computer, space to pause. It speeds up as you grow and remembers your best score.',
    'When the game ends you see the songs you ate, and one tap plays them as a queue.',
  ]},
  {version: '2.0.0', date: '2026-11-20', title: 'Spot+ 2.0', items: [
    'Instant playback: the next song is made ready in every relay region while you listen, so skips start in about a fifth of a second, and a tap asks every region at once instead of one by one.',
    'Spotify, made simple: connect with two links in a minute, or bring your whole library with a clear three-step guide for iPhone, Android and computers, with check-offs and one-line fixes.',
    'Artist pages that match Spotify: their photo, exact monthly listeners, popular songs with play counts, full discographies, related artists and bio.',
    'Fourteen new themes: Aurora, Midnight Rose, Golden Hour, Nebula, Tidal, Matcha, Sakura Night, Espresso, Neon City and Arctic, plus Linen, Mint, Lavender and Sky in light mode.',
    'Rate Spot+: a quick five-star rating that asks rarely, at a good moment, and never on your first days. The live rating sits beside the listener and install counters in Settings.',
    'Polish everywhere: cover photos for playlists, adding songs to your Spotify playlists, deeper playlist search with playlists built for you, desktop drag-to-scroll rows, clickable artists in the player, and new background sources.',
  ]},
  {version: '1.9.64', date: '2026-11-20', title: 'Spotify-accurate artists, deeper playlists, new backgrounds', items: [
    'Artist pages now look and read like Spotify’s: Spotify’s photo, the exact monthly listener count, Spotify’s popular songs with play counts, Fans also like, Appears on, the artist’s playlists and their bio.',
    'Full discographies: every release is shown (guardin has 124), with Popular releases, Albums, Singles and EPs, and Compilations, and a Show all page. Releases only on Spotify are added too.',
    'Artists who aren’t matched to Spotify automatically can be linked once: ⋯ → Link their Spotify page.',
    'Desktop: clicking the artist in the player opens their page (and the song title opens the album), even for songs from Spotify or YouTube.',
    'Desktop: drag any row of cards sideways with the mouse. A drag no longer opens the card it started on.',
    'Playlist search goes much deeper (dozens of playlists, closest matches when none has every word), and any search can become a playlist Spot+ builds for you.',
    'Spotify playlists show who made them, with their photo. Blends and shared playlists show who added each song (sync your Spotify library again to get this).',
    'Backgrounds: search also covers Wallhaven and Openverse, and you can add any picture from a Pinterest pin or a Google Images result by pasting its link. Those are kept under From your links.',
  ]},
  {version: '1.9.63', date: '2026-11-20', title: 'Playlist photos, and adding to your Spotify playlists', items: [
    'Give any playlist your own cover photo: tap the photo button on a playlist (your own or a Spotify one you synced) and choose a picture. It’s cropped square and shown everywhere in your library.',
    'You can now add songs to the Spotify playlists you synced, not just to Spot+ playlists. They’re kept in Spot+ at the end of the playlist (Spotify itself isn’t changed) and stay through refreshes. Remove one from its ⋯ menu.',
  ]},
  {version: '1.9.62', date: '2026-11-20', title: 'Instant playback', items: [
    'The next song is made ready in every relay region while the current one plays, and plays from the first region that has it: songs after the first now start in about 0.2 seconds (measured: Blinding Lights and Pilula went from 8 seconds to 0.2).',
    'Tapping a song asks all the relay regions at once and plays from whichever answers first, instead of trying them one after another (a refusal used to cost 2 to 4 seconds per region). Measured cold taps: mostly 0.5 to 2 seconds.',
    'Automatic no longer lets Monochrome start a song before Spot+ Relay has had its chance. When every region refuses a song, the backup starts right away instead of after 15 to 20 seconds of retries.',
    'A refusal is remembered for that song and region only, so one blocked song no longer sidelines a region for the songs after it.',
  ]},
  {version: '1.9.61', date: '2026-11-19', title: 'The relay tries other uploads before the backup', items: [
    'YouTube refuses some uploads of a song from a server while letting others through (measured live: Levitating’s official upload was refused everywhere, but two of its other uploads played from Europe). The relay server now tries up to three other uploads of the song itself, in the same request, before Spot+ falls back to Monochrome.',
    'The rest of a song always comes from the same upload that started playing, so it never jumps or glitches mid-song.',
  ]},
  {version: '1.9.60', date: '2026-11-19', title: 'Spot+ Relay goes through Europe first', items: [
    'Measured live: YouTube let 8 of 10 songs through from Spot+’s European server, against 2 of 10 from the US ones. Songs now ask Europe first, then the other regions, and each phone learns which region works best for it.',
  ]},
  {version: '1.9.59', date: '2026-11-19', title: 'Spot+ Relay in three regions', items: [
    'Only relay regions that are actually running are used, so a missing one never costs a try.',
    'YouTube refuses servers in bursts, one address at a time. Spot+ now has relay servers in three regions; when one is refused, the song is asked again through another (each only takes about two seconds to give up), so far more songs come from YouTube instead of the backup.',
  ]},
  {version: '1.9.58', date: '2026-11-19', title: 'Spot+ Relay waits out refusals', items: [
    'YouTube refuses the Spot+ server in short bursts that hit every request at once, so asking many times in parallel didn’t help. The server now spreads its tries over about five seconds, which gets through most bursts.',
    'In Automatic, if YouTube still says no, the song switches straight to the backup (already looked up) instead of trying YouTube a second time.',
  ]},
  {version: '1.9.57', date: '2026-11-19', title: 'Spot+ Relay asks smarter, backup switches fast', items: [
    'The Spot+ server now asks YouTube several times at once for every song, each time as a different visitor, and uses the first answer that works. Refusals that used to cost seconds (or the song) now rarely matter.',
    'The backup source is looked up while YouTube is being asked, and for the next song ahead of time, so when YouTube says no the song switches over in about a second instead of a long wait.',
  ]},
  {version: '1.9.56', date: '2026-11-19', title: 'Far fewer skipped songs', items: [
    'When YouTube refuses a song, Spot+ now keeps trying (up to four times, rotating between uploads and pausing a moment before asking again) instead of giving up after two quick tries. Then HiFi / Monochrome takes over before a song is ever skipped.',
  ]},
  {version: '1.9.55', date: '2026-11-19', title: 'Lock screen skips songs, cleaner home and search', items: [
    'Lock screen and Control Center now show previous / next song buttons instead of 10-second skips.',
    'Fixed daylist, On Repeat and Discover Weekly not opening.',
    'Search: a famous artist wins a short search (“just” → Justin Bieber, with his songs beside him), even the first time you search.',
    'Cleaner home: Your Rewind moved into Made for you, the live counter is off the home screen, and one holiday shelf at a time.',
  ]},
  {version: '1.9.54', date: '2026-11-19', title: 'The backup source actually works now', items: [
    'Fixed HiFi / Monochrome never playing: its search couldn’t be read from a browser at all, so when YouTube refused a song there was no backup. The Spot+ server now relays it, and those songs play in lossless quality instead of being skipped.',
  ]},
  {version: '1.9.53', date: '2026-11-19', title: 'A real backup when YouTube says no', items: [
    'When YouTube refuses a song, Automatic now plays it in lossless quality from HiFi / Monochrome, which iPhone can now play. Before, these songs were skipped.',
    'Automatic moves to the backup after two refused YouTube uploads instead of three, so you wait less.',
  ]},
  {version: '1.9.52', date: '2026-11-19', title: 'Smarter search, better Up next, a livelier home', items: [
    'Search shows a Top result and puts artists first: type “just” and Justin Bieber comes up, type a song title and the song does. Results appear as you type.',
    'Up next keeps playing your music: songs you have on repeat and songs from your library by the same or similar artists, mixed with similar songs.',
    'Home: a daylist that changes through the day, On Repeat, Discover Weekly (every Monday), Release Radar with new music from your artists (every Friday), and holiday playlists.',
    'Fixed songs being skipped as unavailable: 1.9.51 stopped trying YouTube after a couple of refusals, but the other sources often can’t play on iPhone. Each song now tries three YouTube uploads again.',
  ]},
  {version: '1.9.51', date: '2026-11-19', title: 'No more songs stuck at 0:00 when YouTube blocks Spot+', items: [
    'When YouTube starts refusing the Spot+ server (it does after a while), Automatic now notices after two songs and plays from its other full-song sources for a few minutes, then tries YouTube again. Before, every song sat at 0:00 for up to a minute.',
    'A refused song moves on after two uploads instead of three.',
  ]},
  {version: '1.9.50', date: '2026-11-19', title: 'Fewer songs stuck at 0:00', items: [
    'Spot+ Relay now asks YouTube once per song instead of twice. The extra check could pass while the song itself was refused, leaving it stuck at 0:00.',
    'When YouTube refuses every upload of a song in Automatic, Spot+ now switches to another full-song source instead of skipping the song.',
  ]},
  {version: '1.9.49', date: '2026-11-19', title: 'Pause works again, and whole songs from the relay', items: [
    'Fixed pause: the screen could say paused while music kept playing and the button couldn’t stop it. Pausing now stops every player, and a tap while that happens stops the music.',
    'Fixed songs from Spot+ Relay stopping after a fraction of a second: the server cut its own audio stream right after it started.',
    'Songs YouTube refuses now fail in about 2 seconds instead of 10–15, so Spot+ moves to another upload much sooner.',
    'Fixed the relay giving up on many songs with a “too many requests” error from Cloudflare.',
    'The relay asks YouTube as a second app when the first is refused (the version Metrolist uses), so more songs play.',
    'Now Playing shows “Spot+ Relay” instead of the server address. Tap it for playback details: server, format, which upload played and why.',
    'Audio source list cleaned up: Spot+ Relay, Automatic, HiFi / Monochrome, JioSaavn and Audius (SoundCloud once it’s set up). Piped, Invidious, YouTube player and Deezer previews are gone; if you used one, Spot+ switches you to the closest option.',
    'Song matching now also tells apart demos, radio edits and extended mixes.',
  ]},
  {version: '1.9.48', date: '2026-11-19', title: 'Spot+ Relay: full-song integrity and iPhone playback', items: [
    'Spot+ Relay validates complete upstream audio byte ranges, detects truncation, and avoids accidentally treating a cut-off recording as a completed song.',
    'Improved iPhone seeking and mid-track continuation, including Safari suffix ranges and safe signed-link refreshes.',
    'Shows the recording timeline from actual YouTube duration metadata instead of guessing from fragmented audio size, and rejects seriously mismatched recordings.',
    'Quicker skip cancellation and relay-only source selection, with playback-health reporting and more regression tests.',
  ]},
  {version: '1.9.46', date: '2026-11-19', title: 'Lock screen skip, background auto-next, and polished wallpaper cards', items: [
    'Fixed the iPhone Lock Screen and Notification Center player showing 10-second jump controls instead of full-song Previous and Next buttons.',
    'Fixed songs stopping at the end when the screen is locked or Spot+ is in the background: the next song now continues automatically on the active audio session.',
    'Polished Settings and section cards over Clear wallpapers with rounded corners, balanced inner padding, and clean spacing between cards.',
  ]},
  {version: '1.9.45', date: '2026-11-19', title: 'Full songs again, the way 1.9.41 played', items: [
    'Automatic is the 1.9.41 and 1.9.42 player again. A song that the full servers cannot start is skipped, instead of playing a 30-second preview.',
  ]},
  {version: '1.9.44', date: '2026-11-19', title: 'Songs start when the relay is blocked', items: [
    'Automatic still uses Claude’s 1.9.42 player. If YouTube refuses the full-song relay, the song starts from a preview instead of sitting silent.',
  ]},
  {version: '1.9.43', date: '2026-11-19', title: 'Spot+ is open again', items: [
    'The maintenance screen is off. Opening Spot+ loads the app.',
  ]},
  {version: '1.9.42', date: '2026-11-19', title: 'Songs recover when a stream drops', items: [
    'If a song’s stream drops partway, Spot+ retries from the same spot using another upload of the song, instead of giving up on it.',
  ]},
  {version: '1.9.41', date: '2026-11-19', title: 'Backgrounds sized for your screen', items: [
    'On a phone, Backgrounds shows tall phone wallpapers from Alpha Coders; on a computer, wide ones. No more stretched or cropped-to-nothing backgrounds.',
  ]},
  {version: '1.9.40', date: '2026-11-19', title: 'Correct song times, and no more stuck playback', items: [
    'Song times are right again on iPhone. Songs showed 6–9 minutes because Safari guessed the length from the file size; Spot+ now uses the real length from YouTube.',
    'Fixed songs refusing to play until the app was restarted: one failed check of the Spot+ server (often right after the phone wakes up) switched the YouTube audio off for 5 minutes. It now just checks again.',
    'Skipping a non-music outro now moves straight to the next song.',
    'Fixed an error at the start of each song that could leave the play button and song title out of date.',
  ]},
  {version: '1.9.39', date: '2026-11-19', title: 'Faster starts when YouTube is picky', items: [
    'When YouTube is slow to hand over one upload of a song, Spot+ starts trying the next one after 1.5 seconds instead of waiting up to 7, and plays whichever answers first.',
  ]},
  {version: '1.9.38', date: '2026-11-19', title: 'Songs no longer cut off', items: [
    'Fixed songs on iPhone stopping at 0:00 or after the first minute. YouTube changed what it allows in August, and the Spot+ server now asks for audio the way that still gets the whole song.',
    'Before a song starts, the server checks that YouTube will deliver all of it, so a song never plays partway and stops.',
    'If YouTube drops the connection in the middle of a song, the server picks up from the same spot without a gap.',
  ]},
  {version: '1.9.37', date: '2026-11-19', title: 'More songs play in full', items: [
    'When YouTube briefly refuses the Spot+ server, it waits out the moment and tries again instead of giving up.',
    'If the usual uploads of a song aren’t available, Spot+ also tries lyric videos and other uploads of the same song.',
  ]},
  {version: '1.9.36', date: '2026-11-19', title: 'Spotube-style audio', items: [
    'Higher quality: Opus 160 kbps on Android and computers, AAC on iPhone. Data saver in Settings → Playback switches to a light 48 kbps stream.',
    'Skips the non-music parts of YouTube uploads (spoken intros, skits, long outros) using SponsorBlock, like Spotube.',
  ]},
  {version: '1.9.35', date: '2026-11-19', title: 'Maintenance', items: [
    'Spot+ is down for maintenance while playback is upgraded. It will be back soon.',
  ]},
  {version: '1.9.34', date: '2026-11-19', title: 'No 30-second clips', items: [
    'Automatic never plays a 30-second preview anymore. Every song is the full song.',
    'Spot+ tries harder to find the full song: more attempts through the Spot+ server, and a song that drops mid-play retries from the same spot.',
    'In the rare case no full version can be found, Spot+ tells you and moves to the next song instead of playing a clip.',
  ]},
  {version: '1.9.33', date: '2026-11-19', title: 'No ads', items: [
    'Automatic never uses YouTube’s player anymore, so no ads ever play. Every song plays in Spot+’s own player.',
    'If the Spot+ server is briefly refused by YouTube, Spot+ tries again with more uploads before moving on.',
    'YouTube’s player is still there if you pick “YouTube player” in Settings → Playback.',
  ]},
  {version: '1.9.32', date: '2026-11-19', title: 'Music keeps playing when you leave the app', items: [
    'Fixed music stopping when you switch away from Spot+ or lock the phone.',
    'With effects on, the song keeps playing in the background without reverb and bass, at the same spot. Effects come back when you open Spot+ again; speed and pitch keep working.',
    'Fewer ads: when YouTube briefly refuses the Spot+ server, it retries with a fresh session and tries other uploads before falling back to YouTube’s player.',
  ]},
  {version: '1.9.31', date: '2026-11-19', title: 'Full YouTube songs in Spot+’s own player', items: [
    'New: YouTube audio through the Spot+ server. Full songs play in Spot+’s own player instead of YouTube’s, so there are no ads and no extra tap, on iPhone too.',
    'Background playback, lock-screen controls and the queue work like any other Spot+ song.',
    'Spot+ checks that the audio really streams before it plays a song from this source.',
    'YouTube’s player (with ads) is now only a backup when this doesn’t work.',
  ]},
  {version: '1.9.30', date: '2026-11-19', title: 'SoundCloud: full songs, no ads, no extra tap', items: [
    'New audio source: SoundCloud through its official API. Songs play in Spot+’s own player straight from your tap, with no YouTube box, no ads, and sound in about a third of a second, on iPhone too.',
    'Automatic tries SoundCloud first and waits for it a moment before YouTube’s player, so most songs play ad-free.',
    'Turns on once the Spot+ server has a SoundCloud app key.',
  ]},
  {version: '1.9.29', date: '2026-11-19', title: 'Spot+ for iPhone app', items: [
    'New iPhone app: SpotPlus.ipa on the GitHub releases page (ios-latest). In it, one tap on a song plays it, with no tap in the YouTube box, and music keeps playing with the screen off.',
    'Install it from a computer with Sideloadly or AltStore. With a free Apple ID it needs re-signing every 7 days.',
  ]},
  {version: '1.9.28', date: '2026-11-19', title: 'InstantPlay: the next song is ready before you ask', items: [
    'A hidden second YouTube player loads the next song in your queue (and the song you touch) ahead of time. Skipping swaps players instead of loading, and the next song starts in under a second.',
    'The YouTube player loads when the app opens, so the first song starts about twice as fast.',
    'Songs start on YouTube right away instead of waiting for the lossless servers. When a lossless server answers, Spot+ still switches to it mid-song.',
    'Blocked uploads are found in the background, before you press play.',
    'Android and computers: one tap on a song plays it. No extra tap.',
    'iPhone: Apple only lets YouTube’s player start from a tap inside it, so the first song of each session still needs one tap in the YouTube box. After that, songs start on their own.',
  ]},
  {version: '1.9.27', date: '2026-11-19', title: 'Full songs on iPhone', items: [
    'Fixed songs sitting at 0:00. Spot+ was trying shortcut links to public YouTube mirrors that are down, and waiting on each one. Automatic no longer uses them.',
    'Turned off the worker’s stream links. They only work from Cloudflare’s servers, not from phones.',
    'On iPhone, a small YouTube box now appears when it needs one tap to start. Tap ▶ in it once; after that, songs start on their own.',
    'Removed the 30-second preview button from that box.',
  ]},
  {version: '1.9.26', date: '2026-11-19', title: 'InstantPlay: full songs, faster starts, lossless upgrades', items: [
    'Fixed the main cause of 30-second clips. Many labels block their official uploads from playing outside YouTube. Spot+ now tries up to 8 uploads of the same song (music video, lyric video, live) and remembers which ones are blocked, so each blocked upload only costs time once.',
    'Fixed InstantPlay preloading a 30-second clip for the next song when the lossless servers were busy.',
    'Songs start on YouTube’s player within about a second. If a lossless server answers afterwards, Spot+ crossfades to lossless at the same spot, mid-song.',
    'The YouTube player stays loaded between songs and swaps the next one in place, so skipping starts the next song almost at once.',
    'With effects on, a song that has no effects-friendly server now plays in full without effects, instead of as a clip.',
  ]},
  {version: '1.9.25', date: '2026-11-18', title: 'Spot+ is open again', items: [
    'Maintenance is over. Everyone can open Spot+ again, with full songs and the new wallpaper search.',
  ]},
  {version: '1.9.24', date: '2026-11-18', title: 'Search every Alpha Coders wallpaper', items: [
    'Search on Background now covers all of Alpha Coders, not only the 2,670 wallpapers saved in the app. Results keep loading as you scroll.',
    'Picking a category keeps going past the saved set. Scroll to the end and more wallpapers from that category load in.',
    'The wallpaper grid loads in batches as you scroll, so the page opens fast and scrolling stays smooth.',
    'Tapping a wallpaper sets it in place. The list keeps your spot and your search results.',
    'A wallpaper you found through search stays set after you close and reopen the app.',
  ]},
  {version: '1.9.23', date: '2026-11-18', title: 'Full songs instead of 30-second previews', items: [
    'Automatic playback no longer falls back to a 30-second preview when the free audio servers are busy. If none of them answers within about 2.5 seconds, the full song plays through YouTube’s official player.',
    'When the servers have been failing, the next songs go straight to YouTube’s player, so they start almost at once. Spot+ tries the lossless servers again after 10 minutes.',
    'Audius is no longer part of Automatic. It often returned fan uploads instead of the real song. You can still pick it in Playback settings.',
    'Previews are now the last resort. They only play when effects are on or no full recording can be found.',
  ]},
  {version: '1.9.22', date: '2026-11-18', title: 'The wallpaper list takes the swipe', items: [
    'On Background, a finger on the wallpaper database moves that list. The rest of the page stays still, including while you search.',
  ]},
  {version: '1.9.21', date: '2026-11-18', title: 'Full songs from Monochrome, then a preview that actually starts', items: [
    'Automatic playback asks Monochrome first. It has the mainstream catalog, including songs the other public servers miss, and it is not the YouTube player.',
    'JioSaavn, HiFi, Audius, Invidious, and Piped still run beside it. A 30-second preview is only used after those miss, and that preview is fetched fresh so it can start.',
    'The “could not search for alternatives” message no longer appears when the public match service can still find recordings. The playback failure is shown once.',
  ]},
  {version: '1.9.20', date: '2026-11-18', title: 'Background grid scrolling, hardened maintenance gate, Deezer restoration, and Spotube-style multi-source audio', items: [
    'Turned the Background picker into a responsive visual grid (2 columns on iPhone, multi-column on desktop) whose internal catalog container scrolls independently without dragging the rest of the page, with multi-token search across all 2,670+ wallpapers.',
    'Hardened the maintenance gate with hashed owner verification (zero plaintext handle in shipped code), origin-bound signed tokens, brute-force lockout, and DOM mutation enforcement.',
    'Restored Deezer in Playback settings with iTunes AAC preview rescue and added Spotube-style full-track sources: JioSaavn (320 kbps AAC), HiFi / Monochrome Lossless, Audius, updated Piped/Invidious pools, preconnected audio hosts, and fail-fast routing for InstantPlay.',
  ]},
  {version: '1.9.19', date: '2026-11-18', title: 'Keep profile photos available when Spot+ is offline & restore original audio playback', items: [
    'Your photo chooser module is now part of the iPhone PWA offline shell, so launching Spot+ without a connection does not depend on fetching it.',
    'Restored all 2,670 wallpapers inside an independent iOS scrolling viewport, single-surface search fields, Clear theme, and background full-audio recovery while a preview plays.',
    'Automatic playback stays on real audio servers (Invidious, Piped, Audius, custom servers, and /stream) without forcing the YouTube embed, auto-starts after the first tap, and auto-advances across the queue.',
  ]},
  {version: '1.9.18', date: '2026-11-18', title: 'iPhone wallpaper scrolling, real profile photos, and full-audio recovery', items: [
    'Search fields are a single clean shape on iPhone, without a nested native input border.',
    'The complete Alpha Coders wallpaper catalog is reachable in its own scrolling list, with compact phone controls and lazy-loaded thumbnails.',
    'Clear mode exposes the wallpaper while keeping controls readable and the mini player and tab bar opaque.',
    'Use your synced Spotify photo or choose an iPhone photo stored only on this device, then switch back any time.',
    'Automatic playback now stays on real audio servers (Invidious, Piped, Audius, custom servers, and the Spot+ /stream bridge) with 30-second Deezer previews as a last resort while checking full audio in the background.',
    'Removed premature “Tap play above to start” interruptions, preserved unlocked iOS audio elements, and guaranteed queue continuation across streams, previews, repeat one/all, and Smart Radio.',
  ]},
  {version: '1.9.17', date: '2026-11-18', title: 'Search fields and the wallpaper list line up', items: [
    'Search fields, including Tell DJ what to play, no longer show a box inside the field.',
    'The wallpaper database scrolls on its own. The rest of the page stays still, and the full wallpaper library is back.',
    'Clear is still in Appearance, next to Light, Dark, and Auto.',
  ]},
  {version: '1.9.16', date: '2026-11-18', title: 'A clearer Clear theme, and a wallpaper grid that scrolls', items: [
    'Clear keeps the wallpaper visible. Panels, the player, and the tab bar stay readable instead of showing the page through them.',
    'The wallpaper picker is a grid, and only that grid scrolls.',
  ]},
  {version: '1.9.15', date: '2026-11-18', title: 'Your real Spotify photo, and a photo you choose', items: [
    'A connected Spotify account uses that account’s profile photo.',
    'Change photo on your profile or in Settings. Use Spotify photo puts the account picture back.',
  ]},
  {version: '1.9.14', date: '2026-11-18', title: 'Clear theme and a wallpaper list that stays put', items: [
    'The wallpaper list is the only thing that scrolls on the background screen. It no longer drags the rest of the app.',
    'Clear sits with Light, Dark, and Auto. It makes the app transparent over your wallpaper. The full player stays solid.',
    'The background screen keeps a small crop preview, and search and categories stay at the top of the list.',
  ]},
  {version: '1.9.13', date: '2026-11-18', title: 'Show sharp backgrounds and a searchable wallpaper library', items: [
    'Fixed premature 30-second previews cutting off full-track playback: Spot+ now exhausts full-length alternative streams and YouTube failover before falling back to catalog previews.',
    'Fixed double playback error alerts and CORS failures on preview fallback by binding error/rejection handling per media attempt and clearing crossorigin when needed.',
    'Hardened Cloudflare /stream extraction with clean mirror headers, IOS client fallback, companion AAC fallback, and automatic circuit-breaker cooldowns.',
    'Restored full adaptive InstantPlay memory (L1 LRU + IndexedDB), pause warm retention, non-resetting stall recovery, Web Audio uncaptured spare safety, and scoped service worker caching.',
  ]},
  {version: '1.9.12', date: '2026-11-18', title: 'Cleaner playback errors & preview fixes', items: [
    'Fixed playback errors showing duplicate notifications when an audio source fails.',
    'Fixed 30-second catalog previews failing when Web Audio effects were enabled.',
  ]},
  {version: '1.9.11', date: '2026-11-18', title: 'App & library backgrounds', items: [
    'Added Background studio (Settings › Appearance › Background) with 4K-class curated wallpapers and custom image uploads with drag-to-crop.',
  ]},
  {version: '1.9.10', date: '2026-11-18', title: 'Smooth next-track buffering', items: [
    'Adjusted warm-buffer thresholds and stall timers to eliminate audio glitches during track starts and transitions.',
  ]},
  {version: '1.9.9', date: '2026-11-18', title: 'Faster direct links & pause memory', items: [
    'Direct mirror streams and AAC mobile selection start playback faster and keep paused songs warm for 90 seconds.',
  ]},
  {version: '1.9.8', date: '2026-11-18', title: 'Cloudflare audio stream bridge', items: [
    'Added /stream extraction endpoint on the Spot+ Cloudflare worker to speed up full-track resolution.',
  ]},
  {version: '1.9.7', date: '2026-11-17', title: 'InstantPlay playback engine', items: [
    'Faster song starts and switching: non-blocking L1/IndexedDB audio memory, preconnected bridge/audio hosts, and dual-player next-track buffering with skip-velocity protection.',
    'Smarter audio server routing: reliability + latency scoring with exponential-backoff circuit breakers avoids dead or flaky servers automatically.',
    'Better stability on cellular & iPhone: adaptive buffer targets, buffered-range seeking, accurate stall recovery, and HTTP Range (206) support for cached offline audio.',
  ]},
  {version: '1.9.6', date: '2026-11-17', title: 'Tracks play reliably again', items: [
    'Fixed songs getting stuck on “Finding audio…” when public Piped and Invidious audio servers are down or rate-limited.',
    'Songs now fail over quickly past dead servers, play the full track via Spot+’s embedded YouTube player, and fall back to a 30-second catalog preview if needed.',
    'Added mobile autoplay prompt support so phones/iOS let you tap Play immediately instead of hanging.',
  ]},
  {version: '1.9.5', date: '2026-11-17', title: 'Podcasts fixed, faster song starts', items: [
    'Podcasts work again: top shows and podcast search now use two public directories with automatic fallback, so shows load even if one directory is down.',
    'Songs load faster: dead or blocked audio servers are skipped right away instead of retrying, more servers are checked in parallel, and stalled streams switch sooner.',
  ]},
  {version: '1.9.4', date: '2026-11-16', title: 'More songs play, easy updates', items: [
    'Songs from your Spotify playlists that still couldn’t be found get a second try, using the music catalog’s spelling of the artist (great for local and regional artists).',
    'New “Check for updates” button in Settings › What’s new. Spot+ also checks for updates every time you open it.',
  ]},
  {version: '1.9.3', date: '2026-11-16', title: 'Songs with several artists play again', items: [
    'Fixed “No audio server answered” for songs credited to several artists (like “Jala, Buba Corelli”): any of the artists now counts when finding the recording.',
    'Collab titles like “Artist A x Artist B - Song” are no longer mistaken for mashups.',
  ]},
  {version: '1.9.2', date: '2026-11-16', title: 'Right song, smooth sound', items: [
    'Fixed songs sometimes playing a mashup or a different recording: mashups, medleys and “song x song” blends are no longer accepted, and every song is re-matched once.',
    'Fixed choppy audio: if an audio server can’t keep up, Spot+ switches to another one mid-song and stops using that server for fast starts.',
    'With effects off, sound no longer goes through the effects at all, so nothing changes the original.',
  ]},
  {version: '1.9.1', date: '2026-11-16', title: 'Developer profile fix', items: ['The “Made by” section now loads the developer’s Discord picture reliably.']},
  {version: '1.9.0', date: '2026-11-16', title: 'Faster, sharper loops for every song', items: [
    'Loops load much faster: one shared, cached search finds the official music video, which then plays straight from an audio server that works for you.',
    'The next song’s loop is found while the current one plays, so it starts instantly.',
    'Music-video loops are cropped tighter to fill the screen and hide black bars, in up to 1080p on fast connections.',
    'Loops last 10 seconds and come from about a third of the way in, past the intro and near the first chorus.',
    'Every song now has visuals: when there’s no loop, the album art fills the screen and slowly drifts.',
  ]},
  {version: '1.8.1', date: '2026-11-16', title: 'Even faster song starts', items: [
    'Songs start right away when Spot+ already knows the recording: it plays straight from the last audio server that worked for you, instead of asking a server for the audio links first.',
    'If that server is slow, Spot+ moves on after 3.5 seconds instead of 6.',
    'On computers, hovering over a song starts finding it before you click.',
  ]},
  {version: '1.8.0', date: '2026-11-16', title: 'Podcasts and audiobooks', items: [
    'Podcasts: browse the top shows or search any public podcast, follow shows, and play episodes right in Spot+.',
    'Audiobooks: thousands of free classic books read by LibriVox volunteers, from Sherlock Holmes to The Art of War.',
    'Spot+ remembers where you stopped in every episode and chapter, with a Continue listening row.',
    'Skip back 15 seconds or forward 30 in Now Playing, and episode notes in the Lyrics tab.',
    'Shows that are only on Spotify, and Spotify’s paid audiobooks, can’t be played outside Spotify.',
  ]},
  {version: '1.7.0', date: '2026-11-16', title: 'Playlist generator', items: [
    'New playlist generator (Create › Generate a playlist): start from your taste, artists, songs or genres, pick vibes, then tune familiar ↔ new, deep cuts ↔ big hits, length, songs per artist, order and clean-only. Preview it, regenerate, play or save.',
    'The full changelog is now in Settings.',
    'New “Made by” section in Settings with the developer’s live Discord profile and a link to the Spot+ Discord.',
  ]},
  {version: '1.6.1', date: '2026-11-16', title: 'Bigger launch logo', items: ['The Spot+ logo on the launch screen is a bit bigger.']},
  {version: '1.6.0', date: '2026-11-16', title: 'Daily Mixes, device sync, sing-along and more', items: [
    'Daily Mixes: up to 6 fresh mixes every day on Home, built from what you play, like and skip.',
    'Smart Radio: when your queue ends, music keeps going with similar songs. Skips teach it what you don’t want.',
    'Link your devices (Settings › Your devices): scan a code and your likes and playlists stay the same on your phone and computer. Encrypted, no account.',
    'Edit playlists together: tap the share button on a playlist, send the link, and everyone can add and remove songs live.',
    'Sing-along: tap Sing along in Lyrics to turn the vocals down and follow the words as they fill in. There’s also a Vocal remover slider in ✨ effects.',
    'AutoMix (Settings › Playback): songs blend into each other like a DJ set. Not available on iPhone and iPad.',
  ]},
  {version: '1.5.1', date: '2026-11-16', title: 'Cleaner launch screen', items: ['The launch screen now shows just the Spot+ logo.']},
  {version: '1.5.0', date: '2026-11-16', title: 'Live counters', items: [
    'See how many people are listening to Spot+ right now, and how many have installed it, live on Home and the download page.',
    'Counts are anonymous: each device is a random code, nothing about you or your music is sent.',
  ]},
  {version: '1.4.0', date: '2026-11-16', title: 'Download playlists, smoother effects', items: [
    'Download whole playlists and Liked Songs with one tap, just like Spotify. The button fills up as it goes, turns green when done, and tapping it again stops or removes the download.',
    'Downloaded playlists stay downloaded: songs you add later download by themselves.',
    'Downloads run 3 songs at a time and prefer audio servers that allow downloading.',
    'Sound effects respond instantly: reverb rooms are built ahead of time and crossfade, speed changes glide, and the panel no longer redraws while you drag.',
    'Turning effects on no longer restarts the song when the audio server is already known to support them.',
    'The launch screen stays up a little longer.',
    'New “What’s new” screen after every update.',
  ]},
  {version: '1.3.1', date: '2026-11-16', title: 'Effects and lock screen fixes', items: [
    'Songs no longer fail or keep pausing with effects on. Songs whose audio server can’t do effects play normally instead.',
    'Lock-screen play no longer flashes an old song, and resuming after a long pause refreshes an expired audio link.',
  ]},
  {version: '1.3.0', date: '2026-11-16', title: 'Sound effects', items: [
    'New ✨ button in Now Playing: Slowed + Reverb, Nightcore, 8D Audio, Lo-fi, Bass Boost and more.',
    'Live speed, pitch, reverb (4 rooms), bass, 8D and lo-fi controls.',
  ]},
  {version: '1.2.0', date: '2026-11-16', title: 'Speed patch v2', items: [
    'Songs start much faster: a shared, cached song lookup means most songs need one server trip instead of two.',
    'Spot+ learns which audio servers are fastest for you and skips slow ones sooner.',
    'Recently played songs start instantly, even after reopening the app.',
  ]},
  {version: '1.1.0', date: '2026-11-16', title: 'Fixes', items: [
    'Music no longer keeps playing after you pause or close the app.',
    'The Update button on the new-version message works.',
  ]},
  {version: '1.0.0', date: '2026-11-16', title: 'Spot+ launch', items: ['First public release.']},
];
export const APP_VERSION = CHANGELOG[0].version;
const SEEN = 'spotplus.seenVersion';
const newer = (a, b) => { const x = a.split('.').map(Number), y = b.split('.').map(Number); for (let i = 0; i < 3; i++) if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0); return false; };
/** Releases this person hasn't seen yet. First-time users see nothing (they get the welcome tour instead). */
export function unseen(storage = globalThis.localStorage) {
  let seen = null; try { seen = storage.getItem(SEEN); } catch { /* storage blocked */ }
  // Existing users from before this screen existed: show just the latest release once.
  if (!seen) { let returning = false; try { returning = !!storage.getItem('spotplus.onboarded.v2'); } catch { /* blocked */ } return returning ? CHANGELOG.slice(0, 1) : []; }
  return CHANGELOG.filter(entry => newer(entry.version, seen)).slice(0, 3);
}
export function markSeen(storage = globalThis.localStorage) { try { storage.setItem(SEEN, APP_VERSION); } catch { /* storage blocked */ } }
