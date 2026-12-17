import * as store from './store.js';
import * as player from './player.js';
import {HOSTS,PHRASES,validHost,clipUrl,hostById,previewLine} from './dj-hosts.js';
import {forVoice} from './dj-script.js';
import * as liveVoice from './live-voice.js';
import * as deviceVoice from './device-voice.js';
export {deviceVoice};
import {speechChunks} from './dj-dialogue.js';
import {logPlayback} from './playback-log.js';
import {transcriptParts} from './dj-recognition.js';
export {HOSTS};

export const state = { phase: 'idle', caption: 'Tap the mic and tell me what you want to hear.', transcript: '', conversation: false, error: '', lastVoice: '', responseMs: 0 };
const listeners = new Set();
export const onChange = fn => listeners.add(fn);
const emit = () => listeners.forEach(fn => fn(state));
const Recognition = globalThis.SpeechRecognition || globalThis.webkitSpeechRecognition;
export const canListen = () => !!Recognition && globalThis.isSecureContext;

let recognition, requestHandler, sequence = 0, restartTimer, timeout, finalTimer, resumeListening = false;
let speechAudio, speechUrl, finishSpeech, liveAbort, wakeReply, interruptHandler;
const clips=new Map();
export function bindRequest(fn) { requestHandler = fn; }
export function bindInterrupt(fn){interruptHandler=fn;}
function setPhase(phase, caption) { state.phase = phase; if (caption) state.caption = caption; emit(); }
function restoreMusic() { if (resumeListening) { resumeListening = false; if (!player.isPlaying() && !player.state.loading) player.toggle(); } }
function scheduleListen() {
  clearTimeout(restartTimer);
  if (state.conversation && !document.hidden) restartTimer = setTimeout(() => listen(), 500);
}
export function cancelSpeech() {
  ++sequence;
  try { if (synthSpeaking) synth.cancel(); } catch {} synthSpeaking = false;
  liveAbort?.abort();liveAbort=null;wakeReply?.();wakeReply=null;
  speechAudio?.pause();
  if (speechUrl) { URL.revokeObjectURL(speechUrl); speechUrl = null; }
  finishSpeech?.(); finishSpeech = null;
  player.duck('dj', false);
  if (state.phase === 'speaking') setPhase('idle');
}
export function stopListening() {
  clearTimeout(restartTimer); clearTimeout(timeout);clearTimeout(finalTimer);
  const active = recognition; recognition = null;
  if (active) { active.onend = null; active.onresult = null; active.onerror = null; active.abort(); }
  restoreMusic();
  if (['listening','connecting'].includes(state.phase)) setPhase('idle', 'Microphone off.');
}
export function stop() { state.conversation = false; stopListening(); cancelSpeech(); setPhase('idle'); }
export function toggleConversation() { state.conversation = !state.conversation; if (state.conversation) listen(); else stopListening(); emit(); }
export function listen() {
  if (recognition) { stopListening(); return; }
  interruptHandler?.();cancelSpeech(); state.error = ''; state.transcript = '';
  if (!canListen()) { state.conversation = false; state.error = 'Voice input is unavailable here. Type a request, or use keyboard dictation.'; setPhase('idle', state.error); return; }
  const active = new Recognition(); recognition = active;
  active.lang = navigator.language?.startsWith('en')?navigator.language:'en-US'; active.continuous = true; active.interimResults = true;active.maxAlternatives=5;
  let submitted = false,finalText='',interimText='';const known=[player.current(),...store.getRecent(),...store.getLikes()].filter(Boolean).slice(0,100);
  const submit=()=>{
    if(recognition!==active||submitted||!finalText||interimText)return;
    submitted=true;const prompt=finalText;state.transcript=prompt;stopListening();setPhase('thinking','Got it.');
    Promise.resolve(requestHandler?.(prompt)).catch(error=>{state.error=error.message;emit();}).finally(()=>{if(state.phase==='thinking')setPhase('idle');scheduleListen();});
  };
  resumeListening=player.isPlaying();if(resumeListening)player.el.pause();setPhase('connecting','Opening your microphone…');
  active.onstart = () => {
    if (recognition !== active) return;
    setPhase('listening', 'I’m listening. What are you in the mood for?');
  };
  active.onresult = event => {
    if (recognition !== active) return;
    const parts=transcriptParts(event.results,known);finalText=parts.final;interimText=parts.interim;state.transcript=parts.text;emit();clearTimeout(finalTimer);
    // Wait through partial segments; a brief quiet gap submits the full request once.
    if(finalText&&!parts.interim)finalTimer=setTimeout(submit,550);
  };
  active.onerror = event => {
    if (recognition !== active) return;
    state.conversation = false;
    const messages = { 'not-allowed': 'Microphone access is off. Allow it in your browser, or type below.', 'audio-capture': 'No microphone is available. You can type your request.', network: 'Voice recognition could not connect. Type your request or try again.', 'no-speech': 'I didn’t catch that. Tap the mic and try again.' };
    state.error = messages[event.error] || 'Voice input stopped. Tap the mic to try again.';
    stopListening(); setPhase('idle', state.error);
  };
  active.onend = () => { if (recognition === active) {if(finalText&&!interimText&&!submitted){submit();return;}stopListening();if(!submitted){state.conversation=false;setPhase('idle','I didn’t catch a complete request. Tap the mic, or edit the words below.');}} };
  try { active.start(); timeout = setTimeout(() => { if (recognition === active) {if(finalText&&!interimText){submit();return;}state.conversation = false; stopListening();} },30000); }
  catch { state.conversation = false; stopListening(); setPhase('idle', 'The microphone couldn’t start. Try again, or type below.'); }
}
export function host(){return validHost(store.getSettings().djHost);}

