// DJ hosts (5.5): ten voices with their own accent and personality. They speak with the phone's built-in voices
// (free, no download); the three original hosts also have a recorded preview. `voices` lists preferred system voice
// names for that accent, best first; any voice in the host's language is the fallback.
export const HOSTS=[
 {id:'afterhours',name:'Milo',lang:'en-US',accent:'American',style:'chill',description:'Laid-back and warm',voices:['Aaron','Evan','Nathan','Google US English','Samantha','Alex'],rate:.97,pitch:.95,clip:true},
 {id:'daylight',name:'Sunny',lang:'en-US',accent:'American',style:'bright',description:'Bright and upbeat',voices:['Nicky','Ava','Allison','Samantha','Google US English'],rate:1.04,pitch:1.08,clip:true},
 {id:'classic',name:'Ray',lang:'en-US',accent:'American',style:'radio',description:'Easygoing radio host',voices:['Tom','Fred','Reed','Alex','Google US English'],rate:1,pitch:.9,clip:true},
 {id:'edge',name:'Quinn',lang:'en-US',accent:'American',style:'direct',description:'Direct, with an edge',voices:['Zoe','Susan','Allison','Google US English'],rate:1.06,pitch:1},
 {id:'southern',name:'Dallas',lang:'en-US',accent:'Southern',style:'warm',description:'Southern charm, young energy',voices:['Evan','Aaron','Google US English'],rate:1.02,pitch:1.05},
 {id:'london',name:'Ollie',lang:'en-GB',accent:'British',style:'witty',description:'Dry British wit',voices:['Daniel','Arthur','Oliver','Google UK English Male','Serena','Kate'],rate:1,pitch:.98},
 {id:'dublin',name:'Niamh',lang:'en-IE',accent:'Irish',style:'warm',description:'Cozy Irish storyteller',voices:['Moira','Google UK English Female'],rate:1,pitch:1.02},
 {id:'sydney',name:'Mia',lang:'en-AU',accent:'Australian',style:'bright',description:'Sunny and easygoing',voices:['Karen','Catherine','Lee','Google UK English Female'],rate:1.03,pitch:1.04},
 {id:'mumbai',name:'Dev',lang:'en-IN',accent:'Indian',style:'radio',description:'Big-hearted music nerd',voices:['Rishi','Veena','Isha','Google हिन्दी'],rate:1,pitch:1},
 {id:'cdmx',name:'Vale',lang:'es-MX',accent:'Mexican Spanish',style:'bright',description:'Cálida y con chispa',voices:['Paulina','Juan','Google español de Estados Unidos','Mónica'],rate:1.02,pitch:1.03},
 {id:'madrid',name:'Leo',lang:'es-ES',accent:'Spanish',style:'chill',description:'Tranquilo y cercano',voices:['Jorge','Mónica','Google español'],rate:.98,pitch:.96},
];
export const LANGUAGES=[{id:'en',name:'English'},{id:'es',name:'Español'}];
export const PHRASES={preview:"Alright. You're with Spot Plus. Tell me what you're feeling, and let's find something good."};
export const validHost=id=>HOSTS.some(h=>h.id===id)?id:'afterhours';
export const hostById=id=>HOSTS.find(h=>h.id===validHost(id));
export const hostLang=id=>hostById(id).lang.slice(0,2);
export function clipUrl(host,cue){return Object.hasOwn(PHRASES,cue)&&hostById(host).clip?new URL('../audio/dj/'+validHost(host)+'/'+cue+'.mp3',import.meta.url).href:null;}
export function previewLine(id){const h=hostById(id);return h.lang.startsWith('es')?`¡Hola! Soy ${h.name}, tu DJ en Spot Plus. Dime qué quieres escuchar y armamos algo bueno.`:`Hey, I'm ${h.name}, your DJ on Spot Plus. Tell me what you're in the mood for, and let's find something good.`;}
