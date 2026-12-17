// DJ hosts (5.6): ten personalities. `cloud` is the natural voice made on the Spot+ server (Deepgram Aura-1 on Workers
// AI); `voice` is the on-device Kokoro voice used when the server voice isn't available (not on iPhone).
export const HOSTS=[
 {id:'daylight',name:'Sunny',lang:'en-US',accent:'American',style:'bright',cloud:'asteria',voice:'af_heart',speed:1.03,description:'Bright and upbeat'},
 {id:'afterhours',name:'Milo',lang:'en-US',accent:'American',style:'chill',cloud:'orion',voice:'am_michael',speed:.97,description:'Laid-back and warm'},
 {id:'classic',name:'Ray',lang:'en-US',accent:'American',style:'radio',cloud:'zeus',voice:'am_fenrir',speed:1,description:'Classic radio host'},
 {id:'edge',name:'Quinn',lang:'en-US',accent:'American',style:'direct',cloud:'luna',voice:'af_bella',speed:1.04,description:'Direct, with an edge'},
 {id:'southern',name:'Dallas',lang:'en-US',accent:'American',style:'warm',cloud:'arcas',voice:'am_puck',speed:.98,description:'Easygoing and friendly'},
 {id:'london',name:'Ollie',lang:'en-GB',accent:'British',style:'witty',cloud:'helios',voice:'bm_george',speed:1.02,description:'Dry, quick wit'},
 {id:'dublin',name:'Niamh',lang:'en-GB',accent:'British',style:'warm',cloud:'athena',voice:'bf_emma',speed:.98,description:'Cozy storyteller'},
 {id:'mumbai',name:'Finn',lang:'en-IE',accent:'Irish',style:'radio',cloud:'angus',voice:'bm_fable',speed:1,description:'Big-hearted music nerd'},
 {id:'sydney',name:'Mia',lang:'en-US',accent:'American',style:'bright',cloud:'stella',voice:'af_aoede',speed:1.04,description:'Sunny and playful'},
 {id:'jade',name:'Jade',lang:'en-US',accent:'American',style:'chill',cloud:'hera',voice:'af_kore',speed:.97,description:'Calm and smooth'},
];
export const LANGUAGES=[{id:'en',name:'English'},{id:'es',name:'Español'}];
export const PHRASES={preview:"Alright. You're with Spot Plus. Tell me what you're feeling, and let's find something good."};
export const validHost=id=>HOSTS.some(h=>h.id===id)?id:'daylight';
export const hostById=id=>HOSTS.find(h=>h.id===validHost(id));
export const hostLang=id=>hostById(id).lang.slice(0,2);
export function clipUrl(host,cue){return Object.hasOwn(PHRASES,cue)&&hostById(host).clip?new URL('../audio/dj/'+validHost(host)+'/'+cue+'.mp3',import.meta.url).href:null;}
export function previewLine(id){const h=hostById(id);return h.lang.startsWith('es')?`¡Hola! Soy ${h.name}, tu DJ en Spot Plus. Dime qué quieres escuchar y armamos algo bueno.`:`Hey, I'm ${h.name}, your DJ on Spot Plus. Tell me what you're in the mood for, and let's find something good.`;}