/* Built-in voices (5.5): every host speaks with the phone's own text-to-speech, free and with nothing to download.
   The best installed voice for the host's accent is chosen; music is lowered while the DJ talks. */
const synth = globalThis.speechSynthesis;
let synthSpeaking = false, voiceList = [];
export const canSynth = () => !!synth && typeof globalThis.SpeechSynthesisUtterance === 'function';
function systemVoices() { try { const v = synth?.getVoices?.() || []; if (v.length) voiceList = v; } catch {} return voiceList; }
try { synth?.addEventListener?.('voiceschanged', systemVoices); } catch {}
// Only good system voices: Premium/Enhanced (iPhone, Mac) or Google's (Android, Chrome). Compact voices sound robotic,
// so the DJ shows its words instead of using one.
const natural = (v) => /premium|enhanced|natural|neural|siri|^google/i.test(v.name);
export function pickVoice(h, voices = systemVoices()) {
  const lang = h.lang.toLowerCase(), base = lang.slice(0, 2), norm = (v) => String(v.lang || '').toLowerCase().replace('_', '-');
  const good = voices.filter(natural), score = (v) => (norm(v) === lang ? 2 : norm(v).startsWith(base) ? 1 : 0) * 10 + (/premium/i.test(v.name) ? 2 : 1);
  return good.filter((v) => norm(v).startsWith(base)).sort((a, b) => score(b) - score(a))[0] || null;
}
/** Start getting the natural voice ready (downloads once, then loads from this phone). */
export function ensureNatural() {
  // The on-device voice is a backup for Android and computers only: iPhone Safari couldn't run it reliably.
  if (store.getSettings().djVoice === false || IOS || cloudDownUntil < Date.now()) return;
  const phase = liveVoice.state.phase;
  if (phase === 'idle' || phase === 'error') { logPlayback('DJ voice: getting ready'); const t = performance.now(); liveVoice.load().then(() => logPlayback(`DJ voice: ready in ${Math.round((performance.now() - t) / 1000)} s`), (e) => logPlayback(`DJ voice: couldn’t load (${e?.message || e})`)); }
}
export const naturalReady = () => liveVoice.state.phase === 'ready';
/** The installed voice a host would use, for the host picker ("Uses Daniel"). */
export const voiceNameFor = (id) => pickVoice(hostById(id))?.name || '';
/** iOS only lets a page speak after a tap: call this from the tap that starts the DJ. */
export function unlockSynth() { try { if (canSynth() && !synthSpeaking) { const u = new SpeechSynthesisUtterance(' '); u.volume = 0; synth.speak(u); } } catch {} }
export function synthSay(text, id = host()) {
  text = String(text || '').trim();
  if (!text || !canSynth() || document.hidden || !pickVoice(hostById(id))) return Promise.resolve(false);
  stopListening(); cancelSpeech();
  const mine = sequence, h = hostById(id), started = performance.now();
  state.error = ''; state.caption = text.slice(0, 600); emit();
  return new Promise((resolve) => {
    const u = new SpeechSynthesisUtterance(text), v = pickVoice(h);
    if (v) u.voice = v; u.lang = v?.lang || h.lang; u.rate = h.rate || 1; u.pitch = h.pitch || 1; u.volume = 1;
    let done = false;
    const finish = (ok) => { if (done) return; done = true; clearTimeout(timer); if (mine === sequence) { synthSpeaking = false; player.duck('dj', false); setPhase('idle'); scheduleListen(); } resolve(ok); };
    const timer = setTimeout(() => finish(true), 4000 + text.length * 95);
    finishSpeech = () => finish(false);
    u.onstart = () => { if (mine !== sequence) return; state.lastVoice = h.name; state.responseMs = Math.round(performance.now() - started); player.duck('dj', true); setPhase('speaking'); };
    u.onend = () => finish(true); u.onerror = () => finish(false);
    synthSpeaking = true;
    try { synth.cancel(); synth.speak(u); } catch { finish(false); }
  });
}
/** A short rising tone: the DJ is ready to hear your request (press and hold the DJ button). */
export function beep() {
  try { const C = globalThis.AudioContext || globalThis.webkitAudioContext; if (!C) return; const c = beep.ctx ||= new C(); c.resume?.();
    const o = c.createOscillator(), g = c.createGain(), t = c.currentTime; o.type = 'sine'; o.frequency.setValueAtTime(660, t); o.frequency.linearRampToValueAtTime(990, t + .12);
    g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(.18, t + .02); g.gain.exponentialRampToValueAtTime(.0001, t + .22); o.connect(g).connect(c.destination); o.start(t); o.stop(t + .24); } catch {}
}
async function prepare(cue,voice=host()){
 const url=clipUrl(voice,cue);if(!url)return null;
 if(!clips.has(url))clips.set(url,fetch(url).then(response=>{if(!response.ok)throw new Error('Voice unavailable');return response.blob();}).catch(error=>{clips.delete(url);throw error;}));
 return clips.get(url);
}
export function warmVoice(){prepare('preview').catch(()=>{});}
export async function preview(id=host()){
 store.setSettings({djHost:validHost(id),djVoice:true});
 unlockAudio();
 if(await sayNatural(previewLine(id),{deadline:15000}))return true;
 state.caption=previewLine(id);state.error=state.error||'Your DJ’s voice isn’t available right now. Its words show here.';emit();return false;
}
async function playPreview(text,{force=false,cue=null,detail=''}={}){
 if(!force&&!store.getSettings().djVoice){state.caption=text;emit();return;}
 stopListening();cancelSpeech();const mine=sequence,started=performance.now();
 state.error='';state.caption=cue&&PHRASES[cue]?PHRASES[cue]+(detail?' '+detail:''):String(text).slice(0,280);emit();
 if(!cue||!PHRASES[cue]){setPhase('idle');return;}
 speechAudio ||= new Audio();player.unlockElement(speechAudio);
 try{
  const blob=await prepare(cue);if(mine!==sequence)return;
  speechUrl=URL.createObjectURL(blob);speechAudio.src=speechUrl;
  await new Promise((resolve,reject)=>{
   let timer;const finish=()=>{clearTimeout(timer);resolve();};finishSpeech=finish;
   speechAudio.onended=finish;speechAudio.onerror=()=>{clearTimeout(timer);reject(new Error('Voice playback unavailable'));};
   timer=setTimeout(finish,15000);
   speechAudio.play().then(()=>{if(mine!==sequence)return;state.lastVoice=HOSTS.find(h=>h.id===host()).name;state.responseMs=Math.round(performance.now()-started);player.duck('dj',true);setPhase('speaking');}).catch(error=>{clearTimeout(timer);reject(error);});
  });
 }catch{if(mine===sequence){state.error='Couldn’t play the voice. Your request still works.';emit();}}
 finally{if(mine===sequence){cancelSpeech();setPhase('idle');scheduleListen();}}
}

