// DJ hosts (5.5.2): ten personalities, each with its own natural Kokoro voice (`voice`), accent and pace.
export const HOSTS=[
 {id:'afterhours',name:'Milo',lang:'en-US',accent:'American',style:'chill',voice:'am_michael',speed:.97,description:'Laid-back and warm'},
 {id:'daylight',name:'Sunny',lang:'en-US',accent:'American',style:'bright',voice:'af_heart',speed:1.03,description:'Bright and upbeat'},
 {id:'classic',name:'Ray',lang:'en-US',accent:'American',style:'radio',voice:'am_fenrir',speed:1,description:'Classic radio host'},
 {id:'edge',name:'Quinn',lang:'en-US',accent:'American',style:'direct',voice:'af_bella',speed:1.04,description:'Direct, with an edge'},
 {id:'southern',name:'Dallas',lang:'en-US',accent:'American',style:'warm',voice:'am_puck',speed:.98,description:'Easygoing and friendly'},
 {id:'london',name:'Ollie',lang:'en-GB',accent:'British',style:'witty',voice:'bm_george',speed:1.02,description:'Dry, quick wit'},
 {id:'dublin',name:'Niamh',lang:'en-GB',accent:'British',style:'warm',voice:'bf_emma',speed:.98,description:'Cozy storyteller'},
 {id:'sydney',name:'Mia',lang:'en-US',accent:'American',style:'bright',voice:'af_aoede',speed:1.04,description:'Sunny and playful'},
 {id:'mumbai',name:'Dev',lang:'en-GB',accent:'British',style:'radio',voice:'bm_fable',speed:1,description:'Big-hearted music nerd'},
 {id:'jade',name:'Jade',lang:'en-US',accent:'American',style:'chill',voice:'af_kore',speed:.97,description:'Calm and smooth'},
];
export const LANGUAGES=[{id:'en',name:'English'},{id:'es',name:'Español'}];
export const PHRASES={preview:"Alright. You're with Spot Plus. Tell me what you're feeling, and let's find something good."};
export const validHost=id=>HOSTS.some(h=>h.id===id)?id:'afterhours';
export const hostById=id=>HOSTS.find(h=>h.id===validHost(id));
export const hostLang=id=>hostById(id).lang.slice(0,2);
export function clipUrl(host,cue){return Object.hasOwn(PHRASES,cue)&&hostById(host).clip?new URL('../audio/dj/'+validHost(host)+'/'+cue+'.mp3',import.meta.url).href:null;}
export function previewLine(id){const h=hostById(id);return h.lang.startsWith('es')?`¡Hola! Soy ${h.name}, tu DJ en Spot Plus. Dime qué quieres escuchar y armamos algo bueno.`:`Hey, I'm ${h.name}, your DJ on Spot Plus. Tell me what you're in the mood for, and let's find something good.`;}
