import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeGenerationProgress,
  getTransitionMeta,
  shouldShowBootLoader,
} from './loadingLogic';

test('shouldShowBootLoader shows boot loader until auth resolves unless autostart=1 is active', () => {
  assert.equal(shouldShowBootLoader(false, ''), true);
  assert.equal(shouldShowBootLoader(true, ''), false);
  assert.equal(shouldShowBootLoader(false, '?autostart=1'), false);
  assert.equal(shouldShowBootLoader(false, '?mode=quiz'), true);
});

test('computeGenerationProgress returns bounded percentages across steps', () => {
  const start = computeGenerationProgress(0, 6, 'Memindai Drive...');
  assert.equal(start.percent, 10);
  assert.equal(start.step, 0);

  const mid = computeGenerationProgress(3, 6, 'Menyusun soal TWK...');
  assert.ok(mid.percent > 40 && mid.percent < 70);

  const done = computeGenerationProgress(6, 6, 'Selesai');
  assert.equal(done.percent, 100);

  const clamped = computeGenerationProgress(10, 6, 'Over');
  assert.equal(clamped.step, 6);
  assert.equal(clamped.percent, 100);
});

test('getTransitionMeta returns descriptive Indonesian titles for every transition kind', () => {
  const startQuiz = getTransitionMeta('start-quiz', 'Try Out SKD 45 Soal');
  assert.match(startQuiz.title, /Sesi Ujian CAT/);
  assert.equal(startQuiz.subtitle, 'Try Out SKD 45 Soal');

  const finishQuiz = getTransitionMeta('finish-quiz');
  assert.match(finishQuiz.title, /Hasil/);

  const enterHome = getTransitionMeta('enter-home');
  assert.match(enterHome.title, /Beranda/);

  const openRefs = getTransitionMeta('open-references');
  assert.match(openRefs.title, /Referensi Google Drive/);
});
