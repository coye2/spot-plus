// ui-engine.js — Centralized Interface Manager & Design Token Controller.
// Switches cleanly between Original Spot+ and Spot+ UI without page reload,
// without reinitializing the audio player, and without interrupting playback.

export const UI_GROUP_ORDER = Object.freeze([
  { id: 'spotplus', title: 'Spot+' },
  { id: 'studio', title: 'Studio' },
  { id: 'classic', title: 'Classic' },
  { id: 'retro', title: 'Retro' },
  { id: 'modern', title: 'Modern' },
]);

const CLASSIC_IDS = ['vinyl', 'neon', 'minimal', 'amp', 'pocket', 'tape', 'aero', 'glass', 'stream', 'hifi', 'wave', 'pulse', 'atlas', 'radio', 'jukebox', 'media'];

const BASE_STYLES = {
  orbit: { id: 'orbit', name: 'Orbit', collection: 'Studio', tagline: 'A circular cover with twin orbital rings and centered controls.', swatch: '#84edce' },
  folio: { id: 'folio', name: 'Folio', collection: 'Studio', tagline: 'A linen gallery mat with a serif caption and a signed edge.', swatch: '#ffbe90' },
  relay: { id: 'relay', name: 'Relay', collection: 'Studio', tagline: 'A side-mounted play key beside the song title.', swatch: '#b7ee62' },
  prism: { id: 'prism', name: 'Prism', collection: 'Studio', tagline: 'A faceted sleeve with beveled controls and an iridescent edge.', swatch: '#b6abff' },
  ticket: { id: 'ticket', name: 'Ticket', collection: 'Studio', tagline: 'A perforated concert stub with a barcode and printed track details.', swatch: '#ffb456' },
  sonar: { id: 'sonar', name: 'Sonar', collection: 'Studio', tagline: 'A radar display with a round porthole and instrument keys.', swatch: '#64eaff' },
  stack: { id: 'stack', name: 'Stack', collection: 'Studio', tagline: 'Layered album sleeves with offset shadows and a pill-shaped dock.', swatch: '#ff91ba' },
  column: { id: 'column', name: 'Column', collection: 'Studio', tagline: 'An oversized headline above the artwork and a ruled track list.', swatch: '#ff947f' },
  vista: { id: 'vista', name: 'Vista', collection: 'Studio', tagline: 'A panoramic cover framed by a soft horizon and floating controls.', swatch: '#92c5ff' },
  keypad: { id: 'keypad', name: 'Keypad', collection: 'Studio', tagline: 'A tactile grid of transport keys with an inset display.', swatch: '#ffdf75' },
  original: {
    id: 'original',
    name: 'Original Spot+',
    tagline: 'Classic Spot+ workspace, navigation, and player.',
  },
  spotplus: {
    id: 'spotplus',
    name: 'Spot+ UI',
    tagline: 'Liquid Glass surfaces, floating navigation, and immersive Apple Music-inspired player.',
  },
  vinyl: { id: 'vinyl', name: 'Vinyl', tagline: 'Paper sleeves, warm tones, and a spinning record.' },
  neon: { id: 'neon', name: 'Neon', tagline: 'Bold type and bright lights tuned to your cover art.' },
  minimal: { id: 'minimal', name: 'Minimal', tagline: 'Roomy lists, clean lines, and larger controls.' },
  amp: { id: 'amp', name: 'Amp', tagline: 'A late-’90s desktop player: brushed steel, a green LCD and bevelled buttons.' },
  pocket: { id: 'pocket', name: 'Pocket', tagline: 'A 2000s pocket player: a bright little screen and a round control wheel.', swatch: '#d5d8de' },
  'pocket-oledgreen': { id: 'pocket-oledgreen', name: 'Pocket Glass · Neon Green', tagline: 'AMOLED black with a luminous glass wheel and neon green accents.', skin: 'pocket', color: 'oledgreen', glass: true, swatch: '#59ff78' },
  'pocket-oledblack': { id: 'pocket-oledblack', name: 'Pocket Glass · Black', tagline: 'AMOLED black with a luminous glass wheel and silver accents.', skin: 'pocket', color: 'oledblack', glass: true, swatch: '#f1f4fa' },
  'pocket-oledice': { id: 'pocket-oledice', name: 'Pocket Glass · Ice Blue', tagline: 'AMOLED black with a luminous glass wheel and ice blue accents.', skin: 'pocket', color: 'oledice', glass: true, swatch: '#50eaff' },
  'pocket-oledblue': { id: 'pocket-oledblue', name: 'Pocket Glass · Blue', tagline: 'AMOLED black with a luminous glass wheel and blue accents.', skin: 'pocket', color: 'oledblue', glass: true, swatch: '#7daaff' },
  'pocket-oledviolet': { id: 'pocket-oledviolet', name: 'Pocket Glass · Violet', tagline: 'AMOLED black with a luminous glass wheel and violet accents.', skin: 'pocket', color: 'oledviolet', glass: true, swatch: '#c49aff' },
  'pocket-oledpink': { id: 'pocket-oledpink', name: 'Pocket Glass · Hot Pink', tagline: 'AMOLED black with a luminous glass wheel and hot pink accents.', skin: 'pocket', color: 'oledpink', glass: true, swatch: '#ff76c6' },
  'pocket-oledred': { id: 'pocket-oledred', name: 'Pocket Glass · Cherry', tagline: 'AMOLED black with a luminous glass wheel and cherry accents.', skin: 'pocket', color: 'oledred', glass: true, swatch: '#ff626d' },
  'pocket-oledamber': { id: 'pocket-oledamber', name: 'Pocket Glass · Amber', tagline: 'AMOLED black with a luminous glass wheel and amber accents.', skin: 'pocket', color: 'oledamber', glass: true, swatch: '#ffbb45' },
  'pocket-noir': { id: 'pocket-noir', name: 'Pocket Noir', tagline: 'Matte black Pocket shell with a crimson control wheel.', skin: 'pocket', color: 'noir', swatch: 'linear-gradient(135deg, #1c1d22 50%, #bf222e 50%)' },
  'pocket-cobalt': { id: 'pocket-cobalt', name: 'Pocket Cobalt', tagline: 'The Pocket wheel and little screen, in cobalt.', skin: 'pocket', color: 'cobalt', swatch: '#3754c4' },
  'pocket-blue': { id: 'pocket-blue', name: 'Pocket Blue', tagline: 'The Pocket wheel and little screen, in blue.', skin: 'pocket', color: 'blue', swatch: '#3b78c4' },
  'pocket-teal': { id: 'pocket-teal', name: 'Pocket Teal', tagline: 'The Pocket wheel and little screen, in teal.', skin: 'pocket', color: 'teal', swatch: '#2298a0' },
  'pocket-green': { id: 'pocket-green', name: 'Pocket Green', tagline: 'The Pocket wheel and little screen, in green.', skin: 'pocket', color: 'green', swatch: '#2f8f5a' },
  'pocket-lime': { id: 'pocket-lime', name: 'Pocket Lime', tagline: 'The Pocket wheel and little screen, in lime.', skin: 'pocket', color: 'lime', swatch: '#64a224' },
  'pocket-yellow': { id: 'pocket-yellow', name: 'Pocket Yellow', tagline: 'The Pocket wheel and little screen, in yellow.', skin: 'pocket', color: 'yellow', swatch: '#e6c232' },
  'pocket-gold': { id: 'pocket-gold', name: 'Pocket Gold', tagline: 'The Pocket wheel and little screen, in gold.', skin: 'pocket', color: 'gold', swatch: '#e0b45a' },
  'pocket-orange': { id: 'pocket-orange', name: 'Pocket Orange', tagline: 'The Pocket wheel and little screen, in orange.', skin: 'pocket', color: 'orange', swatch: '#de6824' },
  'pocket-coral': { id: 'pocket-coral', name: 'Pocket Coral', tagline: 'The Pocket wheel and little screen, in coral.', skin: 'pocket', color: 'coral', swatch: '#dc5d4c' },
  'pocket-red': { id: 'pocket-red', name: 'Pocket Red', tagline: 'The Pocket wheel and little screen, in red.', skin: 'pocket', color: 'red', swatch: '#d24a4e' },
  'pocket-pink': { id: 'pocket-pink', name: 'Pocket Pink', tagline: 'The Pocket wheel and little screen, in pink.', skin: 'pocket', color: 'pink', swatch: '#b84d78' },
  'pocket-rose': { id: 'pocket-rose', name: 'Pocket Rose Gold', tagline: 'The Pocket wheel and little screen, in rose gold.', skin: 'pocket', color: 'rose', swatch: '#dba4a6' },
  'pocket-purple': { id: 'pocket-purple', name: 'Pocket Purple', tagline: 'The Pocket wheel and little screen, in purple.', skin: 'pocket', color: 'purple', swatch: '#7a56c4' },
  tape: { id: 'tape', name: 'Tape', tagline: 'A ’70s cassette deck: tape label in marker, reels and chunky keys.' },
  aero: { id: 'aero', name: 'Aero', tagline: 'Y2K glossy glass: sky gradients, aqua orb buttons and reflections.' },
  glass: { id: 'glass', name: 'Glass', tagline: 'The cover’s colors blurred behind everything, a big rounded cover and clean white controls.' },
  stream: { id: 'stream', name: 'Stream', tagline: 'Near-black with pill chips, a white round play button and the song’s color fading in from the top.' },
  hifi: { id: 'hifi', name: 'Hi-Fi', tagline: 'Pure black, square covers, hairlines and one cool cyan accent.' },
  wave: { id: 'wave', name: 'Wave', tagline: 'Scrub a waveform instead of a bar, with a warm orange accent.', swatch: '#ff6a1a' },
  'wave-oledgreen': { id: 'wave-oledgreen', name: 'Wave Glass · Neon Green', skin: 'wave', color: 'oledgreen', swatch: '#59ff78', glass: true },
  'wave-oledblack': { id: 'wave-oledblack', name: 'Wave Glass · Black', skin: 'wave', color: 'oledblack', swatch: '#f1f4fa', glass: true },
  'wave-oledice': { id: 'wave-oledice', name: 'Wave Glass · Ice Blue', skin: 'wave', color: 'oledice', swatch: '#50eaff', glass: true },
  'wave-oledblue': { id: 'wave-oledblue', name: 'Wave Glass · Blue', skin: 'wave', color: 'oledblue', swatch: '#7daaff', glass: true },
  'wave-oledviolet': { id: 'wave-oledviolet', name: 'Wave Glass · Violet', skin: 'wave', color: 'oledviolet', swatch: '#c49aff', glass: true },
  'wave-oledpink': { id: 'wave-oledpink', name: 'Wave Glass · Hot Pink', skin: 'wave', color: 'oledpink', swatch: '#ff76c6', glass: true },
  'wave-oledred': { id: 'wave-oledred', name: 'Wave Glass · Cherry', skin: 'wave', color: 'oledred', swatch: '#ff626d', glass: true },
  'wave-oledamber': { id: 'wave-oledamber', name: 'Wave Glass · Amber', skin: 'wave', color: 'oledamber', swatch: '#ffbb45', glass: true },
  'wave-mint': { id: 'wave-mint', name: 'Wave Mint', skin: 'wave', color: 'mint', swatch: '#65e6ba' },
  'wave-ocean': { id: 'wave-ocean', name: 'Wave Ocean', skin: 'wave', color: 'ocean', swatch: '#64baff' },
  'wave-iris': { id: 'wave-iris', name: 'Wave Iris', skin: 'wave', color: 'iris', swatch: '#c8a5ff' },
  'wave-berry': { id: 'wave-berry', name: 'Wave Berry', skin: 'wave', color: 'berry', swatch: '#ff8bc5' },
  'wave-coral': { id: 'wave-coral', name: 'Wave Coral', skin: 'wave', color: 'coral', swatch: '#ff927e' },
  'wave-gold': { id: 'wave-gold', name: 'Wave Gold', skin: 'wave', color: 'gold', swatch: '#ffcd58' },
  'wave-slate': { id: 'wave-slate', name: 'Wave Slate', skin: 'wave', color: 'slate', swatch: '#bbcee6' },
  pulse: { id: 'pulse', name: 'Pulse', tagline: 'Violet-black, rounded, with a little dancing equalizer on the song that’s playing.' },
  atlas: { id: 'atlas', name: 'Atlas', tagline: 'Deep navy, a bright cyan accent and the song’s color pooled under the cover.' },
  radio: { id: 'radio', name: 'Radio', tagline: 'A calm blue gradient, soft rounded controls, made for letting a station play.' },
  jukebox: { id: 'jukebox', name: 'Jukebox', tagline: 'A 2000s desktop music library: brushed metal, a grey status display and blue striped lists.' },
  media: { id: 'media', name: 'Media', tagline: 'A 2000s desktop media player: glossy black and blue with a glowing round play button.' },
  carry: { id: 'carry', name: 'Carry', tagline: 'A portable cassette player: a small window, metal keys and spinning reels.', collection: 'Retro', swatch: '#2c3036' },
  'carry-silver': { id: 'carry-silver', name: 'Carry Silver', tagline: 'Carry in brushed silver.', skin: 'carry', color: 'silver', collection: 'Retro', swatch: '#d5d8de' },
  'carry-blue': { id: 'carry-blue', name: 'Carry Blue', tagline: 'Carry in blue plastic.', skin: 'carry', color: 'blue', collection: 'Retro', swatch: '#2f6fed' },
  'carry-red': { id: 'carry-red', name: 'Carry Red', tagline: 'Carry in red plastic.', skin: 'carry', color: 'red', collection: 'Retro', swatch: '#c4383c' },
  'carry-clear': { id: 'carry-clear', name: 'Carry Clear', tagline: 'Carry in translucent plastic.', skin: 'carry', color: 'clear', collection: 'Retro', swatch: '#8ec9d6' },
  disc: { id: 'disc', name: 'Disc', tagline: 'A portable CD player: a round disc, a clear lid and a little readout.', collection: 'Retro', swatch: '#c5c9d1' },
  'disc-ice': { id: 'disc-ice', name: 'Disc Ice', tagline: 'Disc in translucent blue.', skin: 'disc', color: 'ice', collection: 'Retro', swatch: '#7ec8e3' },
  'disc-black': { id: 'disc-black', name: 'Disc Black', tagline: 'Disc in black.', skin: 'disc', color: 'black', collection: 'Retro', swatch: '#1c1c1c' },
  'disc-white': { id: 'disc-white', name: 'Disc White', tagline: 'Disc in white.', skin: 'disc', color: 'white', collection: 'Retro', swatch: '#f4f5f7' },
  poster: { id: 'poster', name: 'Poster', tagline: 'Huge type, full-bleed art and almost no chrome.', collection: 'Retro', swatch: '#141414' },
  'poster-light': { id: 'poster-light', name: 'Poster Light', tagline: 'Poster on warm paper.', skin: 'poster', color: 'light', collection: 'Retro', swatch: '#f6f1e7' },
  'poster-olive': { id: 'poster-olive', name: 'Poster Olive', tagline: 'Poster in olive.', skin: 'poster', color: 'olive', collection: 'Retro', swatch: '#6d7348' },
  stick: { id: 'stick', name: 'Stick', tagline: 'A tall colorful player: the art fills the body and a small wheel sits under it.', collection: 'Retro', swatch: '#c0c4cc' },
  'stick-black': { id: 'stick-black', name: 'Stick Black', tagline: 'Stick in matte black metal.', skin: 'stick', color: 'black', collection: 'Retro', swatch: '#24272e' },
  'stick-indigo': { id: 'stick-indigo', name: 'Stick Indigo', tagline: 'Stick in indigo metal.', skin: 'stick', color: 'indigo', collection: 'Retro', swatch: '#4d62d4' },
  'stick-blue': { id: 'stick-blue', name: 'Stick Blue', tagline: 'Stick in blue metal.', skin: 'stick', color: 'blue', collection: 'Retro', swatch: '#3a7bd5' },
  'stick-teal': { id: 'stick-teal', name: 'Stick Teal', tagline: 'Stick in teal metal.', skin: 'stick', color: 'teal', collection: 'Retro', swatch: '#229ea6' },
  'stick-green': { id: 'stick-green', name: 'Stick Green', tagline: 'Stick in green metal.', skin: 'stick', color: 'green', collection: 'Retro', swatch: '#2f9e6b' },
  'stick-lime': { id: 'stick-lime', name: 'Stick Lime', tagline: 'Stick in lime metal.', skin: 'stick', color: 'lime', collection: 'Retro', swatch: '#68a82e' },
  'stick-gold': { id: 'stick-gold', name: 'Stick Gold', tagline: 'Stick in gold metal.', skin: 'stick', color: 'gold', collection: 'Retro', swatch: '#cfa034' },
  'stick-orange': { id: 'stick-orange', name: 'Stick Orange', tagline: 'Stick in orange metal.', skin: 'stick', color: 'orange', collection: 'Retro', swatch: '#e06828' },
  'stick-copper': { id: 'stick-copper', name: 'Stick Copper', tagline: 'Stick in copper metal.', skin: 'stick', color: 'copper', collection: 'Retro', swatch: '#bd6c46' },
  'stick-coral': { id: 'stick-coral', name: 'Stick Coral', tagline: 'Stick in coral metal.', skin: 'stick', color: 'coral', collection: 'Retro', swatch: '#db5f52' },
  'stick-red': { id: 'stick-red', name: 'Stick Red', tagline: 'Stick in red metal.', skin: 'stick', color: 'red', collection: 'Retro', swatch: '#d63b42' },
  'stick-pink': { id: 'stick-pink', name: 'Stick Pink', tagline: 'Stick in pink metal.', skin: 'stick', color: 'pink', collection: 'Retro', swatch: '#d45384' },
  'stick-purple': { id: 'stick-purple', name: 'Stick Purple', tagline: 'Stick in purple metal.', skin: 'stick', color: 'purple', collection: 'Retro', swatch: '#8554d1' },
  mono: { id: 'mono', name: 'Mono', tagline: 'A first-generation player: a monochrome screen and a click wheel.', collection: 'Retro', swatch: '#e6e2d6' },
  'mono-black': { id: 'mono-black', name: 'Mono Black', tagline: 'Mono in a black case.', skin: 'mono', color: 'black', collection: 'Retro', swatch: '#161616' },
  cartridge: { id: 'cartridge', name: 'Cartridge', tagline: 'A compact metal player with a small readout and a sliding cartridge.', collection: 'Retro', swatch: '#c8ccd2' },
  'cartridge-champagne': { id: 'cartridge-champagne', name: 'Cartridge Champagne', tagline: 'Cartridge in champagne metal.', skin: 'cartridge', color: 'champagne', collection: 'Retro', swatch: '#e6d3b0' },
  'cartridge-blue': { id: 'cartridge-blue', name: 'Cartridge Blue', tagline: 'Cartridge in blue metal.', skin: 'cartridge', color: 'blue', collection: 'Retro', swatch: '#3d5c8a' },
  'cartridge-black': { id: 'cartridge-black', name: 'Cartridge Black', tagline: 'Cartridge in black.', skin: 'cartridge', color: 'black', collection: 'Retro', swatch: '#1a1c20' },
  tile: { id: 'tile', name: 'Tile', tagline: 'Big type, square tiles and a pivot bar.', collection: 'Modern', swatch: '#12141a' },
  cross: { id: 'cross', name: 'Cross', tagline: 'Move across categories, then down through the music.', collection: 'Modern', swatch: '#10243f' },
  tonal: { id: 'tonal', name: 'Tonal', tagline: 'Tonal surfaces and one expressive corner, tinted by your accent.', collection: 'Modern', swatch: '#6d4aff' },
  glyph: { id: 'glyph', name: 'Glyph', tagline: 'Dot-matrix titles, one red mark and quiet space. Body text stays readable.', collection: 'Modern', swatch: '#0e0e0e' },
  float: { id: 'float', name: 'Float', tagline: 'Floating controls over the cover. Solid panels when blur is unavailable.', collection: 'Modern', swatch: '#243044' },
  journal: { id: 'journal', name: 'Journal', tagline: 'A music magazine: serif headlines, big photos and quiet pages.', collection: 'Modern', swatch: '#f7f4ee' },
  desk: { id: 'desk', name: 'Desk', tagline: 'A workstation: hairline panels and precise type. Meters are the live visualizer, not a drawing.', collection: 'Modern', swatch: '#1b1e24' },
  bloom: { id: 'bloom', name: 'Bloom', tagline: 'Soft type and organic covers, still a music app.', collection: 'Modern', swatch: '#f3d7cf' },
  bitmap: { id: 'bitmap', name: 'Bitmap', tagline: 'Crisp pixels and a bitmap menu. Album art stays photographic.', collection: 'Modern', swatch: '#14301c' },
  'bitmap-amber': { id: 'bitmap-amber', name: 'Bitmap Amber', tagline: 'Bitmap in amber.', skin: 'bitmap', color: 'amber', collection: 'Modern', swatch: '#e0a040' },
  'bitmap-ice': { id: 'bitmap-ice', name: 'Bitmap Ice', tagline: 'Bitmap in ice blue.', skin: 'bitmap', color: 'ice', collection: 'Modern', swatch: '#7ee0ff' },
  deck: { id: 'deck', name: 'Deck', tagline: 'A club DJ deck: your cover spins in the jog wheel, with LCD readouts.', collection: 'Modern', swatch: '#ff5a1f' },
  pivot: { id: 'pivot', name: 'Pivot', tagline: 'Huge lowercase type that runs off the screen, flat black and one bright color.', collection: 'Modern', swatch: '#ff2a93' },
  terminal: { id: 'terminal', name: 'Terminal', tagline: 'A green phosphor screen: monospace type, scanlines and a blinking cursor.', collection: 'Modern', swatch: '#7dff8f' },
  polaroid: { id: 'polaroid', name: 'Polaroid', tagline: 'An instant photo on warm paper, captioned by hand.', collection: 'Modern', swatch: '#efe6d8' },
  paper: { id: 'paper', name: 'Paper', tagline: 'A paper screen: high contrast, almost no motion, light on a battery.', collection: 'Modern', swatch: '#f4f1ea' },
  'paper-black': { id: 'paper-black', name: 'Paper Black', tagline: 'Paper in black ink.', skin: 'paper', color: 'black', collection: 'Modern', swatch: '#111111' },
  'paper-warm': { id: 'paper-warm', name: 'Paper Warm', tagline: 'Paper on warm stock.', skin: 'paper', color: 'warm', collection: 'Modern', swatch: '#f3e6d0' },
};
/* 5.7: twelve colors for every layout that doesn't already come in a range of finishes. Each recolors the layout's own
   accent (its --mark, or --signal on Studio layouts), with a deeper shade on light paper and readable text on top. */
