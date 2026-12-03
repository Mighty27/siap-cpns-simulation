import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildEmailLookupDocId,
  buildFriendLeaderboard,
  buildLearnerStatsSummary,
  deriveFriendCode,
  normalizeFriendCode,
  parseFriendLookupTarget,
} from './friendLogic';
import { ScoreHistoryEntry } from '../types/cpns';

test('deriveFriendCode and normalizeFriendCode produce deterministic CPNS codes', () => {
  const code1 = deriveFriendCode('user_abc_123');
  const code2 = deriveFriendCode('user_abc_123');
  assert.equal(code1, code2);
  assert.match(code1, /^CPNS-[A-Z0-9]{6}$/);

  assert.equal(normalizeFriendCode(code1.toLowerCase()), code1);
  const rawSuffix = code1.replace('CPNS-', '');
  assert.equal(normalizeFriendCode(rawSuffix), code1);
});

test('parseFriendLookupTarget recognizes email, friend code, and invalid inputs', async () => {
  assert.deepEqual(parseFriendLookupTarget('  Teman@Example.com '), {
    kind: 'email',
    email: 'teman@example.com',
  });

  const codeTarget = parseFriendLookupTarget('CPNS-AB12CD');
  assert.deepEqual(codeTarget, {
    kind: 'code',
    code: 'CPNS-AB12CD',
    docId: 'code_CPNS-AB12CD',
  });

  assert.equal(parseFriendLookupTarget('').kind, 'invalid');
  assert.equal(parseFriendLookupTarget('bad@').kind, 'invalid');

  const emailDoc1 = await buildEmailLookupDocId('Teman@Example.com');
  const emailDoc2 = await buildEmailLookupDocId('teman@example.com');
  assert.equal(emailDoc1, emailDoc2);
  assert.match(emailDoc1, /^email_[a-f0-9]+$/);
});

test('buildLearnerStatsSummary & buildFriendLeaderboard rank friends accurately', () => {
  const selfHistory: ScoreHistoryEntry[] = [
    {
      id: 'h1',
      dateIso: '2026-12-01T10:00:00.000Z',
      label: '01 Des',
      mode: 'TIU',
      tiuPercent: 72,
      twkPercent: null,
      tkpPercent: null,
      totalScore: 54,
      maxScore: 75,
    },
    {
      id: 'h2',
      dateIso: '2026-12-02T10:00:00.000Z',
      label: '02 Des',
      mode: 'SKD',
      tiuPercent: 80,
      twkPercent: 76,
      tkpPercent: 88,
      totalScore: 184,
      maxScore: 225,
    },
  ];

  const selfStats = buildLearnerStatsSummary({
    uid: 'uid-self',
    displayName: 'Rayhan',
    history: selfHistory,
  });
  assert.equal(selfStats.sessionsCount, 2);
  assert.equal(selfStats.bestPercentage, 82);
  assert.equal(selfStats.averagePercentage, 77);
  assert.equal(selfStats.latestMode, 'SKD');
  assert.equal(selfStats.latestTiuPercent, 80);

  const friendHigher = buildLearnerStatsSummary({
    uid: 'uid-budi',
    displayName: 'Budi',
    history: [
      {
        id: 'b1',
        dateIso: '2026-12-02T11:00:00.000Z',
        label: '02 Des',
        mode: 'SKD',
        tiuPercent: 92,
        twkPercent: 88,
        tkpPercent: 90,
        totalScore: 202,
        maxScore: 225,
      },
    ],
  });

  const ranked = buildFriendLeaderboard({
    selfStats,
    friends: [
      {
        friendUid: 'uid-budi',
        displayName: 'Budi',
        friendCode: friendHigher.friendCode,
        addedAt: '2026-12-02T12:00:00.000Z',
      },
      {
        friendUid: 'uid-baru',
        displayName: 'Siti',
        friendCode: 'CPNS-999999',
        addedAt: '2026-12-02T12:05:00.000Z',
      },
    ],
    friendStatsByUid: {
      'uid-budi': friendHigher,
    },
  });

  assert.equal(ranked.length, 3);
  assert.equal(ranked[0].uid, 'uid-budi');
  assert.equal(ranked[0].rank, 1);
  assert.equal(ranked[1].uid, 'uid-self');
  assert.equal(ranked[1].isSelf, true);
  assert.equal(ranked[1].rank, 2);
  assert.equal(ranked[2].uid, 'uid-baru');
  assert.equal(ranked[2].sessionsCount, 0);
  assert.equal(ranked[2].rank, 3);
});
