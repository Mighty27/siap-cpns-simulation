import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  buildQuizSessionQuestions,
  countPendingQuestions,
  createInitialAnswers,
  evaluateQuizSession,
  findNextSkippedIndex,
  formatSecondsClock,
  gradeAnswer,
  validateQuestionBankPayload,
} from './quizLogic';
import {
  DEFAULT_DRIVE_REFERENCES,
  extractDriveResourceId,
  formatReferenceDate,
  validateDriveUrl,
} from './driveUrls';
import { Question } from '../types/cpns';

const rawJson = fs.readFileSync(path.resolve(process.cwd(), 'src/data/questions.json'), 'utf8');
const defaultQuestions = JSON.parse(rawJson) as Question[];

test('default question bank contains 45 valid questions (15 TIU, 15 TWK, 15 TKP)', () => {
  const check = validateQuestionBankPayload(defaultQuestions);
  assert.equal(check.valid, true);
  assert.equal(defaultQuestions.length, 45);

  const counts = defaultQuestions.reduce(
    (acc, q) => {
      acc[q.category] += 1;
      return acc;
    },
    { TIU: 0, TWK: 0, TKP: 0 }
  );
  assert.deepEqual(counts, { TIU: 15, TWK: 15, TKP: 15 });

  // Verify TKP questions have distinct 1-5 scores and reasons
  for (const q of defaultQuestions.filter((x) => x.category === 'TKP')) {
    const scores = q.options.map((o) => o.score).sort((a, b) => a - b);
    assert.deepEqual(scores, [1, 2, 3, 4, 5], `TKP question ${q.id} should have scores 1..5`);
    assert.ok(q.options.every((o) => Boolean(o.reason && o.reason.length > 5)));
  }
});

test('validateDriveUrl only accepts https drive.google.com and docs.google.com', () => {
  assert.equal(
    validateDriveUrl('https://drive.google.com/drive/folders/17_2EWyscMd9lukFe8NbIICBFgxDynhai').valid,
    true
  );
  assert.equal(
    validateDriveUrl('https://docs.google.com/document/d/abc123/edit').valid,
    true
  );
  assert.equal(validateDriveUrl('http://drive.google.com/drive/folders/abc').valid, false);
  assert.equal(validateDriveUrl('https://localhost:3000/drive').valid, false);
  assert.equal(validateDriveUrl('https://example.com/file').valid, false);
});

test('extractDriveResourceId parses folder, document, and file IDs', () => {
  assert.deepEqual(
    extractDriveResourceId('https://drive.google.com/drive/folders/17_2EWyscMd9lukFe8NbIICBFgxDynhai'),
    { kind: 'folder', id: '17_2EWyscMd9lukFe8NbIICBFgxDynhai' }
  );
  assert.deepEqual(
    extractDriveResourceId('https://docs.google.com/document/d/doc_12345/edit'),
    { kind: 'document', id: 'doc_12345' }
  );
  assert.deepEqual(
    extractDriveResourceId('https://drive.google.com/file/d/file_987/view'),
    { kind: 'file', id: 'file_987' }
  );
});

test('buildQuizSessionQuestions builds balanced SKD packs and preserves correctIndex when shuffled', () => {
  const skd15 = buildQuizSessionQuestions(defaultQuestions, 'SKD', 15, true, () => 0.42);
  assert.equal(skd15.length, 15);
  assert.equal(skd15.filter((q) => q.category === 'TIU').length, 5);
  assert.equal(skd15.filter((q) => q.category === 'TWK').length, 5);
  assert.equal(skd15.filter((q) => q.category === 'TKP').length, 5);

  for (const q of skd15) {
    assert.equal(q.options[q.correctIndex].score, 5);
  }

  const skd30 = buildQuizSessionQuestions(defaultQuestions, 'SKD', 30, false);
  assert.equal(skd30.length, 30);
  assert.equal(skd30.filter((q) => q.category === 'TIU').length, 10);
});