export const TINTS = Object.freeze([
  {id: 'mint', name: 'Mint', hex: '#4fe3a8', day: '#007a52'}, {id: 'ocean', name: 'Ocean', hex: '#4cc2ff', day: '#00628f'},
  {id: 'cobalt', name: 'Cobalt', hex: '#7c95ff', day: '#2f45c4'}, {id: 'iris', name: 'Iris', hex: '#a596ff', day: '#5a43c9'},
  {id: 'violet', name: 'Violet', hex: '#c77dff', day: '#7b2ab8'}, {id: 'berry', name: 'Berry', hex: '#ff5fa2', day: '#b0125b'},
  {id: 'coral', name: 'Coral', hex: '#ff7f66', day: '#b5361d'}, {id: 'amber', name: 'Amber', hex: '#ffb547', day: '#8f5400'},
  {id: 'lemon', name: 'Lemon', hex: '#f3e25d', day: '#6e6200'}, {id: 'lime', name: 'Lime', hex: '#b4ec51', day: '#4d7300'},
  {id: 'ice', name: 'Ice', hex: '#c7ecff', day: '#2f6b8a'}, {id: 'red', name: 'Red', hex: '#ff5a5a', day: '#b3121b'},
]);
/** Layouts that keep their own range of finishes, or follow the app theme's color instead. */
const OWN_COLORS = ['original', 'spotplus', 'pocket', 'wave', 'stick'];
/** Layouts printed on light paper: their accent is the deeper shade in every mode. */
export const LIGHT_LAYOUTS = Object.freeze(['aero', 'jukebox', 'cartridge', 'disc', 'mono', 'bloom', 'journal', 'paper', 'polaroid']);
const tinted = {...BASE_STYLES};
for (const base of Object.values(BASE_STYLES)) {
  if (base.skin || base.color || OWN_COLORS.includes(base.id)) continue;
  for (const t of TINTS) {
    const id = `${base.id}-t-${t.id}`;
    tinted[id] = {id, name: `${base.name} ${t.name}`, tagline: `${base.name} in ${t.name.toLowerCase()}.`, skin: base.id, color: `t-${t.id}`, tint: t,
      ...(base.collection ? {collection: base.collection} : {}), swatch: LIGHT_LAYOUTS.includes(base.id) ? t.day : t.hex};
  }
}
export const UI_STYLES = Object.freeze(tinted);

