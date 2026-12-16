// DJ hosts (5.5.1): twelve personalities, each with its own natural voice (one of the on-device voice model's ten
// voice styles, `voice`), language and pace. The three original hosts also have a recorded preview.
export const HOSTS=[
 {id:'afterhours',name:'Milo',lang:'en-US',style:'chill',voice:'M3',speed:.98,description:'Laid-back and warm',clip:true},
 {id:'daylight',name:'Sunny',lang:'en-US',style:'bright',voice:'F1',speed:1.03,description:'Bright and upbeat',clip:true},
 {id:'classic',name:'Ray',lang:'en-US',style:'radio',voice:'M1',speed:1,description:'Classic radio host',clip:true},
 {id:'edge',name:'Quinn',lang:'en-US',style:'direct',voice:'F2',speed:1.05,description:'Direct, with an edge'},
 {id:'southern',name:'Dallas',lang:'en-US',style:'warm',voice:'M2',speed:.97,description:'Easygoing and friendly'},
 {id:'london',name:'Ollie',lang:'en-US',style:'witty',voice:'M4',speed:1.02,description:'Dry, quick wit'},
 {id:'dublin',name:'Niamh',lang:'en-US',style:'warm',voice:'F3',speed:.98,description:'Cozy storyteller'},
 {id:'sydney',name:'Mia',lang:'en-US',style:'bright',voice:'F4',speed:1.04,description:'Sunny and playful'},
 {id:'mumbai',name:'Dev',lang:'en-US',style:'radio',voice:'M5',speed:1,description:'Big-hearted music nerd'},
 {id:'jade',name:'Jade',lang:'en-US',style:'chill',voice:'F5',speed:.97,description:'Calm and smooth'},
 {id:'cdmx',name:'Vale',lang:'es-MX',style:'bright',voice:'F2',speed:1.02,description:'Cálida y con chispa'},
 {id:'madrid',name:'Leo',lang:'es-ES',style:'chill',voice:'M1',speed:.98,description:'Tranquilo y cercano'},
];
export const LANGUAGES=[{id:'en',name:'English'},{id:'es',name:'Español'}];
export const PHRASES={preview:"Alright. You're with Spot Plus. Tell me what you're feeling, and let's find something good."};
export const validHost=id=>HOSTS.some(h=>h.id===id)?id:'afterhours';
export const hostById=id=>HOSTS.find(h=>h.id===validHost(id));
export const hostLang=id=>hostById(id).lang.slice(0,2);
export function clipUrl(host,cue){return Object.hasOwn(PHRASES,cue)&&hostById(host).clip?new URL('../audio/dj/'+validHost(host)+'/'+cue+'.mp3',import.meta.url).href:null;}
export function previewLine(id){const h=hostById(id);return h.lang.startsWith('es')?`¡Hola! Soy ${h.name}, tu DJ en Spot Plus. Dime qué quieres escuchar y armamos algo bueno.`:`Hey, I'm ${h.name}, your DJ on Spot Plus. Tell me what you're in the mood for, and let's find something good.`;}
