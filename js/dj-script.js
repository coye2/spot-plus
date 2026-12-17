// What the DJ says (5.5). Short radio-style lines for each moment of a session, written per personality and in
// English or Spanish, filled with real facts from your listening ("you've played this 40 times since 2019").
// Lines never name a song that isn't about to play, and never claim anything the app didn't do.
import {hostById} from './dj-hosts.js';
const pick=(list,rnd=Math.random)=>list[Math.floor(rnd()*list.length)];
const fill=(text,v)=>text.replace(/\{(\w+)\}/g,(_,k)=>v[k]??'');
const partOfDay=(h,es)=>es?(h<12?'esta mañana':h<19?'esta tarde':'esta noche'):(h<12?'this morning':h<17?'this afternoon':h<22?'tonight':'this late');

const EN={
 welcome:{
  chill:['Hey, it’s {host}. Let’s ease into {when} with some music that’s all you.','What’s up, {host} here. I pulled together a set just for you, so sit back.'],
  bright:['Hey hey! {host} here, and I’ve got a great mix lined up for {when}.','Good to have you back! It’s {host}, and we are starting strong.'],
  radio:['You’re tuned in to your own station. I’m {host}, and this one’s all about you.','{host} here. Your music, your mix, let’s get into it.'],
  direct:['{host} here. No small talk, just your music. Let’s go.','It’s {host}. I know what you like. Let’s get started.'],
  warm:['Well hey there, it’s {host}. Pull up a chair, I picked some good ones {when}.','Hi, it’s {host}. Lovely to see you. I’ve got some songs I think you’ll like.'],
  witty:['Right then, {host} here. I’ve been through your listening, and honestly, good taste.','Evening, or morning, I don’t judge. It’s {host}, let’s have some music.'],
 },
 onrepeat:['Starting with what you can’t stop playing lately. First up, {title} by {artist}.','These have been on heavy rotation for you. Here’s {title}, from {artist}.','You’ve had these on repeat, so let’s keep that going with {artist}.'],
 throwback:['Let’s go back to {year}. You were playing these a lot back then. Here’s {title} by {artist}.','Throwback time. This is what your {year} sounded like, starting with {artist}.','Remember {year}? Your past self had great taste. {title}, by {artist}.'],
 discover:['Since you’ve been into {subject}, here’s something new I think you’ll like. This is {artist}.','Time for something you haven’t heard yet. If you like {subject}, try {title} by {artist}.','Let’s find you a new favorite. Starting with {artist}.'],
 deepcuts:['You know the hits from {subject}. Let’s dig a little deeper, starting with {title}.','A few {subject} songs that don’t get played enough. Here’s {title}.'],
 rediscover:['Some favorites you haven’t played in a while. Let’s bring back {title} by {artist}.','Remember these? You saved them for a reason. Here’s {artist}.'],
 fresh:['Fresh out: new music from {subject}. Here’s {title}.','{subject} has new music, and you’re hearing it now. This is {title}.'],
 request:['You got it. {reason} First up, {title} by {artist}.','On it. {reason} Starting with {artist}.'],
 fact:['You’ve played this one {plays} times since {firstYear}.','This one’s been with you since {firstYear}.','{plays} plays and counting. Here’s {title}.'],
 switch:['Switching it up.','Let’s change the vibe.','Alright, something different.'],
 ack:['Okay, here we go.','Let’s do it.'],
 bye:['That’s the set. Catch you next time.'],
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