export const PLAYER_BACKGROUNDS = Object.freeze([
  { id: 'fluid', label: 'Fluid Art', desc: 'Slowly drifting blurred album artwork colors.' },
  { id: 'still', label: 'Blurred Art', desc: 'Calm frosted artwork backdrop.' },
  { id: 'loops', label: 'Animated Loops', desc: 'Canvas & music video loops over Fluid Art.' },
  { id: 'visualizer', label: 'Visualizer', desc: 'Audio-reactive spectrum hills over artwork.' },
  { id: 'solid', label: 'Solid / AMOLED', desc: 'Clean high-contrast solid surface.' },
]);

export const FONT_PAIRINGS = Object.freeze([
  { id: 'system', label: 'System SF / Inter', stack: '"Inter", -apple-system, BlinkMacSystemFont, "SF Pro Display", "Segoe UI", system-ui, sans-serif' },
  { id: 'rounded', label: 'Soft Rounded', stack: 'ui-rounded, "SF Pro Rounded", "Inter", -apple-system, system-ui, sans-serif' },
  { id: 'editorial', label: 'Editorial Serif', stack: '"New York", ui-serif, Georgia, Cambria, serif' },
  { id: 'geometric', label: 'Clean Geometric', stack: '"Avenir Next", "Avenir", "Inter", -apple-system, sans-serif' },
  { id: 'mono', label: 'Studio Mono', stack: 'ui-monospace, "SF Mono", Menlo, Consolas, monospace' },
]);

