// Voice Lab (5.7.5): a blind A/B between the DJ's cloud voice (Aura) and Phonon 31M running on the phone.
// Nothing here changes the DJ; the score stays on this device.
// Namespace imports: a phone whose Spot+ files are a version behind still loads this page (5.7.5 fix).
import * as hosts from './dj-hosts.js';
import * as script from './dj-script.js';
const HOSTS=hosts.HOSTS||[],line=script.line||(()=>'');
const forVoice=(t)=>String(t||'').replace(/[\u2018\u2019]/g,"'").replace(/[\u201c\u201d]/g,'"').replace(/Spot\+/g,'Spot Plus').replace(/\s&\s/g,' and ')
 .replace(/\b([A-Z][A-Z']{3,})\b/g,(w)=>w[0]+w.slice(1).toLowerCase()).replace(/[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\uFE0F]/gu,'').replace(/\s{2,}/g,' ').trim();

const VOICE_BASE='https://spot-plus-canvas.pwr97pnmkn.workers.dev';
const $=(id)=>document.getElementById(id);
const SONGS=[['Blinding Lights','The Weeknd'],['Levitating','Dua Lipa'],['As It Was','Harry Styles'],['Espresso','Sabrina Carpenter'],['Pink + White','Frank Ocean'],['Good Days','SZA']];
const MOMENTS=[['welcome',{}],['request',{}],['fact',{plays:47,firstYear:2021}],['switch',{}],['throwback',{}],['onrepeat',{}],['discover',{}]];
const KEY='spotplus-voice-lab';
let tts=null,round=null,audio=new Audio();
audio.setAttribute('playsinline','');

const englishHosts=HOSTS.filter(h=>h.lang.startsWith('en'));
$('host').innerHTML=englishHosts.map(h=>`<option value="${h.id}">${h.name} — ${h.accent}, ${h.style}</option>`).join('');

function score(){try{return JSON.parse(localStorage.getItem(KEY))||{a:0,p:0}}catch{return {a:0,p:0}}}
function showScore(){const s=score(),t=s.a+s.p||1;$('tA').textContent=s.a;$('tP').textContent=s.p;$('bA').style.width=`${s.a/t*100}%`;$('bP').style.width=`${s.p/t*100}%`}
function save(s){try{localStorage.setItem(KEY,JSON.stringify(s))}catch{}showScore()}

function wav(samples,rate){
 const b=new ArrayBuffer(44+samples.length*2),v=new DataView(b),w=(o,t)=>[...t].forEach((c,i)=>v.setUint8(o+i,c.charCodeAt(0)));
 w(0,'RIFF');v.setUint32(4,36+samples.length*2,true);w(8,'WAVE');w(12,'fmt ');v.setUint32(16,16,true);v.setUint16(20,1,true);v.setUint16(22,1,true);
 v.setUint32(24,rate,true);v.setUint32(28,rate*2,true);v.setUint16(32,2,true);v.setUint16(34,16,true);w(36,'data');v.setUint32(40,samples.length*2,true);
 // Same level as the server's polish, so loudness doesn't decide the vote.
 let sum=0,n=0;for(const x of samples)if(Math.abs(x)>.003){sum+=x*x;n++}
 const g=n?Math.min(6,Math.max(.5,.16/Math.sqrt(sum/n))):1;
 for(let i=0;i<samples.length;i++){let x=samples[i]*g;if(Math.abs(x)>.7)x=Math.sign(x)*(.7+.27*Math.tanh((Math.abs(x)-.7)/.27));v.setInt16(44+i*2,Math.max(-32768,Math.min(32767,Math.round(x*32767))),true)}
 return new Blob([b],{type:'audio/wav'});
}

function sampleLine(hostId){
 for(let i=0;i<20;i++){
  const [moment,extra]=MOMENTS[Math.floor(Math.random()*MOMENTS.length)],[title,artist]=SONGS[Math.floor(Math.random()*SONGS.length)];
  const t=line(moment,hostId,{title,artist,subject:artist,...extra});
  if(t&&t.length>25)return t;
 }
 return `Here's ${SONGS[0][0]}, from ${SONGS[0][1]}.`;
}

async function auraBlob(host,text){
 const h=HOSTS.find(x=>x.id===host);
 const url=(v,m2)=>`${VOICE_BASE}/dj-voice?v=${encodeURIComponent(v)}${m2?'&m=2':''}&t=${encodeURIComponent(forVoice(text))}`;
 let r=await fetch(url(h.cloud,h.model===2),{credentials:'omit'});
 if(r.status===400&&h.cloud1)r=await fetch(url(h.cloud1,false),{credentials:'omit'}); // same backup voice the DJ uses
 if(!r.ok)throw new Error(`Today's voice didn't answer (${r.status})`);
 return r.blob();
}
async function phononBlob(text){
 const s=await tts.speak(forVoice(text),{voice:$('pvoice').value,speed:1.03});
 return wav(s.audio,s.sampleRate);
}

function enable(on){for(const id of ['play1','play2','pick1','pick2'])$(id).disabled=!on}

async function newRound(){
 enable(false);$('reveal').textContent='';$('status').textContent='Making both voices…';
 const host=$('host').value,text=sampleLine(host);$('text').textContent=`“${text}”`;
 const t0=performance.now();
 try{
  const [a,p]=await Promise.all([auraBlob(host,text),tts?phononBlob(text):Promise.reject(new Error('The on-device voice is still loading'))]);
  const swap=Math.random()<.5;
  round={urls:(swap?[p,a]:[a,p]).map(b=>URL.createObjectURL(b)),who:swap?['p','a']:['a','p'],voted:false};
  $('status').textContent=`Ready in ${((performance.now()-t0)/1000).toFixed(1)} s. Listen to both, then pick.`;
  enable(true);
 }catch(e){$('status').textContent=e.message}
}

function play(i){if(!round)return;audio.pause();audio.src=round.urls[i];audio.play().catch(()=>{})}
function pick(i){
 if(!round||round.voted)return;round.voted=true;
 const s=score();s[round.who[i]]++;save(s);
 const name=(k)=>k==='a'?`today's voice (${$('host').selectedOptions[0].textContent.split(' —')[0]})`:`the on-device voice (${$('pvoice').value})`;
 $('reveal').textContent=`You picked ${name(round.who[i])}. The other was ${name(round.who[1-i])}.`;
 $('pick1').disabled=$('pick2').disabled=true;
}

$('play1').onclick=()=>play(0);$('play2').onclick=()=>play(1);
$('pick1').onclick=()=>pick(0);$('pick2').onclick=()=>pick(1);
$('next').onclick=newRound;
$('reset').onclick=()=>save({a:0,p:0});
showScore();

(async()=>{
 try{
  const {Phonon}=await import('./vendor/phonon/phonon.js');
  tts=await Phonon.load({progress:(p)=>{$('load').textContent=`Downloading the on-device voice… ${Math.round(p)}%`}});
  const voices=tts.voices.filter(v=>v.language==='en'||/^en/.test(v.locale));
  $('pvoice').innerHTML=voices.map(v=>`<option value="${v.name}"${v.name===tts.defaultVoice?' selected':''}>${v.name} — ${v.gender}${v.description?', '+v.description.slice(0,40):''}</option>`).join('');
  $('load').textContent=`On-device voice ready (${tts.backend.name==='webgpu'?'graphics chip':'processor'}). ${voices.length} voices.`;
  newRound();
 }catch(e){$('load').textContent=`The on-device voice couldn't start here: ${e.message||e}`;$('status').textContent='';}
})();
$('text').textContent='Loading…';