// The only recorded audio is the host picker preview. All replies below are synthesized.
/* 5.6: the DJ's voice is made on the Spot+ server (a natural, human voice: Deepgram Aura on Workers AI) and comes back
   as a small audio file, so the phone needs no voice download and no extra memory. If the server voice isn't
   available, Android and computers fall back to the on-device voice; iPhone shows the DJ's words.
   Playback: on iPhone, through a plain audio player, with the music paused while the DJ talks (iPhone ignores
   volume changes from a page, and a page's own Web Audio channel interrupts the music). Elsewhere, through Web Audio
   with the music turned down. */
const IOS=/iP(hone|ad|od)/.test(globalThis.navigator?.userAgent||'')||(globalThis.navigator?.platform==='MacIntel'&&navigator.maxTouchPoints>1);
const VOICE_BASE='https://spot-plus-canvas.pwr97pnmkn.workers.dev';
let djCtx=null,cloudDownUntil=0,resumeAfterUnlock=null;
/** Call from a tap (Start DJ, the DJ button, a voice preview): lets the DJ's voice play later without another tap. */
export function unlockAudio(){
 if(store.getSettings().djVoice!==false&&store.getSettings().djDeviceVoice!==false)deviceVoice.ensure(); // 5.8.0: start the on-device voice when the DJ is used
 try{
  if(IOS){
   speechAudio||=new Audio();
   if(!speechAudio.dataset?.unlocked){
    // Unlocking can make iPhone pause the music: remember the song so it carries on after the DJ talks.
    if(player.isPlaying())resumeAfterUnlock={id:player.current()?.id,at:Date.now()};
    player.unlockElement(speechAudio);if(speechAudio.dataset)speechAudio.dataset.unlocked='1';
   }
   return;
  }
  const C=globalThis.AudioContext||globalThis.webkitAudioContext;if(!C)return;
  djCtx||=new C({latencyHint:'playback'});if(djCtx.state!=='running')djCtx.resume().catch(()=>{});
  const src=djCtx.createBufferSource();src.buffer=djCtx.createBuffer(1,1,22050);src.connect(djCtx.destination);src.start(0);
 }catch{}
}
function playElement(blob,mine){
 speechAudio||=new Audio();player.unlockElement(speechAudio);
 if(speechUrl)URL.revokeObjectURL(speechUrl);speechUrl=URL.createObjectURL(blob);speechAudio.src=speechUrl;
 return new Promise((resolve,reject)=>{const timer=setTimeout(resolve,40000);const done=()=>{clearTimeout(timer);resolve();};finishSpeech=done;
  speechAudio.onended=done;speechAudio.onerror=()=>{clearTimeout(timer);reject(new Error('The DJ’s voice couldn’t play.'));};
  speechAudio.play().catch(error=>{clearTimeout(timer);if(mine===sequence)reject(new Error(error?.name==='NotAllowedError'?'Tap the DJ button to hear your DJ.':error?.message||'The DJ’s voice couldn’t play.'));else resolve();});});
}
function playBlob(blob,mine){
 return (async()=>{
  const ctx=djCtx;
  if(IOS||!ctx)return playElement(blob,mine);
  if(ctx.state!=='running')await ctx.resume().catch(()=>{});
  if(ctx.state!=='running')return playElement(blob,mine);
  const buffer=await ctx.decodeAudioData(await blob.arrayBuffer());if(mine!==sequence)return;
  await new Promise(resolve=>{const src=ctx.createBufferSource();src.buffer=buffer;src.connect(ctx.destination);
   const timer=setTimeout(resolve,buffer.duration*1000+1500);src.onended=()=>{clearTimeout(timer);resolve();};
   finishSpeech=()=>{clearTimeout(timer);try{src.stop();}catch{}resolve();};src.start();});
 })();
}
/** True when the DJ can talk right now: the server voice is up, or the on-device voice is loaded. */
export const voiceAvailable=()=>store.getSettings().djVoice!==false&&(deviceVoice.ready()||cloudDownUntil<Date.now()||liveVoice.state.phase==='ready');
async function cloudVoice(text,id){
 const h=hostById(id);if(!h.cloud||cloudDownUntil>Date.now()||typeof fetch!=='function'||!/^https?:$/.test(globalThis.location?.protocol||''))return null;
 try{
  const r=await fetch(`${VOICE_BASE}/dj-voice?v=${encodeURIComponent(h.cloud)}${h.model===2?'&m=2':''}&t=${encodeURIComponent(forVoice(text))}`,{credentials:'omit',signal:AbortSignal.timeout?.(12000)});
  if(!r.ok&&r.status===400&&h.model===2&&h.cloud1){
   // A server that hasn't been updated for the newer voices yet: ask for this host's backup voice instead.
   const r1=await fetch(`${VOICE_BASE}/dj-voice?v=${encodeURIComponent(h.cloud1)}&t=${encodeURIComponent(forVoice(text))}`,{credentials:'omit',signal:AbortSignal.timeout?.(12000)});
   if(r1.ok){const b1=await r1.blob();return b1.size>500?{blob:b1}:null;}
  }
  if(!r.ok){if(r.status!==400){cloudDownUntil=Date.now()+(r.status===404?30:10)*60e3;logPlayback(`DJ voice: the server voice isn’t available (${r.status}), ${IOS?'showing the words':'using this device'}`);}return null;}
  const blob=await r.blob();return blob.size>500?{blob}:null;
 }catch(error){logPlayback(`DJ voice: the server voice didn’t answer (${error?.name==='TimeoutError'?'too slow':error?.message||error})`);return null;}
}
/** One line of speech: the on-device Phonon voice, else the server voice, else Kokoro (not on iPhone), else words only. */
function voiceJob(text,id){
 // 5.8.0: the on-device voice first (no server, sounds best); the server voice while it loads or if it fails.
 if(store.getSettings().djDeviceVoice!==false&&deviceVoice.canVoice(id)){
  if(deviceVoice.ready())return deviceVoice.generate(text,id).then(r=>r||serverJob(text,id));
  deviceVoice.ensure();
 }
 return serverJob(text,id);
}
function serverJob(text,id){
 return cloudVoice(text,id).then(r=>{
  if(r)return r;
  if(!IOS&&liveVoice.state.phase==='ready')return liveVoice.generate(text.slice(0,400),id).catch(error=>({error}));
  if(!IOS)ensureNatural();
  return {unavailable:true};
 });
}
/** Say a line in the host's natural voice. Resolves true if it was heard. `deadline`: give up (words stay on screen) if
    the voice isn't ready to start by then. `hold`: on iPhone, pause the music while the DJ talks. */