export const ANIMATION_LEVELS = Object.freeze(['full', 'subtle', 'reduced']);
export const LYRICS_SIZES = Object.freeze(['small', 'medium', 'large', 'xlarge']);
export const VISUALIZER_MODES = Object.freeze([
  { id: 'off', label: 'Off', desc: 'No live spectrum rendering.' },
  { id: 'hills', label: 'Fluid Hills', desc: 'Soft dual spectrum hills tinted by album art.' },
  { id: 'spectrum', label: 'Spectrum', desc: 'Smooth rounded frequency bars.' },
  { id: 'waveform', label: 'Waveform', desc: 'Fluid real-time oscilloscope wave.' },
  { id: 'ambient', label: 'Ambient', desc: 'Subtle audio-reactive backdrop glow.' },
  { id: 'glow', label: 'Artwork Glow', desc: 'Dynamic bass-reactive aura behind cover art.' },
  { id: 'minimal', label: 'Minimal', desc: 'Compact low-profile level bars.' },
  { id: 'bars', label: 'Retro bars', desc: 'Square bars from the live frequency analyser.' },
  { id: 'ring', label: 'Ring', desc: 'A circle of bars from the live frequency analyser.' },
  { id: 'pixel', label: 'Pixel bars', desc: 'Blocky bars from the live frequency analyser. Album art is not pixelated.' },
  { id: 'vu', label: 'Levels', desc: 'Bass and overall level from the analyser. Not a hardware meter and not a guess.' },
]);

