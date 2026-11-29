import test from 'node:test';
import assert from 'node:assert/strict';
import {
  SPOTPLUS_URL,
  buildAppSharePayload,
  buildPlaylistShareText,
  buildSongShareText,
  getSupportStats,
  noteSupportPrompt,
  noteSupportVisit,
  recordSupportAction,
  shouldPromptSupport,
} from '../js/support-prompts.js';
import { storageMock } from './helpers.mjs';

const DAY = 86400e3;

test('milestone support prompts never show on day 1 and fire cleanly after 2+ days at real play milestones', () => {
  const storage = storageMock();
  const day0 = Date.parse('2026-11-20T12:00:00Z');
  noteSupportVisit(day0, storage);

  // Day 1: suppressed even with 50 plays.
  assert.equal(shouldPromptSupport({ plays: 50, now: day0 + 12 * 3600e3, storage }).show, false);

  // Day 3 with < 15 plays: suppressed.
  assert.equal(shouldPromptSupport({ plays: 10, now: day0 + 3 * DAY, storage }).show, false);

  // Day 3 with 18 plays: fires 15-song milestone.
  const hit = shouldPromptSupport({ plays: 18, now: day0 + 3 * DAY, storage });
  assert.equal(hit.show, true);
  assert.equal(hit.milestone, 15);
  assert.match(hit.headline, /15 songs/);

  // Shown this visit: suppressed.
  assert.equal(shouldPromptSupport({ plays: 60, now: day0 + 3 * DAY, shownThisVisit: true, storage }).show, false);

  // Respects 14-day cooldown after snooze.
  noteSupportPrompt('later', { milestone: 15, now: day0 + 3 * DAY, storage });
  assert.equal(shouldPromptSupport({ plays: 60, now: day0 + 10 * DAY, storage }).show, false);

  // After 14 days at 60 plays: fires 50-song milestone.
  const hit50 = shouldPromptSupport({ plays: 60, now: day0 + 18 * DAY, storage });
  assert.equal(hit50.show, true);
  assert.equal(hit50.milestone, 50);

  // Permanent dismiss ("never") suppresses forever.
  noteSupportPrompt('never', { milestone: 50, now: day0 + 18 * DAY, storage });
  assert.equal(shouldPromptSupport({ plays: 600, now: day0 + 100 * DAY, storage }).show, false);
});

test('real local support actions increment counters and activate supporter badge', () => {
  const storage = storageMock();
  assert.equal(getSupportStats(storage).supporter, false);
  assert.equal(getSupportStats(storage).shares, 0);

  recordSupportAction('share', { storage });
  recordSupportAction('card', { storage });
  recordSupportAction('github', { storage });

  const stats = getSupportStats(storage);
  assert.equal(stats.supporter, true);
  assert.equal(stats.shares, 2);
  assert.equal(stats.cards, 1);
  assert.equal(stats.actions.github, 1);
});

test('share payloads carry natural Spot+ branding for app, songs, and playlists', () => {
  const app = buildAppSharePayload({ topTrack: { title: 'Praying', artist: 'Kesha' } });
  assert.equal(app.url, SPOTPLUS_URL);
  assert.match(app.text, /Praying/);
  assert.match(app.text, /Spot\+/);
  assert.match(app.text, /no ads/i);

  assert.equal(buildSongShareText({ title: 'Bastards', artist: 'Kesha' }), 'Bastards by Kesha — listen free on Spot+');
  assert.equal(buildPlaylistShareText({ title: 'Late Night Drive' }), 'Late Night Drive — listen free on Spot+');
});