export async function sayNatural(text,{deadline=8000,hold=true}={}){
 text=String(text||'').replace(/\s+/g,' ').trim().slice(0,320);if(!text)return false;
 stopListening();cancelSpeech();const mine=sequence,id=host(),started=performance.now();
 state.error='';state.caption=text;emit();
 const job=takePrepared(text,id)||voiceJob(text,id);
 let spoke=false,pausedOn=null,guard=null;
 try{
  const result=await Promise.race([job,new Promise(r=>setTimeout(()=>r({late:true}),deadline))]);
  if(mine!==sequence)return false;
  if(result?.late){logPlayback(`DJ voice: not ready in ${Math.round(deadline/1000)} s, showing the words`);return false;}
  if(result?.unavailable)return false;
  if(result?.error)throw result.error;
  if(document.hidden)return false;
  // 5.8.5: a song still loading isn't paused (that kills its download on iPhone); the guard below pauses it once it plays.
  if(IOS&&hold&&player.isPlaying()&&player.getContinuityState().phase==='PLAYING'){pausedOn=player.current()?.id??null;player.pause();}else if(!IOS)player.duck('dj',true);
  state.lastVoice=hostById(id).name;state.responseMs=Math.round(performance.now()-started);setPhase('speaking');
  logPlayback(`DJ voice: ${hostById(id).name} speaking (${state.responseMs} ms to start)`);
  // While the DJ talks, no song plays over it: one that starts now (it was still loading) is paused on iPhone, or
  // turned down elsewhere, and carries on when the DJ is done (5.7.2).
  guard=()=>{if(mine!==sequence)return;if(IOS){if(player.isPlaying()&&player.getContinuityState().phase==='PLAYING'){ /* 5.8.1: a song still loading keeps loading; it's paused once it's actually playing */if(pausedOn==null)pausedOn=player.current()?.id??null;player.pause();}}else player.duck('dj',true);};
  player.on('state',guard);
  await playBlob(result.blob,mine);spoke=true;return true;
 }catch(error){logPlayback(`DJ voice: couldn’t play (${error?.message||error})`);if(mine===sequence){state.error=error?.message||'';emit();}return spoke;}
 finally{
  if(guard)player.off?.('state',guard);
  player.duck('dj',false);if(mine===sequence)setPhase('idle');
  // Carry on with the song the DJ paused (or that iPhone paused when the voice was unlocked), unless you've moved on.
  const r=resumeAfterUnlock&&Date.now()-resumeAfterUnlock.at<120000?resumeAfterUnlock.id:null;resumeAfterUnlock=null;
  const back=pausedOn??r;
  if(back!=null&&player.current()?.id===back&&!player.isPlaying()&&!player.state.loading)player.toggle();
 }
}
/* Lines the DJ will say soon (a set's intro, the next hello) are made ahead, so they start the moment they're needed. */
const prepared=new Map();
export function prepareLine(text,id=host()){
 text=String(text||'').replace(/\s+/g,' ').trim().slice(0,320);
 if(!text||store.getSettings().djVoice===false||!voiceAvailable()||globalThis.document?.hidden)return;
 const key=id+'|'+text;if(prepared.has(key))return;
 prepared.set(key,voiceJob(text,id));
 while(prepared.size>12)prepared.delete(prepared.keys().next().value);
}
function takePrepared(text,id=host()){const key=id+'|'+text,job=prepared.get(key);if(job)prepared.delete(key);return job;}
export function beginReply(){
 stopListening();cancelSpeech();const mine=sequence,controller=new AbortController();liveAbort=controller;
 const jobs=[];let closed=false,caption='',first=true;const started=performance.now();
 state.error='';state.caption='';setPhase('thinking');
 speechAudio ||= new Audio();player.unlockElement(speechAudio);
 const enabled=store.getSettings().djVoice;
 if(enabled&&liveVoice.state.phase!=='ready')state.error='Enable live DJ to hear newly generated replies.';
 const done=(async()=>{
  try{while(mine===sequence){
   if(!jobs.length){if(closed)break;await new Promise(resolve=>{wakeReply=resolve;});continue;}
   const result=await jobs.shift();if(mine!==sequence)break;if(result.error)throw result.error;
   speechUrl=URL.createObjectURL(result.blob);speechAudio.src=speechUrl;
   await new Promise((resolve,reject)=>{
    const timer=setTimeout(()=>reject(new Error('Voice playback timed out.')),25000);
    const finish=()=>{clearTimeout(timer);resolve();};finishSpeech=finish;
    speechAudio.onended=finish;speechAudio.onerror=()=>{clearTimeout(timer);reject(new Error('Tap Talk to DJ again to allow audio.'));};
    speechAudio.play().then(()=>{if(mine!==sequence)return;state.lastVoice=HOSTS.find(h=>h.id===host()).name;if(first){state.responseMs=Math.round(performance.now()-started);first=false;}player.duck('dj',true);setPhase('speaking');}).catch(error=>{clearTimeout(timer);reject(error);});
   });
   if(speechUrl){URL.revokeObjectURL(speechUrl);speechUrl=null;}
  }}catch(error){if(mine===sequence&&error.name!=='AbortError'){state.error=error.message;emit();}}
  finally{if(mine===sequence){cancelSpeech();setPhase('idle');scheduleListen();}}
 })();
 return {
  push(text){if(closed||mine!==sequence)return;caption+=(caption?' ':'')+text;state.caption=caption.slice(0,600);emit();if(enabled&&liveVoice.state.phase==='ready')for(const chunk of speechChunks(text))jobs.push(takePrepared(chunk,host())||liveVoice.generate(chunk,host(),controller.signal).catch(error=>({error})));wakeReply?.();wakeReply=null;},
  caption(text){if(mine===sequence){state.caption=String(text).slice(0,600);emit();}},
  end(){closed=true;wakeReply?.();wakeReply=null;},done,
 };
}
export async function speak(text,opts={}){
 // The natural voice (server, or this device); when neither can talk, the DJ's words show on screen.
 const on=store.getSettings().djVoice!==false&&!opts.wordsOnly;
 if(on&&await sayNatural(text,opts))return true;
 if(on&&!state.error)state.error='Your DJ’s voice isn’t available right now. Its words show here.';
 if(opts.wordsOnly)stopListening();
 state.caption=String(text).slice(0,600);emit();return false;
}
document.addEventListener?.('visibilitychange', () => { if (document.hidden) stop(); });
window.addEventListener('pagehide', stop);