export const UI_DEFAULTS = Object.freeze({
  uiStyle: 'original',
  playerBg: 'fluid',
  fontChoice: 'system',
  artRadius: 14,
  glassIntensity: 72,
  blurIntensity: 26,
  animIntensity: 'full',
  visualizerMode: 'off',
  lyricsSize: 'medium',
  lyricsBlur: true,
  lyricsDelayMs: 0,
  lyricsTranslation: 'off', // 'off' | 'bilingual' | 'translated'
  lyricsTargetLang: 'en',
  tabBarLabels: false,
  playerDoubleTapSeek: true,
  playerHold2x: true,
});

const clamp = (n, lo, hi, fallback) => {
  const v = Number(n);
  return Number.isFinite(v) ? Math.max(lo, Math.min(hi, v)) : fallback;
};

/** The layout a finish belongs to. Pocket Blue is Pocket. */
/** Black or white, whichever reads better on this color. */
export function inkOn(hex) {
  const n = parseInt(String(hex).replace('#', ''), 16), c = [n >> 16 & 255, n >> 8 & 255, n & 255].map((v) => { v /= 255; return v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; });
  const L = .2126 * c[0] + .7152 * c[1] + .0722 * c[2];
  return (L + .05) / .05 > 1.05 / (L + .05) ? '#0b0b0b' : '#ffffff';
}

