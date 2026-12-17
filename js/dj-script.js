// What the DJ says (5.5). Short radio-style lines for each moment of a session, written per personality and in
// English or Spanish, filled with real facts from your listening ("you've played this 40 times since 2019").
// Lines never name a song that isn't about to play, and never claim anything the app didn't do.
import {hostById} from './dj-hosts.js';
const pick=(list,rnd=Math.random)=>list[Math.floor(rnd()*list.length)];
const fill=(text,v)=>text.replace(/\{(\w+)\}/g,(_,k)=>v[k]??'');
const partOfDay=(h,es)=>es?(h<12?'esta mañana':h<19?'esta tarde':'esta noche'):(h<12?'this morning':h<17?'this afternoon':h<22?'tonight':'this late');

const EN={
 welcome:{
  chill:['Hey, it’s {host}. Kick back, I’ve got a set built just for you {when}.','What’s good? {host} here, with a mix that’s all you. Let’s ease in.'],
  bright:['Hey hey, it’s {host}! I’ve got a great mix ready for you {when}, so let’s go.','Welcome back! It’s {host}, and we’re starting strong today.'],
  radio:['You’re tuned in to your own station. I’m {host}, and this hour is all about you.','{host} here. Your music, your mix. Let’s get into it.'],
  direct:['{host} here. No small talk, just your music. Let’s go.','It’s {host}. I know exactly what you like, so let’s get started.'],
  warm:['Hey there, it’s {host}! Grab a seat, I picked some really good ones {when}.','Hi, it’s {host}. So good to have you here. I’ve got songs I think you’ll love.'],
  witty:['Right then, {host} here. I’ve been through your listening, and honestly? Great taste.','Morning, evening, whatever it is, I don’t judge. It’s {host}. Let’s have some music.'],
 },
 onrepeat:['Let’s start with what you can’t stop playing. First up, {title} by {artist}.','These have been on heavy rotation for you, so let’s keep it going. Here’s {title}, from {artist}.','You’ve had these on repeat, and I don’t blame you. Here’s {artist}.'],
 throwback:['Let’s go back to {year}! You had these on all the time. Here’s {title} by {artist}.','Throwback time. This is what your {year} sounded like, starting with {artist}.','Remember {year}? Your taste was great back then too. Here’s {title}, by {artist}.'],
 discover:['You’ve been all over {subject} lately, so here’s something new I think you’ll love. This is {artist}.','Time for something you haven’t heard yet. If you like {subject}, you’re going to like {title} by {artist}.','Let’s find you a new favorite. Starting with {artist}.'],
 deepcuts:['You know the hits from {subject}. Let’s dig a little deeper, starting with {title}.','Here are a few {subject} songs that don’t get played enough. This is {title}.'],
 rediscover:['Here are some favorites you haven’t played in a while. Let’s bring back {title} by {artist}.','Remember these? You saved them for a reason. Here’s {artist}.'],
 fresh:['Fresh out: new music from {subject}! Here’s {title}.','{subject} just dropped new music, and you’re hearing it right now. This is {title}.'],
 request:['You got it! {reason} First up, {title} by {artist}.','On it. {reason} Starting with {artist}.'],
 fact:['Fun fact: you’ve played this one {plays} times since {firstYear}.','This one’s been with you since {firstYear}.','{plays} plays and counting. Here’s {title}.'],
 switch:['Let’s switch it up!','Okay, new vibe.','Alright, something different.'],
 ack:['Okay, here we go!','Let’s do it.'],
 bye:['That’s the set. Catch you next time!'],
};
const ES={
 welcome:{
  any:['¡Hola! Soy {host}. Te armé una selección especial para {when}.','¿Qué tal? Aquí {host}, con música que es toda tuya. Empezamos.'],
 },
 onrepeat:['Empezamos con lo que no dejas de escuchar. Aquí va {title}, de {artist}.','Estas las tienes en repeat. Sigamos con {artist}.'],
 throwback:['Volvamos a {year}. Esto escuchabas mucho entonces. {title}, de {artist}.','Un clásico tuyo de {year}. Aquí va {artist}.'],
 discover:['Como te gusta {subject}, te traigo algo nuevo. Esto es {artist}.','Vamos a encontrar tu nueva favorita. Empezamos con {artist}.'],
 deepcuts:['Ya conoces los éxitos de {subject}. Vamos más a fondo con {title}.'],
 rediscover:['Unas favoritas que no escuchas hace tiempo. Vuelve {title}, de {artist}.'],
 fresh:['Recién salido: lo nuevo de {subject}. Aquí va {title}.'],
 request:['Claro que sí. Empezamos con {title}, de {artist}.','Va. Arrancamos con {artist}.'],
 fact:['Has escuchado esta {plays} veces desde {firstYear}.','Esta te acompaña desde {firstYear}.'],
 switch:['Cambiamos el ritmo.','Vamos con algo distinto.'],
 ack:['¡Vamos!'],
 bye:['Eso es todo por ahora. ¡Nos escuchamos!'],
};

