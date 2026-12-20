import {filterRecommended,cleanHistory} from './taste.js';
import * as api from './api.js';
import * as store from './store.js';
import * as player from './player.js';
import * as localModel from './local-model.js';
import * as voice from './dj-voice.js';
import * as liveVoice from './live-voice.js';
import {isConversation} from './dj-dialogue.js';
import { visibleTracks } from './library.js';
import * as session from './dj-session.js';
import {line,segmentIntro} from './dj-script.js';
import {hostLang} from './dj-hosts.js';
import {readHistory,cachedHistory} from './listening-history.js';
export {localModel,voice,liveVoice};
const conversation=[];
export const liveReady=()=>liveVoice.state.phase==='ready'&&['ready','thinking'].includes(localModel.status.phase);
export async function enableLive(){await liveVoice.load();await localModel.load();state.message='Live DJ is ready. Ask me anything about your music or your mood.';emit();}
export function disableLive(){stop();liveVoice.release();localModel.release();conversation.length=0;}
export const state={busy:false,active:false,tracks:[],message:'',engine:'Quick mix',request:'',seed:0,segments:[],ideas:[]};
const listeners=new Set();let requestToken=0,announced='',trackCount=0;
export const onChange=fn=>listeners.add(fn);
function emit(){listeners.forEach(fn=>fn(state));}
export function fallbackQuery(prompt){return String(prompt).trim().replace(/^(?:hola|oye|dj)[,!]?\s+/i,'').replace(/^(?:pon(?:me)?|quiero (?:escuchar|oír)|ponme|toca|dame)\s+(?:algo de\s+|unas?\s+|un poco de\s+)?/i,'').replace(/^(?:hey|hi)[,!]?\s+/i,'').replace(/^(?:can|could|would|will) you\s+/i,'').replace(/^(?:please\s+)?(?:play|give me|put on|find me|i want|i'd like)\s+(?:some\s+)?/i,'').slice(0,120);}
// Requests in plain words ("hype me up for the gym", "throwbacks from 2010 to 2017"): find the mood, decade or
// "like what I played" anywhere in the sentence, so the search is for the vibe, not the literal words.
const MOODS=[
 [/\b(gym|work ?out|lifting|hype me|pump me|get me hyped|pre-?game|running)\b/i,'workout','Gym mode: high-energy tracks to push you.'],
 [/\b(focus|study|studying|concentrat\w*|homework|coding|deep work)\b/i,'focus','Focus mode: calm, low-distraction music.'],
 [/\b(sleep|sleeping|bedtime|wind down|fall asleep)\b/i,'sleep','Winding down: soft, slow music for sleep.'],
 [/\b(drive|driving|road ?trip|in the car|cruising)\b/i,'road trip','Road trip mix: songs made for the drive.'],
 [/\b(sad|rainy|heartbreak|break ?up|crying|in my feels)\b/i,'sad songs','In your feels: slow, emotional songs.'],
 [/\b(party|dance|club|turn up)\b/i,'party','Party mix: dance floor favorites.'],
 [/\b(chill|relax\w*|calm|mellow|less energy|calmer)\b/i,'chill','Chill mix: easy, laid-back songs.'],
 [/\b(happy|good mood|feel ?good|upbeat|more energy|sunny)\b/i,'feel good','Feel-good mix: bright, upbeat songs.'],
 [/\b(romantic|love songs|date night)\b/i,'love songs','Love songs for the mood.'],
 // Requests in Spanish.
 [/(gimnasio|gym|entrenar|ejercicio|correr|motivaci[oó]n)/i,'workout','Modo gimnasio: canciones con mucha energía.'],
 [/(estudiar|concentrar|trabajar|enfocar)/i,'focus','Para concentrarte: música tranquila y sin distracciones.'],
 [/(dormir|descansar|relajar|tranqui|calma|desconectar)/i,'chill','Algo tranqui para relajarte.'],
 [/(manejar|carretera|viaje|en el carro|en el coche)/i,'road trip','Para el camino: canciones para manejar.'],
 [/(triste|desamor|llorar|lluvia)/i,'sad songs','Para sentir: canciones lentas y emotivas.'],
 [/(fiesta|bailar|perreo|antro|discoteca)/i,'party','Modo fiesta: para bailar.'],
 [/(feliz|alegre|buen rollo|buena vibra)/i,'feel good','Buena vibra: canciones alegres.'],
 [/(rom[aá]ntic|amor|enamorad)/i,'love songs','Canciones de amor.'],
];
export function moodFor(prompt,{recent=[],likes=[]}={}){
 const q=String(prompt||'').toLowerCase().replace(/[’‘]/g,"'");
 const genreOf=()=>(q.normalize('NFD').replace(/[\u0300-\u036f]/g,'').match(/\b(r&b|rnb|rap|hip[- ]?hop|country|rock|pop|edm|house|latin|k-?pop|jazz|indie|metal|punk|soul|reggaeton|reguet[oó]n|regional mexicano|corridos|bachata|salsa|cumbia|afrobeats?)\b/)?.[1]||'').replace(/reguet[oó]n/,'reggaeton');
 const decade=q.match(/\b(19|20)(\d)\d\b/)||q.match(/\b(?:the\s+)?'?(\d)0s\b/)||q.match(/\blos\s+(\d)0s?\b/);
 if(/\bthrowbacks?\b|\bcl[aá]sicos\b|\bde los (19|20)?\d0s?\b|\b(19|20)\d0s\b|\b'?\d0s\b|\bfrom (19|20)\d\d\b/.test(q)&&decade){
  const d=decade[2]!=null&&decade[1]?`${decade[1]}${decade[2]}0`:(+decade[1]>=3?`19${decade[1]}0`:`20${decade[1]}0`);
  const g=genreOf();
  return {query:g?`${d}s ${g} hits`:`${d}s hits`,reason:`Throwbacks: the biggest ${g?g+' ':''}songs of the ${d}s.`,mix:true};
 }
 if(/\b(like what i (played|was playing|listened)|like last night|more like (this|that|what)|same vibe|similar)\b/.test(q)){
  const seed=recent.find(t=>t?.artist);
  if(seed)return {query:seed.artist,reason:`More like what you’ve been playing, starting from ${seed.artist}.`};
 }
 if(/\b(haven'?t (heard|played) in a while|rediscover|forgot(ten)? about|old favorites)\b/.test(q)){
  const recentIds=new Set(recent.map(t=>String(t.id)));
  const pool=likes.filter(t=>!recentIds.has(String(t.id)));
  if(pool.length)return {tracks:[...pool].sort(()=>Math.random()-.5),reason:'Old favorites: liked songs you haven’t played lately.'};
 }
 for(const [pattern,query,reason] of MOODS)if(pattern.test(q)){
  const g=genreOf();
  return {query:g?`${g} ${query}`:query,reason,mix:true};
 }
 return null;
}
export function uniqueTracks(tracks){return [...new Map(tracks.filter(t=>t?.id).map(t=>[String(t.id),t])).values()];}
export function parseCommand(text){
 const q=String(text).toLowerCase().trim().replace(/[.!?]+$/,'').replace(/^(?:hey|hi)[,!]?\s+/,'').replace(/^(?:can|could|would|will) you\s+/,'').replace(/^please\s+|\s+please$/g,'');
 if(/^(pause|stop)( (the )?music)?$/.test(q))return {type:'pause'};
 if(/^(resume|continue|play)( (the )?music)?$/.test(q))return {type:'resume'};
 if(/^(skip( (this|it|song|track))?|next( (song|track))?)$/.test(q))return {type:'next'};
 if(/^(go back|previous( (song|track))?)$/.test(q))return {type:'prev'};
 if(/^shuffle( (on|off))?$/.test(q))return {type:'shuffle',enabled:!q.endsWith('off')};
 if(/^(like|save)( this| this song| this track)?$/.test(q))return {type:'like'};
 if(/^(what('s| is) (this|playing)|name (this|the song))$/.test(q))return {type:'identify'};
 if(/^(change (it up|the music)|something different|switch it up)$/.test(q))return {type:'change'};
 return null;
}
async function command(action){
 let response='';
 if(action.type==='pause'){player.el.pause();response='Music paused.';}
 if(action.type==='resume'){if(player.current()){if(!player.isPlaying())player.toggle();response='Back to the music.';}else return start();}
 if(action.type==='next'){player.next();response='On to the next one.';}
 if(action.type==='prev'){player.prev();response='Taking it back.';}
 if(action.type==='shuffle'){if(player.state.shuffle!==action.enabled)player.toggleShuffle();response=`Shuffle ${action.enabled?'on':'off'}.`;}
 if(action.type==='like'){const t=player.current();if(t&&!store.isLiked(t.id))store.toggleLike(t);response=t?'Saved to your Liked Songs.':'Play a song first.';}
 if(action.type==='identify'){const t=player.current();response=t?`This is ${t.title}, by ${t.artist}.`:'Nothing is playing yet.';}
 if(action.type==='change')return start('',{change:true});
 state.message=response;emit();await voice.speak(response);
}
export async function start(prompt='',{change=false}={}){
 localModel.cancel();
 const action=parseCommand(prompt);
 if(action){++requestToken;state.busy=false;return command(action);}
 if(!String(prompt).trim())return change&&isOn()?switchUp():startSession();
 if(isConversation(prompt))return talk(prompt);
 const my=++requestToken;voice.cancelSpeech();state.busy=true;state.request=prompt;state.message='Finding your next mix…';emit();
 try{
  let tracks=[],reason='',query=fallbackQuery(prompt),radioSeed=null;state.engine='Quick mix';
  if(/^(more( like this| of this)?|similar( songs)?|same vibe)$/i.test(query)&&player.current())query=player.current().artist;
  const moods=[[/\b(study|studying|focus|concentrat)/i,'chill instrumental'],[/\b(workout|gym|running)\b/i,'workout'],[/\b(sleep|sleeping|relaxing)\b/i,'ambient'],[/\b(less energy|calmer|chill out)\b/i,'chill'],[/\b(more energy|hype me|upbeat)\b/i,'dance pop']];
  if(/^(study|studying|focus|workout|gym|sleep|sleeping|relaxing|less energy|calmer|chill out|more energy|hype me|upbeat)$|^(something|music|songs|mix|tracks|playlist)\b/i.test(query))for(const [pattern,phrase]of moods)if(pattern.test(query)){query=phrase;break;}
  const mood=moodFor(prompt,{recent:store.getRecent(),likes:store.getLikes()});
  if(mood?.tracks){tracks=mood.tracks;reason=mood.reason;query='';}
  else if(mood){query=mood.query;}
  if(mood?.tracks){/* tracks chosen from your library */}
  else if(query){
   const local=uniqueTracks([...store.getLikes(),...store.getRecent()]).filter(t=>`${t.artist} ${t.title}`.toLowerCase().includes(query.toLowerCase()));
   // A mood or decade is built from real playlists on that topic; a name is searched (your library first).
   tracks=mood?.mix?((await api.buildPlaylist(query,40,{titleSongs:false}).catch(()=>null))?.tracks||[]):local.length?local:await api.searchTracks(query);
   if(!tracks.length&&mood?.mix)tracks=await api.searchTracks(query);
   if(!tracks.length&&localModel.status.phase==='ready'){
    const phrase=await Promise.race([localModel.interpret(prompt),new Promise(resolve=>setTimeout(()=>resolve(null),1500))]);
    if(phrase&&phrase.length<120&&!/[{}<>]/.test(phrase)){tracks=await api.searchTracks(phrase);state.engine='On-device AI';}
   }
   reason=mood?.reason||`Your mix: ${query}.`;
  }else{
   const library=uniqueTracks([...store.getLikes(),...store.getRecent()]);if(change)state.seed++;
   const seeds=library.filter(t=>t.artistId),seed=seeds[state.seed%seeds.length];
   if(library.length){tracks=seed?uniqueTracks([seed,...library]):library;radioSeed=seed;reason=seed?`Starting with ${seed.artist}. More discoveries are on the way.`:'A mix of your favorites, ready to go.';}
   else{tracks=await api.searchTracks('popular hits');reason='A fresh mix to get you started. Like your favorites to make it yours.';}
  }
  if(my!==requestToken)return;
  tracks=visibleTracks(uniqueTracks(tracks),store.getSettings()).slice(0,40);
  if(!tracks.length)throw new Error('No match yet. Try an artist, song, or a broader mood.');
  if(change&&tracks.length>1){const offset=(Math.max(0,tracks.findIndex(t=>t.id===player.current()?.id))+1)%tracks.length;tracks=[...tracks.slice(offset),...tracks.slice(0,offset)];}
  why.clear();spoken.clear();const reqLabel=session.LABELS.request;tracks=tracks.map(t=>({...t,why:reqLabel}));tracks.forEach(t=>why.set(String(t.id),reqLabel));
  const reqSeg={kind:'request',label:reqLabel,title:prompt||reason,tracks};state.segments=[reqSeg];firsts.clear();firsts.set(String(tracks[0].id),reqSeg);spoken.add(String(tracks[0].id));
  state.active=true;state.tracks=tracks;state.message=reason;state.busy=false;announced=tracks[0].id;trackCount=0;getProfile().then(p=>{plan=session.segmentPlan(p,state.seed++);planIndex=0;}).catch(()=>{});
  if (player.playList(tracks,0,{shuffle:false}) === false) {
    state.message = 'Could not start this mix. Try again.';
    emit();
    return;
  }
  emit();
  if(radioSeed)api.artistRadio(radioSeed.artistId).then(more=>{
   if(my!==requestToken||!state.active)return;
   const added=visibleTracks(uniqueTracks(more),store.getSettings()).filter(t=>!state.tracks.some(x=>x.id===t.id)).slice(0,25);
   if(added.length){state.tracks=[...state.tracks,...added];player.addToQueue(added);emit();}
  }).catch(()=>{});
  await voice.speak(line('request',voice.host(),{reason,title:tracks[0].title,artist:tracks[0].artist})||`${reason} First up, ${tracks[0].title}, by ${tracks[0].artist}.`);
 }catch(error){if(my===requestToken){state.message=error.message;emit();}}
 finally{if(my===requestToken){state.busy=false;emit();}}
}
export async function talk(prompt){
 const my=++requestToken;voice.cancelSpeech();state.request=prompt;state.busy=true;state.message='Thinking…';emit();
 if(!liveReady()){state.busy=false;state.message='Tap Enable live DJ to start a conversation. Music requests work right away.';emit();return;}
 const reply=voice.beginReply();
 try{
  const current=player.current(),context={track:current?{title:current.title,artist:current.artist}:null,artists:[...new Set(store.getLikes().map(t=>t.artist))].slice(0,4)};
  const answer=await localModel.chat(prompt,context,conversation,{onText:text=>{if(my===requestToken)reply.caption(text);},onSentence:text=>{if(my===requestToken)reply.push(text);}});
  if(my!==requestToken)return;
  reply.caption(answer);conversation.push({role:'user',content:prompt},{role:'assistant',content:answer});conversation.splice(0,Math.max(0,conversation.length-4));state.message='Tap the mic to interrupt or ask a follow-up.';
 }catch(error){if(my===requestToken&&error.name!=='AbortError')state.message=error.message;}
 finally{reply.end();await reply.done;if(my===requestToken){state.busy=false;emit();}}
}
export function stop(){++requestToken;localModel.cancel();state.active=false;why.clear();state.busy=false;voice.stop();emit();}
voice.bindRequest(start);
voice.bindInterrupt(()=>{++requestToken;localModel.cancel();state.busy=false;emit();});

/* ---------------- DJ sessions (5.5) ---------------- */
// The next session's hello is made in the background once the voice is ready, so Start DJ talks right away.
let nextHello=null;
function readyHello(){
 if(!voice.voiceAvailable?.())return;
 const h=voice.host();if(nextHello?.host===h)return;
 nextHello={host:h,text:line('welcome',h)};voice.prepareLine?.(nextHello.text);
}
liveVoice.onChange(s=>{if(s.phase==='ready')setTimeout(readyHello,1500);});
if(typeof document!=='undefined'&&/^https?:$/.test(globalThis.location?.protocol||''))setTimeout(readyHello,8000);
store.onChange(()=>{if(nextHello&&nextHello.host!==voice.host()){nextHello=null;setTimeout(readyHello,2500);}});
const why=new Map(),firsts=new Map(),spoken=new Set();
let profile=null,profileAt=0,plan=[],planIndex=0,building=null;
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
/** Your taste for the DJ: listening history (imported + Spot+), likes and recent plays. Rebuilt at most every 10 minutes. */
export async function getProfile(force=false){
 if(profile&&!force&&Date.now()-profileAt<6e5)return profile;
 const history=cachedHistory()||await Promise.race([readHistory().catch(()=>[]),sleep(2500).then(()=>[])]);
 profile=session.tasteProfile({history:cleanHistory(history),likes:store.getLikes(),recent:store.getRecent()});profileAt=Date.now();
 state.ideas=session.promptIdeas(profile,{lang:hostLang(voice.host())});return profile;
}
const sameArtist=(a,b)=>String(a||'').toLowerCase().replace(/[^a-z0-9]/g,'')===String(b||'').toLowerCase().replace(/[^a-z0-9]/g,'');
const lookup={
 async resolve(artist,title){
  const want=session.trackKey({artist,title}),mine=uniqueTracks([...store.getLikes(),...store.getRecent()]).find(t=>session.trackKey(t)===want);
  if(mine)return mine;
  const hits=await api.searchTracks(`${artist} ${title}`);
  return hits.find(t=>session.trackKey(t)===want)||hits.find(t=>sameArtist(t.artist,artist))||null;
 },
 artistId:async name=>(await api.findArtist(name))?.id||null,
 artistRadio:id=>api.artistRadio(id),artistTop:id=>api.artistTop(id),
 artistReleases:(id,name)=>api.artistReleases(id,name),album:id=>api.album(id),
};
/** Is the DJ running right now (and is the song playing one of its picks)? */
export function isOn(){const t=player.current();return state.active&&!!t&&why.has(String(t.id));}
/** Why the DJ picked this song: "Throwback to 2019", "New to you"… */
export const whyFor=id=>why.get(String(id))||'';
export function currentSegment(){const t=player.current();if(!t)return null;return state.segments.find(seg=>seg.tracks.some(x=>String(x.id)===String(t.id)))||null;}
async function buildNext(){
 const p=await getProfile();if(!plan.length)plan=session.segmentPlan(p,state.seed++);
 const avoid=new Set(state.tracks.map(session.trackKey));
 const seg=await session.nextSegment(p,lookup,{plan,index:planIndex++,avoid,fallback:()=>api.searchTracks('popular hits')});
 if(!seg)return null;
 seg.tracks=filterRecommended(visibleTracks(seg.tracks,store.getSettings()));if(!seg.tracks.length)return null;
 seg.tracks.forEach(t=>why.set(String(t.id),t.why||seg.label));firsts.set(String(seg.tracks[0].id),seg);
 return seg;
}
async function sayLines(lines,opts,my){let any=false;for(const text of lines){if(my!==requestToken)break;const ok=await voice.speak(text,opts);any||=ok;if(!ok)break;}return any;}
function introFor(seg){if(!seg.intro||seg.introHost!==voice.host()){seg.introHost=voice.host();seg.intro=segmentIntro(seg,seg.introHost,{facts:profile?session.factsFor(seg.tracks[0],profile):null});}return seg.intro;}
const talks=()=>store.getSettings().djCommentary!==false;
/** Start a DJ session: themed blocks of songs with a spoken intro, that keep coming. */
export async function startSession(){
 localModel.cancel();voice.unlockAudio?.();voice.ensureNatural?.();const my=++requestToken;voice.cancelSpeech();
 state.busy=true;state.request='';state.message='Your DJ is picking your songs…';state.engine='DJ';emit();
 try{
  why.clear();firsts.clear();spoken.clear();state.segments=[];state.tracks=[];plan=[];planIndex=0;
  // Start making the hello now, while the songs are being picked.
  const hello=nextHello?.host===voice.host()?nextHello.text:line('welcome',voice.host());nextHello=null;voice.prepareLine?.(hello);setTimeout(readyHello,90000);
  const seg=await buildNext();if(my!==requestToken)return;
  if(talks())voice.prepareLine?.(introFor(seg));
  if(!seg)throw new Error('The DJ couldn’t reach the music catalog. Check your connection and try again.');
  state.segments=[seg];state.tracks=[...seg.tracks];state.active=true;state.busy=false;state.message=seg.title;announced=seg.tracks[0].id;spoken.add(String(seg.tracks[0].id));
  const lines=[hello,talks()?introFor(seg):''].filter(Boolean);
  // Like a radio show: when the voice is available, the DJ says hello first, then the music starts. Lines are said one
  // at a time, so the hello made ahead is used and a repeated line comes from the server's cache.
  let spoke=false;
  if(voice.voiceAvailable?.()){state.message='Your DJ is on…';emit();
   // The song from before stops first, so it can't start under the hello (2026-12-17 report).
   if(player.isPlaying()||player.state.loading)player.pause();
   spoke=await sayLines(lines,{deadline:7000,hold:false},my);if(my!==requestToken)return;}
  if(player.playList(seg.tracks,0,{shuffle:false})===false){state.message='Could not start the DJ. Try again.';emit();return;}
  state.message=seg.title;emit();
  if(!spoke)void voice.speak(lines.join(' '),{wordsOnly:true});
  void topUp();
 }catch(error){if(my===requestToken){state.message=error.message;emit();}}
 finally{if(my===requestToken){state.busy=false;emit();}}
}
/** The DJ button: a new block in a different style, starting now. */
export async function switchUp(){
 if(!isOn())return startSession();
 voice.unlockAudio?.();const my=++requestToken;voice.cancelSpeech();state.busy=true;state.message='Switching it up…';emit();
 try{
  const current=currentSegment()?.kind;let seg=null;
  for(let i=0;i<4&&!seg;i++){const s=await buildNext();if(!s)break;if(s.kind!==current||i===3)seg=s;}
  if(my!==requestToken)return;if(!seg)throw new Error('Couldn’t find something different right now. Try again in a moment.');
  player.clearUpNext();const at=state.tracks.findIndex(t=>String(t.id)===String(player.current()?.id));
  state.tracks=[...state.tracks.slice(0,at+1),...seg.tracks];state.segments=[...state.segments.filter(x=>x.tracks.some(t=>state.tracks.includes(t))),seg];
  player.addToQueue(seg.tracks);spoken.add(String(seg.tracks[0].id));announced=seg.tracks[0].id;player.next();
  state.message=seg.title;state.busy=false;emit();
  void sayLines([line('switch',voice.host()),talks()?introFor(seg):''].filter(Boolean),{deadline:9000},my);
  void topUp();
 }catch(error){if(my===requestToken){state.message=error.message;emit();}}
 finally{if(my===requestToken){state.busy=false;emit();}}
}
/** Keep at least two blocks ahead so the music never runs out (like a radio station). */
async function topUp(){
 if(building)return building;
 building=(async()=>{
  try{
   const at=state.tracks.findIndex(t=>String(t.id)===String(player.current()?.id));
   if(!state.active||at<0||state.tracks.length-at>SEGMENT_AHEAD)return;
   const seg=await buildNext();if(!seg||!state.active||!isOn())return;
   state.tracks=[...state.tracks,...seg.tracks];state.segments=[...state.segments,seg].slice(-8);player.addToQueue(seg.tracks);emit();
   if(talks())voice.prepareLine(introFor(seg));
  }catch{}finally{building=null;}
 })();
 return building;
}
const SEGMENT_AHEAD=7;
player.on('state',()=>{
 const t=player.current();if(!state.active||!t||player.state.loading||!why.has(String(t.id)))return;
 if(t.id===announced)return;announced=t.id;trackCount++;emit();void topUp();
 if(!player.isPlaying()||document.hidden||!talks())return;
 const seg=firsts.get(String(t.id));
 if(seg&&!spoken.has(String(t.id))){spoken.add(String(t.id));void voice.speak(introFor(seg),{deadline:5000});return;}
 // Now and then, a fact about a song you know well (never more than once every few songs).
 const facts=profile&&session.factsFor(t,profile);
 if(facts&&facts.plays>=10&&trackCount%3===0&&voice.voiceAvailable?.())void voice.speak(line('fact',voice.host(),{plays:facts.plays,firstYear:facts.firstYear,title:t.title}),{deadline:4000});
});

document.addEventListener?.('visibilitychange',()=>{if(document.hidden){++requestToken;localModel.cancel();state.busy=false;emit();}});