export function layoutId(uiStyle) {
  const s = UI_STYLES[uiStyle];
  if (!s) return 'original';
  return s.skin || s.id;
}

export function styleGroup(uiStyle) {
  const base = layoutId(uiStyle);
  if (base === 'original' || base === 'spotplus') return 'spotplus';
  const style = UI_STYLES[base];
  if (style?.collection === 'Studio') return 'studio';
  if (style?.collection === 'Retro') return 'retro';
  if (style?.collection === 'Modern') return 'modern';
  if (CLASSIC_IDS.includes(base)) return 'classic';
  return 'classic';
}

export function layoutColors(id) {
  const base = layoutId(id);
  return [UI_STYLES[base], ...Object.values(UI_STYLES).filter(s => s.skin === base && s.color)];
}

/** One entry per layout. Color finishes stay on the layout's dots. */
export function layoutStyles() {
  const order = ['original', 'spotplus', ...CLASSIC_IDS];
  const layouts = Object.values(UI_STYLES).filter((s) => !s.color);
  const rank = (id) => {
    const i = order.indexOf(id);
    if (i >= 0) return i;
    const g = styleGroup(id);
    return 100 + UI_GROUP_ORDER.findIndex((x) => x.id === g);
  };
  return layouts.sort((a, b) => rank(a.id) - rank(b.id) || a.name.localeCompare(b.name));
}