test('grading, pending count, skip navigation, and evaluation filtering work accurately', () => {
  const tiuQ = buildQuizSessionQuestions(defaultQuestions, 'TIU', 2, false);
  const tkpQ = buildQuizSessionQuestions(defaultQuestions, 'TKP', 1, false);
  const session = [...tiuQ, ...tkpQ];
  const answers = createInitialAnswers(session);

  // Q1: correct TIU (+5)
  answers[0] = gradeAnswer(session[0], session[0].correctIndex);
  assert.equal(answers[0].status, 'correct');
  assert.equal(answers[0].earnedScore, 5);

  // Q2: skipped TIU
  answers[1] = { ...answers[1], status: 'skipped' };

  // Q3: TKP score 3 -> status 'wrong' (<5) and included in evaluation
  const score3Idx = session[2].options.findIndex((o) => o.score === 3);
  answers[2] = gradeAnswer(session[2], score3Idx);
  assert.equal(answers[2].status, 'wrong');
  assert.equal(answers[2].earnedScore, 3);

  assert.deepEqual(countPendingQuestions(answers), {
    unansweredCount: 0,
    skippedCount: 1,
    totalPending: 1,
  });
  assert.equal(findNextSkippedIndex(answers, 2), 1);

  const result = evaluateQuizSession('SKD', session, answers, 180);
  assert.equal(result.totalScore, 8);
  assert.equal(result.maxTotalScore, 15);
  assert.equal(result.skippedCount, 1);
  assert.equal(result.evaluations.length, 2); // Q2 (skipped) and Q3 (TKP score 3 < 5)
  assert.equal(result.evaluations[0].questionNumber, 2);
  assert.equal(result.evaluations[1].questionNumber, 3);
});

test('formatSecondsClock formats minutes and hours cleanly', () => {
  assert.equal(formatSecondsClock(55), '00:55');
  assert.equal(formatSecondsClock(125), '02:05');
  assert.equal(formatSecondsClock(3665), '01:01:05');
});

test('default Drive references include contributor attribution and Indonesian formatted date', () => {
  assert.equal(DEFAULT_DRIVE_REFERENCES.length, 3);
  for (const ref of DEFAULT_DRIVE_REFERENCES) {
    assert.ok(ref.contributorName.length >= 2);
    assert.ok(ref.addedAt.length >= 10);
    assert.ok(formatReferenceDate(ref.addedAt).includes('2026'));
  }
});

import {
  markQuestionSkipped,
  resolveInitialScreen,
  selectAnswerOption,
} from './quizLogic';

test('resolveInitialScreen defaults to auth login screen unless autostart=1 is present', () => {
  assert.equal(resolveInitialScreen(''), 'auth');
  assert.equal(resolveInitialScreen('?tab=register'), 'auth');
  assert.equal(resolveInitialScreen('?autostart=1'), 'home');
});

test('selectAnswerOption allows free answer switching without premature grading until finish', () => {
  const session = buildQuizSessionQuestions(defaultQuestions, 'TIU', 2, false);
  let answers = createInitialAnswers(session);

  // Skip Q2 initially
  answers = markQuestionSkipped(answers, 1);
  assert.equal(answers[1].status, 'skipped');

  // Select wrong option on Q1, then change to correct option freely
  const wrongIdx = session[0].options.findIndex((_, i) => i !== session[0].correctIndex);
  answers = selectAnswerOption(answers, 0, session[0].id, wrongIdx);
  assert.equal(answers[0].status, 'answered');
  assert.equal(answers[0].selectedOptionIdx, wrongIdx);
  assert.equal(answers[0].earnedScore, 0); // Not revealed/graded until finish

  // Change answer on Q1 to the correct option
  answers = selectAnswerOption(answers, 0, session[0].id, session[0].correctIndex);
  assert.equal(answers[0].selectedOptionIdx, session[0].correctIndex);
  assert.equal(answers[0].status, 'answered');

  // Answering skipped Q2 clears skipped status
  answers = selectAnswerOption(answers, 1, session[1].id, session[1].correctIndex);
  assert.equal(answers[1].status, 'answered');
  assert.equal(countPendingQuestions(answers).totalPending, 0);

  // Evaluate at finish -> grades both and populates reviews for ALL questions
  const result = evaluateQuizSession('TIU', session, answers, 90);
  assert.equal(result.totalScore, 10);
  assert.equal(result.reviews.length, 2);
  assert.equal(result.evaluations.length, 0);
  assert.equal(result.reviews[0].answer.status, 'correct');
});