/** A song or artist name the way a DJ would say it: no "(feat. …)", "[Remastered 2011]" or "- Radio Edit". */
export function sayable(name){
 return String(name||'').replace(/\s*[([][^)\]]*[)\]]/g,'').replace(/\s+-\s+.*(remaster|edit|version|mix|live|mono|stereo|deluxe|bonus|demo|acoustic).*$/i,'').replace(/\s*\b(feat|ft)\.?\s.*$/i,'').replace(/[_*#~|]/g,' ').replace(/\s{2,}/g,' ').trim()||String(name||'').trim();
}
/** A line for a moment of the session: 'welcome', a segment kind, 'request', 'fact', 'switch', 'ack' or 'bye'. */
export function line(moment,hostId,v={},{rnd=Math.random,hour=new Date().getHours()}={}){
 const h=hostById(hostId),es=h.lang.startsWith('es'),set=es?ES:EN;
 let list=set[moment];
 if(moment==='welcome')list=es?set.welcome.any:(set.welcome[h.style]||set.welcome.chill);
 if(!list)return '';
 const values={host:h.name,when:partOfDay(hour,es),...v};for(const k of ['title','artist','subject'])if(values[k]!=null)values[k]=sayable(values[k]);
 // A line that needs a value we don't have (no year, no subject) is skipped for one that doesn't.
 const usable=list.filter(t=>[...t.matchAll(/\{(\w+)\}/g)].every(([,k])=>values[k]!=null&&values[k]!==''));
 return usable.length?fill(pick(usable,rnd),values):'';
}

/** The spoken intro for a block of songs, with a fact about the first song when the DJ has one. */
export function segmentIntro(seg,hostId,{facts=null,rnd=Math.random,reason=''}={}){
 const first=seg.tracks[0]||{};
 const base=line(seg.kind==='request'?'request':seg.kind,hostId,{title:first.title,artist:first.artist,year:seg.year,subject:seg.subject||first.artist,reason},{rnd});
 const fact=facts&&facts.plays>=5&&seg.kind!=='throwback'?line('fact',hostId,{plays:facts.plays,firstYear:facts.firstYear,title:first.title},{rnd}):'';
 return [base,fact].filter(Boolean).join(' ');
}

/**
 * The line as the voice should read it (the words on screen stay as written): all-caps titles in normal case so they
 * aren't spelled out, symbols in words, straight apostrophes, no emoji. Short real acronyms (DJ, USA) stay.
 */
export function forVoice(text){
 return String(text||'')
  .replace(/[\u2018\u2019]/g,"'").replace(/[\u201c\u201d]/g,'"')
  .replace(/Spot\+/g,'Spot Plus').replace(/\s&\s/g,' and ').replace(/\bw\/\s/gi,'with ')
  .replace(/\b([A-Z][A-Z']{3,})\b/g,(w)=>w[0]+w.slice(1).toLowerCase())
  .replace(/[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\uFE0F]/gu,'')
  .replace(/[_*#~|]/g,' ').replace(/\s{2,}/g,' ').trim();
}
