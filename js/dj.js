import * as api from './api.js';
import * as store from './store.js';
import * as player from './player.js';
import * as localModel from './local-model.js';
import * as voice from './dj-voice.js';
import * as liveVoice from './live-voice.js';
import {isConversation} from './dj-dialogue.js';
import { visibleTracks } from './library.js';
export {localModel,voice,liveVoice};
const conversation=[];
export const liveReady=()=>liveVoice.state.phase==='ready'&&['ready','thinking'].includes(localModel.status.phase);
export async function enableLive(){await liveVoice.load();await localModel.load();state.message='Live DJ is ready. Ask me anything about your music or your mood.';emit();}
export function disableLive(){stop();liveVoice.release();localModel.release();conversation.length=0;}
export const state={busy:false,active:false,tracks:[],message:'',engine:'Quick mix',request:'',seed:0};
const listeners=new Set();let requestToken=0,announced='',trackCount=0;
export const onChange=fn=>listeners.add(fn);
function emit(){listeners.forEach(fn=>fn(state));}
export function fallbackQuery(prompt){return String(prompt).trim().replace(/^(?:hey|hi)[,!]?\s+/i,'').replace(/^(?:can|could|would|will) you\s+/i,'').replace(/^(?:please\s+)?(?:play|give me|put on|find me|i want|i'd like)\s+(?:some\s+)?/i,'').slice(0,120);}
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
];
export function moodFor(prompt,{recent=[],likes=[]}={}){
 const q=String(prompt||'').toLowerCase().replace(/[’‘]/g,"'");
 const genreOf=()=>q.match(/\b(r&b|rnb|rap|hip[- ]?hop|country|rock|pop|edm|house|latin|k-?pop|jazz|indie|metal|punk|soul|reggaeton|afrobeats?)\b/)?.[1]||'';
 const decade=q.match(/\b(19|20)(\d)\d\b/)||q.match(/\b(?:the\s+)?'?(\d)0s\b/);
 if(/\bthrowbacks?\b|\b(19|20)\d0s\b|\b'?\d0s\b|\bfrom (19|20)\d\d\b/.test(q)&&decade){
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
  state.active=true;state.tracks=tracks;state.message=reason;state.busy=false;announced=tracks[0].id;trackCount=0;
  if (player.playList(tracks,0,{shuffle:false}) === false) {
    state.message = 'Daily limit reached. Star Spot+ on GitHub and verify it to unlock full access.';
    emit();
    return;
  }
  emit();
  if(radioSeed)api.artistRadio(radioSeed.artistId).then(more=>{
   if(my!==requestToken||!state.active)return;
   const added=visibleTracks(uniqueTracks(more),store.getSettings()).filter(t=>!state.tracks.some(x=>x.id===t.id)).slice(0,25);
   if(added.length){state.tracks=[...state.tracks,...added];player.addToQueue(added);emit();}
  }).catch(()=>{});
  await voice.speak(`${reason} First up, ${tracks[0].title}, by ${tracks[0].artist}.`);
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
export function stop(){++requestToken;localModel.cancel();state.active=false;state.busy=false;voice.stop();emit();}
voice.bindRequest(start);
voice.bindInterrupt(()=>{++requestToken;localModel.cancel();state.busy=false;emit();});
player.on('state',()=>{const t=player.current();if(!state.active||!player.isPlaying()||player.state.loading||!t||t.id===announced||!state.tracks.some(x=>x.id===t.id))return;announced=t.id;trackCount++;if(trackCount%4===0&&store.getSettings().djCommentary!==false)void voice.speak(`Up next: ${t.title}, by ${t.artist}.`);});

document.addEventListener?.('visibilitychange',()=>{if(document.hidden){++requestToken;localModel.cancel();state.busy=false;emit();}});
