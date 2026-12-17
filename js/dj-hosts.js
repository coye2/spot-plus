// DJ hosts (5.7): twelve personalities. `cloud` is the natural voice made on the Spot+ server (Deepgram Aura on Workers
// AI; `model` 2 = Aura-2, 1 = Aura-1); `voice` is the on-device Kokoro voice used when the server voice isn't available (not on iPhone).
export const HOSTS=[
 {id:'daylight',name:'Sunny',lang:'en-US',accent:'American',style:'bright',cloud:'ophelia',model:2,cloud1:'asteria',voice:'af_heart',speed:1.03,description:'Bright and cheerful'},
 {id:'afterhours',name:'Milo',lang:'en-US',accent:'American',style:'chill',cloud:'apollo',model:2,cloud1:'orion',voice:'am_michael',speed:.97,description:'Laid-back and easygoing'},
 {id:'classic',name:'Ray',lang:'en-US',accent:'American',style:'radio',cloud:'jupiter',model:2,cloud1:'zeus',voice:'am_fenrir',speed:1,description:'Classic radio baritone'},
 {id:'edge',name:'Quinn',lang:'en-US',accent:'American',style:'direct',cloud:'thalia',model:2,cloud1:'luna',voice:'af_bella',speed:1.04,description:'Confident, with an edge'},
 {id:'southern',name:'Dallas',lang:'en-US',accent:'Southern',style:'warm',cloud:'janus',model:2,cloud1:'arcas',voice:'af_sarah',speed:.98,description:'Smooth Southern charm'},
 {id:'london',name:'Ollie',lang:'en-GB',accent:'British',style:'witty',cloud:'draco',model:2,cloud1:'helios',voice:'bm_george',speed:1.02,description:'Warm, dry British wit'},
 {id:'dublin',name:'Poppy',lang:'en-GB',accent:'British',style:'warm',cloud:'pandora',model:2,cloud1:'athena',voice:'bf_emma',speed:.98,description:'Calm and melodic'},
 {id:'mumbai',name:'Finn',lang:'en-IE',accent:'Irish',style:'radio',cloud:'angus',model:1,voice:'bm_fable',speed:1,description:'Big-hearted music nerd'},
 {id:'sydney',name:'Mia',lang:'en-AU',accent:'Australian',style:'bright',cloud:'theia',model:2,cloud1:'stella',voice:'af_aoede',speed:1.04,description:'Sunny and sincere'},
 {id:'outback',name:'Jack',lang:'en-AU',accent:'Australian',style:'warm',cloud:'hyperion',model:2,cloud1:'perseus',voice:'am_puck',speed:1,description:'Warm and easygoing'},
 {id:'jade',name:'Jade',lang:'en-US',accent:'American',style:'chill',cloud:'cora',model:2,cloud1:'hera',voice:'af_kore',speed:.97,description:'Smooth and melodic'},
 {id:'delia',name:'Delia',lang:'en-US',accent:'American',style:'bright',cloud:'delia',model:2,cloud1:'luna',voice:'af_nicole',speed:1.02,description:'Casual and friendly'},
];
export const LANGUAGES=[{id:'en',name:'English'},{id:'es',name:'Español'}];
export const PHRASES={preview:"Alright. You're with Spot Plus. Tell me what you're feeling, and let's find something good."};
export const validHost=id=>HOSTS.some(h=>h.id===id)?id:'daylight';
export const hostById=id=>HOSTS.find(h=>h.id===validHost(id));
export const hostLang=id=>hostById(id).lang.slice(0,2);
export function clipUrl(host,cue){return Object.hasOwn(PHRASES,cue)&&hostById(host).clip?new URL('../audio/dj/'+validHost(host)+'/'+cue+'.mp3',import.meta.url).href:null;}
export function previewLine(id){const h=hostById(id);return h.lang.startsWith('es')?`¡Hola! Soy ${h.name}, tu DJ en Spot Plus. Dime qué quieres escuchar y armamos algo bueno.`:`Hey, I'm ${h.name}, your DJ on Spot Plus. Tell me what you're in the mood for, and let's find something good.`;}
