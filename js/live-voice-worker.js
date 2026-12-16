// The DJ's natural voice (5.5.2): Kokoro-82M (Apache-2.0), 8-bit, about 92 MB, run in this worker. It replaced the
// 400 MB model, which iPhone Safari couldn't hold in memory. Downloads once; the browser keeps it in its cache.
import {KokoroTTS} from './vendor/kokoro.web.js';
import {hostById} from './dj-hosts.js';
const MODEL='onnx-community/Kokoro-82M-v1.0-ONNX';
const cancelled=new Set();let tts,loading,chain=Promise.resolve();
async function initialize(){
 if(tts)return tts;if(loading)return loading;
 loading=(async()=>{
  self.postMessage({type:'progress',progress:1,message:'Getting your DJ’s voice ready…'});
  const model=await KokoroTTS.from_pretrained(MODEL,{dtype:'q8',device:'wasm',progress_callback:p=>{
   if(p?.status==='progress'&&String(p.file||'').endsWith('.onnx'))self.postMessage({type:'progress',progress:Math.max(1,Math.round(p.progress*.9)),message:`Getting your DJ’s voice ready (${Math.round(p.progress)}%)…`});
  }});
  self.postMessage({type:'progress',progress:95,message:'Warming up your voice…'});
  await model.generate('Ready.',{voice:'af_heart'});
  tts=model;return tts;
 })().catch(error=>{tts=null;throw new Error(/fetch|network|load/i.test(error?.message||'')?'The DJ voice couldn’t download. Check your connection and try again.':error?.message||'The DJ voice couldn’t start on this device.');}).finally(()=>{loading=null;});
 return loading;
}
function abort(id){if(cancelled.has(id))throw new Error('Cancelled');}
async function synthesize(text,host,id){
 const h=hostById(host);abort(id);
 const audio=await tts.generate(String(text).slice(0,400),{voice:h.voice,speed:h.speed||1});abort(id);
 return {samples:audio.audio,sampleRate:audio.sampling_rate};
}
function wavBlob(samples,rate){
 const buffer=new ArrayBuffer(44+samples.length*2),view=new DataView(buffer);const word=(offset,text)=>[...text].forEach((c,i)=>view.setUint8(offset+i,c.charCodeAt(0)));
 word(0,'RIFF');view.setUint32(4,36+samples.length*2,true);word(8,'WAVE');word(12,'fmt ');view.setUint32(16,16,true);view.setUint16(20,1,true);view.setUint16(22,1,true);view.setUint32(24,rate,true);view.setUint32(28,rate*2,true);view.setUint16(32,2,true);view.setUint16(34,16,true);word(36,'data');view.setUint32(40,samples.length*2,true);
 for(let i=0;i<samples.length;i++)view.setInt16(44+i*2,Math.round(Math.max(-1,Math.min(1,samples[i]))*32767),true);
 return new Blob([buffer],{type:'audio/wav'});
}
self.onmessage=({data})=>{
 if(data.type==='cancel'){cancelled.add(data.id);return;}
 chain=chain.catch(()=>{}).then(async()=>{try{
  const ready=await initialize();abort(data.id);
  if(data.type==='load'){self.postMessage({id:data.id,result:true});return;}
  const started=performance.now(),audio=await synthesize(data.text,data.host,data.id);
  self.postMessage({id:data.id,result:{blob:wavBlob(audio.samples,audio.sampleRate),generationMs:Math.round(performance.now()-started)}});
 }catch(error){self.postMessage({id:data.id,error:error.message});}finally{cancelled.delete(data.id);}});
};