// Only expand a family when a search matches one of its finishes.
export function browseLayouts(query = '', group = 'all') {
  const words = query.toLowerCase().trim().split(/\s+/).filter(Boolean);
  const matches = text => words.every(word => text.toLowerCase().includes(word));
  return layoutStyles().filter(s => group === 'all' || group === styleGroup(s.id)).flatMap(s => {
    if (!words.length || matches(s.name)) return [s];
    const variants = Object.values(UI_STYLES).filter(f => f.skin === s.id && f.color &&
      matches(f.name + (f.glass ? ' AMOLED Liquid Glass' : '')));
    return variants.length ? variants : matches(s.tagline || '') ? [s] : [];
  });
}

export function normalizeUISettings(settings = {}) {
  const uiStyle = Object.values(UI_STYLES).find(({id}) => id === settings.uiStyle)?.id ?? UI_DEFAULTS.uiStyle;
  const playerBg = PLAYER_BACKGROUNDS.some((b) => b.id === settings.playerBg) ? settings.playerBg : UI_DEFAULTS.playerBg;
  const fontChoice = FONT_PAIRINGS.some((f) => f.id === settings.fontChoice) ? settings.fontChoice : UI_DEFAULTS.fontChoice;
  const animIntensity = settings.motion === 'reduced'
    ? 'reduced'
    : (ANIMATION_LEVELS.includes(settings.animIntensity) ? settings.animIntensity : UI_DEFAULTS.animIntensity);
  const visualizerMode = VISUALIZER_MODES.some((v) => v.id === settings.visualizerMode) ? settings.visualizerMode : UI_DEFAULTS.visualizerMode;
  const lyricsSize = LYRICS_SIZES.includes(settings.lyricsSize) ? settings.lyricsSize : UI_DEFAULTS.lyricsSize;
  const lyricsTranslation = ['off', 'bilingual', 'translated'].includes(settings.lyricsTranslation) ? settings.lyricsTranslation : 'off';
  const lyricsTargetLang = typeof settings.lyricsTargetLang === 'string' && /^[a-z]{2}(-[A-Z]{2})?$/.test(settings.lyricsTargetLang)
    ? settings.lyricsTargetLang : 'en';

  return {
    uiStyle,
    playerBg,
    fontChoice,
    artRadius: clamp(settings.artRadius, 0, 28, UI_DEFAULTS.artRadius),
    glassIntensity: clamp(settings.glassIntensity, 20, 100, UI_DEFAULTS.glassIntensity),
    blurIntensity: clamp(settings.blurIntensity, 4, 44, UI_DEFAULTS.blurIntensity),
    animIntensity,
    visualizerMode,
    lyricsSize,
    lyricsBlur: settings.lyricsBlur !== false,
    lyricsDelayMs: clamp(settings.lyricsDelayMs, -500, 1000, 0),
    lyricsTranslation,
    lyricsTargetLang,
    tabBarLabels: !!settings.tabBarLabels,
    playerDoubleTapSeek: settings.playerDoubleTapSeek !== false,
    playerHold2x: settings.playerHold2x !== false,
  };
}

