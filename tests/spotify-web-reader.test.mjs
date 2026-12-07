import test from 'node:test';
import assert from 'node:assert/strict';
import {readSpotifyAccountWeb,webLibraryPathAllowed} from '../js/spotify-reader.js';
const id=n=>String(n).padStart(22,'a');
const track=n=>({type:'track',id:id(n),name:'Song '+n,artists:[{name:'Artist'}],album:{name:'Album',images:[{url:'https://i.scdn.co/image/x'}]},duration_ms:200000,explicit:n%2===0});
test('Web API fallback reads likes, playlists, albums and artists', async()=>{
  const calls=[];
  const get=async path=>{
    calls.push(path);assert.ok(webLibraryPathAllowed(path),path);
    if(path==='/v1/me')return {id:'coye',display_name:'Coye',images:[]};
    if(path.startsWith('/v1/me/tracks'))return path.endsWith('offset=0')?{items:Array.from({length:50},(_,i)=>({track:track(i)})),total:60,next:'x'}:{items:Array.from({length:10},(_,i)=>({track:track(50+i)})),total:60,next:null};
    if(path.startsWith('/v1/me/playlists'))return {items:[{id:id('p1'),name:'Mine',images:[],owner:{display_name:'Coye'}},{id:id('p2'),name:'Gone',images:[],owner:{}}],total:2,next:null};
    if(path.startsWith('/v1/me/albums'))return {items:[{album:{id:id('al'),name:'LP',images:[],artists:[{name:'A'}]}}],total:1,next:null};
    if(path.startsWith('/v1/me/following'))return {artists:{items:[{id:id('ar'),name:'Guardin',images:[]}],cursors:{after:null}}};
    if(path.includes(id('p1')+'/tracks'))return {items:[{track:track(1)},{track:{type:'episode',id:id('e'),name:'Ep',artists:[{name:'x'}]}}],total:2,next:null};
    if(path.includes(id('p2'))){const e=new Error('nope');e.status=404;throw e;}
    throw new Error('unexpected '+path);
  };
  const lib=await readSpotifyAccountWeb(get);
  assert.equal(lib.account.id,'coye');
  assert.equal(lib.likes.length,60);
  assert.equal(lib.likes[0].id,'spotify:'+id(0));
  assert.equal(lib.playlists.length,2);
  assert.equal(lib.playlists[0].tracks.length,1);
  assert.equal(lib.playlists[1].status,'unavailable');
  assert.equal(lib.albums[0].title,'LP');
  assert.equal(lib.artists[0].title,'Guardin');
});
test('Web API paths are allowlisted', ()=>{
  assert.ok(webLibraryPathAllowed('/v1/me/playlists?limit=50&offset=50'));
  assert.ok(!webLibraryPathAllowed('/v1/me/player/play'));
  assert.ok(!webLibraryPathAllowed('/v1/playlists/abc/tracks?limit=100&offset=0'));
});
