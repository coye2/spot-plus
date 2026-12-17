// 5.8.0: the DJ's main voice runs on this device (Phonon 31M, Apache 2.0, via blixt/phonon). No account, no server,
// nothing leaves the phone. It downloads once (about 44 MB, kept in the browser's cache) the first time the DJ
// starts; until it's ready, and for any host it can't voice, the DJ uses the server voice.
import {hostById} from './dj-hosts.js';
import {forVoice} from './dj-script.js';
import {logPlayback} from './playback-log.js';

export const state={phase:'idle',percent:0,backend:'',error:''};
let tts=null,loading=null,queue=Promise.resolve();
const listeners=new Set();
export const onChange=(fn)=>{listeners.add(fn);return()=>listeners.delete(fn);};
const emit=()=>{for(const fn of listeners)try{fn(state);}catch{}};

/** Starts the download/load once. Safe to call often. */
export function ensure(){
 if(tts||loading||typeof navigator==='undefined'||!/^https?:$/.test(globalThis.location?.protocol||''))return loading;
 state.phase='loading';emit();
 loading=(async()=>{
  try{
   // 5.8.1: the one-time 44 MB download waits while a song is loading, so it never slows a song's start.
   const player=await import('./player.js').catch(()=>null);
   for(let i=0;i<20&&player?.getContinuityState?.().loading;i++)await new Promise(r=>setTimeout(r,1500));
   const {Phonon}=await import('./vendor/phonon/phonon.js');
   const t0=performance.now();
   tts=await Phonon.load({progress:(p)=>{state.percent=Math.round(p);emit();}});
   state.phase='ready';state.backend=tts.backend.name;
   logPlayback(`DJ voice: on-device voice ready on the ${tts.backend.name==='webgpu'?'graphics chip':'processor'} (${Math.round(performance.now()-t0)} ms)`);
   tts.lost?.then(()=>{tts=null;loading=null;state.phase='idle';logPlayback('DJ voice: the on-device voice stopped; it will load again');emit();});
  }catch(error){
   tts=null;state.phase='error';state.error=error?.message||String(error);
   logPlayback(`DJ voice: the on-device voice couldn’t start (${state.error}); using the server voice`);
   setTimeout(()=>{if(state.phase==='error'){loading=null;state.phase='idle';}},10*60e3);
  }
  emit();return tts;
 })();
 return loading;
}
export const ready=()=>!!tts&&state.phase==='ready';
/** True when this host has an on-device voice. */
export const canVoice=(id)=>!!hostById(id)?.device;

/** One line as a WAV blob in the host's on-device voice, or null when it isn't ready. One line at a time. */
export function generate(text,id){
 const h=hostById(id);if(!ready()||!h?.device)return Promise.resolve(null);
 const job=queue.then(async()=>{
  if(!tts)return null;
  const speed=Math.min(1.25,Math.max(.8,(h.speed||1)*1.02));
  const s=await tts.speak(forVoice(text),{voice:h.device,speed});
  return s.audio?.length?{blob:wav(s.audio,s.sampleRate)}:null;
 }).catch(error=>{logPlayback(`DJ voice: the on-device voice failed on a line (${error?.message||error})`);return null;});
 queue=job.then(()=>{},()=>{});
 return job;
}

/** 16-bit WAV at a steady, radio-like level with a soft limiter and short fades (same as the server's polish). */
export function wav(samples,rate){
 const n=samples.length,b=new ArrayBuffer(44+n*2),v=new DataView(b),w=(o,t)=>{for(let i=0;i<t.length;i++)v.setUint8(o+i,t.charCodeAt(i));};
 w(0,'RIFF');v.setUint32(4,36+n*2,true);w(8,'WAVE');w(12,'fmt ');v.setUint32(16,16,true);v.setUint16(20,1,true);v.setUint16(22,1,true);
 v.setUint32(24,rate,true);v.setUint32(28,rate*2,true);v.setUint16(32,2,true);v.setUint16(34,16,true);w(36,'data');v.setUint32(40,n*2,true);
 let sum=0,c=0;for(let i=0;i<n;i++){const x=samples[i];if(Math.abs(x)>.003){sum+=x*x;c++;}}
 const g=c?Math.min(6,Math.max(.5,.16/Math.sqrt(sum/c))):1,fade=Math.min(Math.floor(rate*.012),Math.floor(n/4));
 for(let i=0;i<n;i++){
  let x=samples[i]*g;if(Math.abs(x)>.7)x=Math.sign(x)*(.7+.27*Math.tanh((Math.abs(x)-.7)/.27));
  if(i<fade)x*=i/fade;else if(i>=n-fade)x*=(n-1-i)/fade;
  v.setInt16(44+i*2,Math.max(-32768,Math.min(32767,Math.round(x*32767))),true);
 }
 return new Blob([b],{type:'audio/wav'});
}