const listeners = new Set();
let activeState = { ...UI_DEFAULTS };

export function onUIChange(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export function getUIState() {
  return { ...activeState };
}

/**
 * Apply interface style & design tokens directly onto the live DOM without touching
 * audio elements, playback state, or queue.
 */
export function applyUIEngine(settings = {}, { doc = globalThis.document, storage = globalThis.localStorage } = {}) {
  const next = normalizeUISettings(settings);
  const prevStyle = activeState.uiStyle;
  activeState = next;

  const chosen = UI_STYLES[next.uiStyle];
  const skin = chosen?.skin || next.uiStyle;
  const finish = chosen?.color && skin !== 'pocket' ? chosen.color : '';
  if (doc?.documentElement && doc?.body) {
    const root = doc.documentElement;
    const body = doc.body;
    const font = FONT_PAIRINGS.find((f) => f.id === next.fontChoice) || FONT_PAIRINGS[0];
    const glassAlpha = (0.28 + (next.glassIntensity / 100) * 0.48).toFixed(3);
    const glassBorderAlpha = (0.08 + (next.glassIntensity / 100) * 0.16).toFixed(3);
    const glassSpecAlpha = (0.10 + (next.glassIntensity / 100) * 0.22).toFixed(3);
    const animScale = next.animIntensity === 'reduced' ? '0' : next.animIntensity === 'subtle' ? '0.65' : '1';
    root.dataset.ui = skin;
    body.dataset.ui = skin;
    if (chosen?.collection === 'Studio') body.dataset.edition = skin;
    else delete body.dataset.edition;
    if (chosen?.color && skin === 'pocket') {
      root.dataset.pocket = chosen.color;
      body.dataset.pocket = chosen.color;
    } else {
      delete root.dataset.pocket;
      delete body.dataset.pocket;
    }
    if (chosen?.color && skin !== 'pocket') {
      root.dataset.finish = chosen.color;
      body.dataset.finish = chosen.color;
    } else {
      delete root.dataset.finish;
      delete body.dataset.finish;
    }
    // A color from the shared range: the layout's accent, a deeper shade for light paper, and text that reads on it.
    if (chosen?.tint) {
      const t = chosen.tint, light = LIGHT_LAYOUTS.includes(skin);
      root.dataset.tint = t.id; body.dataset.tint = t.id;
      root.style.setProperty('--ui-tint', light ? t.day : t.hex);
      root.style.setProperty('--ui-tint-day', t.day);
      root.style.setProperty('--ui-tint-ink', inkOn(light ? t.day : t.hex));
      root.style.setProperty('--ui-tint-day-ink', inkOn(t.day));
    } else {
      delete root.dataset.tint; delete body.dataset.tint;
      for (const k of ['--ui-tint', '--ui-tint-day', '--ui-tint-ink', '--ui-tint-day-ink']) root.style.removeProperty?.(k);
    }
    body.dataset.playerBg = next.playerBg;
    body.dataset.anim = next.animIntensity;
    body.dataset.lyricsSize = next.lyricsSize;
    body.dataset.lyricsBlur = next.lyricsBlur ? 'on' : 'off';
    body.dataset.tabLabels = next.tabBarLabels ? 'on' : 'off';

    root.style.setProperty('--sp-font', font.stack);
    root.style.setProperty('--sp-art-radius', `${next.artRadius}px`);
    root.style.setProperty('--sp-glass-blur', `${next.blurIntensity}px`);
    root.style.setProperty('--sp-glass-alpha', glassAlpha);
    root.style.setProperty('--sp-glass-border', `rgba(255,255,255,${glassBorderAlpha})`);
    root.style.setProperty('--sp-glass-spec', `rgba(255,255,255,${glassSpecAlpha})`);
    root.style.setProperty('--sp-anim-scale', animScale);
  }

  // Persist lightweight boot hint so first paint matches saved UI style with zero flicker.
  try {
    const prev = JSON.parse(storage?.getItem?.('spotplus.chrome') || '{}') || {};
    storage?.setItem?.('spotplus.chrome', JSON.stringify({ ...prev, uiStyle: next.uiStyle, skin, finish }));
  } catch { /* private mode */ }

  listeners.forEach((fn) => {
    try { fn(next, { styleChanged: prevStyle !== next.uiStyle }); } catch (err) { console.error(err); }
  });

  return next;
}
