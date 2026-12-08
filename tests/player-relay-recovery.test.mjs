import test from 'node:test';
import assert from 'node:assert/strict';
import {browserMocks, settle} from './helpers.mjs';
browserMocks();
const player = await import('../js/player.js');

test('consecutive source failures retain the mid-song resume position', async () => {
  player.playList([{id: 'recovery', title: 'Recovery', artist: 'Test', duration: 200, direct: 'https://audio.example/song.mp3'}]);
  await settle();
  player.el.currentTime = 90;
  player.state.source = {...player.state.source, videoId: 'same-upload', alternatives: [
    {url: 'https://audio.example/backup1.mp3', videoId: 'same-upload'},
    {url: 'https://audio.example/backup2.mp3', videoId: 'same-upload'},
  ]};
  player.el.dispatchEvent(new Event('error'));
  await settle();
  assert.equal(player.el.src, 'https://audio.example/backup1.mp3');
  // A real media element resets currentTime before the new source loads its metadata.
  player.el.currentTime = 0;
  player.el.dispatchEvent(new Event('error'));
  await settle();
  assert.equal(player.el.src, 'https://audio.example/backup2.mp3');
  player.el.dispatchEvent(new Event('loadedmetadata'));
  assert.equal(player.el.currentTime, 90, 'recovery must resume at 90 seconds, not restart the song');
  player.pause();
});


test('an early relay ended event recovers the song instead of advancing the queue', async () => {
  player.playList([
    {id: 'cutoff', title: 'Cutoff', artist: 'Test', duration: 200, direct: 'https://audio.example/song.mp3'},
    {id: 'next', title: 'Next', artist: 'Test', duration: 200, direct: 'https://audio.example/next.mp3'},
  ]);
  await settle();
  player.el.currentTime = 90;
  player.state.source = {...player.state.source, kind: 'ytrelay', duration: 200, videoId: 'same-upload', alternatives: [
    {url: 'https://audio.example/recovered.mp3', videoId: 'same-upload'},
  ]};
  player.el.dispatchEvent(new Event('ended'));
  await settle();
  assert.equal(player.current().id, 'cutoff');
  assert.equal(player.el.src, 'https://audio.example/recovered.mp3');
  player.el.dispatchEvent(new Event('loadedmetadata'));
  assert.equal(player.el.currentTime, 90);
  player.el.currentTime = 200;
  player.el.dispatchEvent(new Event('ended'));
  await settle();
  assert.equal(player.current().id, 'next', 'a genuine end must still advance');
  player.pause();
});
