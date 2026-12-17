// DJ hosts (5.7.3): twelve personalities, all on Aura-2, none of its breathy voices (Pandora, Delia, Juno, Cora). `cloud` is the natural voice made on the Spot+ server (Deepgram Aura on Workers
// AI; `model` 2 = Aura-2, 1 = Aura-1); `voice` is the on-device Kokoro voice used when the server voice isn't available (not on iPhone).
export const HOSTS=[
 {id:'daylight',device:'Zoey',name:'Sunny',lang:'en-US',accent:'American',style:'bright',cloud:'thalia',model:2,cloud1:'asteria',voice:'af_heart',speed:1.03,description:'Bright, clear and full of energy'},
 {id:'afterhours',device:'Trevor',name:'Milo',lang:'en-US',accent:'American',style:'chill',cloud:'apollo',model:2,cloud1:'orion',voice:'am_michael',speed:.97,description:'Laid-back and easygoing'},
 {id:'london',device:'Alfie',name:'Ollie',lang:'en-GB',accent:'British',style:'witty',cloud:'draco',model:2,cloud1:'helios',voice:'bm_george',speed:1.02,description:'Warm, dry British wit'},
 {id:'classic',device:'Miles',name:'Ray',lang:'en-US',accent:'American',style:'radio',cloud:'jupiter',model:2,cloud1:'zeus',voice:'am_fenrir',speed:1,description:'Classic radio baritone'},
 {id:'edge',device:'Delia',name:'Quinn',lang:'en-US',accent:'American',style:'direct',cloud:'selene',model:2,cloud1:'luna',voice:'af_bella',speed:1.04,description:'Quick, confident, a little edge'},
 {id:'dublin',device:'Harper',name:'Harper',lang:'en-US',accent:'American',style:'bright',cloud:'aurora',model:2,cloud1:'stella',voice:'af_nova',speed:1.03,description:'Cheerful and upbeat'},
 {id:'mumbai',device:'Easton',name:'Atlas',lang:'en-US',accent:'American',style:'radio',cloud:'atlas',model:2,cloud1:'perseus',voice:'am_puck',speed:1,description:'Big, friendly hype man'},
 {id:'southern',device:'Juniper',name:'Dallas',lang:'en-US',accent:'Southern',style:'warm',cloud:'janus',model:2,cloud1:'arcas',voice:'af_sarah',speed:.98,description:'Smooth Southern charm'},
 {id:'sydney',device:'Pippa',name:'Mia',lang:'en-AU',accent:'Australian',style:'bright',cloud:'theia',model:2,cloud1:'stella',voice:'af_aoede',speed:1.04,description:'Sunny and sincere'},
 {id:'outback',device:'Teddy',name:'Jack',lang:'en-AU',accent:'Australian',style:'warm',cloud:'hyperion',model:2,cloud1:'perseus',voice:'am_puck',speed:1,description:'Warm and easygoing'},
 {id:'jade',device:'Everly',name:'Jade',lang:'en-US',accent:'American',style:'chill',cloud:'harmonia',model:2,cloud1:'hera',voice:'af_kore',speed:.97,description:'Calm, clear and confident'},
 {id:'delia',device:'Hadley',name:'Phoebe',lang:'en-US',accent:'American',style:'bright',cloud:'phoebe',model:2,cloud1:'luna',voice:'af_nicole',speed:1.02,description:'Warm, casual and energetic'},
];
export const LANGUAGES=[{id:'en',name:'English'},{id:'es',name:'Español'}];
export const PHRASES={preview:"Alright. You're with Spot Plus. Tell me what you're feeling, and let's find something good."};
export const validHost=id=>HOSTS.some(h=>h.id===id)?id:'daylight';
export const hostById=id=>HOSTS.find(h=>h.id===validHost(id));
export const hostLang=id=>hostById(id).lang.slice(0,2);
export function clipUrl(host,cue){return Object.hasOwn(PHRASES,cue)&&hostById(host).clip?new URL('../audio/dj/'+validHost(host)+'/'+cue+'.mp3',import.meta.url).href:null;}
export function previewLine(id){const h=hostById(id);return h.lang.startsWith('es')?`¡Hola! Soy ${h.name}, tu DJ en Spot Plus. Dime qué quieres escuchar y armamos algo bueno.`:`Hey, I'm ${h.name}, your DJ on Spot Plus. Tell me what you're in the mood for, and let's find something good.`;}
