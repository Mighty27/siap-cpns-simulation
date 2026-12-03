import {
  Category,
  CategoryScoreSummary,
  Question,
  QuizEvaluationItem,
  QuizMode,
  QuizResult,
  ScoreHistoryEntry,
  SessionQuestion,
  UserAnswer,
} from '../types/cpns';

export const SECONDS_PER_QUESTION = 55;

export const PASSING_RATIOS: Record<Category, number> = {
  TWK: 65 / 150, // ~43.33%
  TIU: 80 / 175, // ~45.71%
  TKP: 166 / 225, // ~73.78%
};

export function shuffleArray<T>(items: T[], rng: () => number = Math.random): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function buildQuizSessionQuestions(
  bank: Question[],
  mode: QuizMode,
  totalCount: number | null,
  shuffleEnabled: boolean,
  rng: () => number = Math.random
): SessionQuestion[] {
  let selected: Question[] = [];

  if (mode === 'SKD') {
    const count = totalCount ?? 45;
    const perCat = Math.floor(count / 3);
    const categories: Category[] = ['TIU', 'TWK', 'TKP'];

    for (const cat of categories) {
      const pool = bank.filter((q) => q.category === cat);
      const ordered = shuffleEnabled ? shuffleArray(pool, rng) : pool;
      selected.push(...ordered.slice(0, perCat));
    }

    if (shuffleEnabled) {
      selected = shuffleArray(selected, rng);
    }
  } else {
    const pool = bank.filter((q) => q.category === mode);
    const ordered = shuffleEnabled ? shuffleArray(pool, rng) : pool;
    selected = totalCount ? ordered.slice(0, totalCount) : ordered;
  }

  return selected.map((q) => {
    const indices = q.options.map((_, idx) => idx);
    const optionOrder = shuffleEnabled ? shuffleArray(indices, rng) : indices;
    const shuffledOptions = optionOrder.map((origIdx) => q.options[origIdx]);
    const newCorrectIndex = optionOrder.indexOf(q.correctIndex);

    return {
      ...q,
      options: shuffledOptions,
      correctIndex: newCorrectIndex >= 0 ? newCorrectIndex : 0,
      optionOrder,
    };
  });
}

export function createInitialAnswers(questions: SessionQuestion[]): UserAnswer[] {
  return questions.map((q) => ({
    questionId: q.id,
    selectedOptionIdx: null,
    status: 'unanswered',
    earnedScore: 0,
  }));
}

export function gradeAnswer(question: SessionQuestion, selectedOptionIdx: number): UserAnswer {
  const option = question.options[selectedOptionIdx];
  const score = option ? option.score : 0;
  const isOptimal =
    question.category === 'TKP'
      ? score === 5
      : selectedOptionIdx === question.correctIndex || score === 5;

  return {
    questionId: question.id,
    selectedOptionIdx,
    status: isOptimal ? 'correct' : 'wrong',
    earnedScore: score,
  };
}

/**
 * Mencatat atau mengganti pilihan jawaban peserta selama ujian berlangsung
 * tanpa membocorkan status benar/salah atau skor sebelum ujian selesai.
 */
export function selectAnswerOption(
  answers: UserAnswer[],
  questionIndex: number,
  questionId: string,
  selectedOptionIdx: number
): UserAnswer[] {
  if (selectedOptionIdx < 0 || selectedOptionIdx >= 5) return answers;
  return answers.map((ans, idx) =>
    idx === questionIndex
      ? {
          questionId,
          selectedOptionIdx,
          status: 'answered',
          earnedScore: 0,
        }
      : ans
  );
}

/**
 * Menandai soal sebagai dilewati apabila peserta belum memilih opsi jawaban.
 */
export function markQuestionSkipped(answers: UserAnswer[], questionIndex: number): UserAnswer[] {
  return answers.map((ans, idx) => {
    if (idx !== questionIndex) return ans;
    if (ans.selectedOptionIdx !== null) return ans;
    return {
      ...ans,
      status: 'skipped',
      earnedScore: 0,
    };
  });
}

export function countPendingQuestions(answers: UserAnswer[]): {
  unansweredCount: number;
  skippedCount: number;
  totalPending: number;
} {
  let unansweredCount = 0;
  let skippedCount = 0;

  for (const ans of answers) {
    if (ans.status === 'unanswered') unansweredCount++;
    else if (ans.status === 'skipped') skippedCount++;
  }

  return {
    unansweredCount,
    skippedCount,
    totalPending: unansweredCount + skippedCount,
  };
}

export function findNextSkippedIndex(answers: UserAnswer[], currentIndex: number): number | null {
  const total = answers.length;
  if (total === 0) return null;

  for (let offset = 1; offset <= total; offset++) {
    const idx = (currentIndex + offset) % total;
    if (answers[idx].status === 'skipped') {
      return idx;
    }
  }
  return null;
}

export function getBestOptionIndex(question: SessionQuestion): number {
  if (question.category === 'TKP') {
    return question.options.reduce(
      (best, opt, oIdx, arr) => (opt.score > arr[best].score ? oIdx : best),
      0
    );
  }
  return question.correctIndex;
}

export function evaluateQuizSession(
  mode: QuizMode,
  questions: SessionQuestion[],
  answers: UserAnswer[],
  durationSeconds: number,
  completedAt: string = new Date().toISOString()
): QuizResult {
  const categoriesList: Category[] = ['TIU', 'TWK', 'TKP'];

  const categoryTotals: Record<Category, CategoryScoreSummary> = {
    TIU: {
      category: 'TIU',
      totalQuestions: 0,
      answeredCount: 0,
      correctOrMaxCount: 0,
      score: 0,
      maxScore: 0,
      passingThreshold: 0,
      passed: true,
      percentage: 0,
    },
    TWK: {
      category: 'TWK',
      totalQuestions: 0,
      answeredCount: 0,
      correctOrMaxCount: 0,
      score: 0,
      maxScore: 0,
      passingThreshold: 0,
      passed: true,
      percentage: 0,
    },
    TKP: {
      category: 'TKP',
      totalQuestions: 0,
      answeredCount: 0,
      correctOrMaxCount: 0,
      score: 0,
      maxScore: 0,
      passingThreshold: 0,
      passed: true,
      percentage: 0,
    },
  };

  let answeredCount = 0;
  let skippedCount = 0;
  let unansweredCount = 0;
  const evaluations: QuizEvaluationItem[] = [];
  const reviews: QuizEvaluationItem[] = [];

  questions.forEach((q, idx) => {
    const rawAns = answers[idx] ?? {
      questionId: q.id,
      selectedOptionIdx: null,
      status: 'unanswered',
      earnedScore: 0,
    };

    const hasSelection =
      rawAns.selectedOptionIdx !== null &&
      rawAns.selectedOptionIdx >= 0 &&
      rawAns.selectedOptionIdx < q.options.length;

    const evaluatedAns: UserAnswer = hasSelection
      ? gradeAnswer(q, rawAns.selectedOptionIdx as number)
      : {
          questionId: q.id,
          selectedOptionIdx: null,
          status: rawAns.status === 'skipped' ? 'skipped' : 'unanswered',
          earnedScore: 0,
        };

    const summary = categoryTotals[q.category];
    summary.totalQuestions += 1;
    summary.maxScore += 5;

    if (evaluatedAns.status === 'skipped') {
      skippedCount += 1;
    } else if (evaluatedAns.status === 'unanswered') {
      unansweredCount += 1;
    } else {
      answeredCount += 1;
      summary.answeredCount += 1;
      summary.score += evaluatedAns.earnedScore;
      if (evaluatedAns.status === 'correct') {
        summary.correctOrMaxCount += 1;
      }
    }

    const bestIdx = getBestOptionIndex(q);
    const reviewItem: QuizEvaluationItem = {
      questionNumber: idx + 1,
      question: q,
      answer: evaluatedAns,
      bestOptionIndex: bestIdx,
    };
    reviews.push(reviewItem);

    const needsReview =
      evaluatedAns.status === 'skipped' ||
      evaluatedAns.status === 'unanswered' ||
      evaluatedAns.status === 'wrong' ||
      (q.category === 'TKP' && evaluatedAns.earnedScore < 5);

    if (needsReview) {
      evaluations.push(reviewItem);
    }
  });

  let totalScore = 0;
  let maxTotalScore = 0;
  let overallPassed = true;

  for (const cat of categoriesList) {
    const s = categoryTotals[cat];
    if (s.totalQuestions > 0) {
      s.passingThreshold = Math.ceil(s.maxScore * PASSING_RATIOS[cat]);
      s.passed = s.score >= s.passingThreshold;
      s.percentage = Math.round((s.score / s.maxScore) * 100);
      totalScore += s.score;
      maxTotalScore += s.maxScore;
      if (!s.passed) {
        overallPassed = false;
      }
    }
  }

  const completionPercentage =
    maxTotalScore > 0 ? Math.round((totalScore / maxTotalScore) * 100) : 0;

  return {
    id: `res-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    mode,
    completedAt,
    durationSeconds,
    totalQuestions: questions.length,
    answeredCount,
    skippedCount,
    unansweredCount,
    totalScore,
    maxTotalScore,
    completionPercentage,
    overallPassed,
    categories: categoryTotals,
    evaluations,
    reviews,
  };
}

export function toScoreHistoryEntry(result: QuizResult): ScoreHistoryEntry {
  const dateObj = new Date(result.completedAt);
  const label = Number.isNaN(dateObj.getTime())
    ? 'Sesi'
    : dateObj.toLocaleDateString('id-ID', { day: '2-digit', month: 'short' });

  return {
    id: result.id,
    dateIso: result.completedAt,
    label,
    mode: result.mode,
    tiuPercent:
      result.categories.TIU.totalQuestions > 0 ? result.categories.TIU.percentage : null,
    twkPercent:
      result.categories.TWK.totalQuestions > 0 ? result.categories.TWK.percentage : null,
    tkpPercent:
      result.categories.TKP.totalQuestions > 0 ? result.categories.TKP.percentage : null,
    totalScore: result.totalScore,
    maxScore: result.maxTotalScore,
  };
}

export function validateQuestionBankPayload(data: unknown): {
  valid: boolean;
  questions?: Question[];
  error?: string;
} {
  if (!Array.isArray(data) || data.length === 0) {
    return { valid: false, error: 'Data JSON harus berupa array berisi daftar soal.' };
  }

  const validated: Question[] = [];
  for (let i = 0; i < data.length; i++) {
    const item = data[i] as Partial<Question>;
    if (!item || typeof item !== 'object') {
      return { valid: false, error: `Item soal ke-${i + 1} bukan objek yang valid.` };
    }
    if (item.category !== 'TIU' && item.category !== 'TWK' && item.category !== 'TKP') {
      return { valid: false, error: `Kategori pada soal ke-${i + 1} harus TIU, TWK, atau TKP.` };
    }
    if (typeof item.question !== 'string' || !item.question.trim()) {
      return { valid: false, error: `Teks pertanyaan pada soal ke-${i + 1} kosong.` };
    }
    if (!Array.isArray(item.options) || item.options.length !== 5) {
      return { valid: false, error: `Soal ke-${i + 1} harus memiliki tepat 5 opsi jawaban (A–E).` };
    }
    for (let o = 0; o < 5; o++) {
      const opt = item.options[o];
      if (!opt || typeof opt.text !== 'string' || typeof opt.score !== 'number') {
        return { valid: false, error: `Opsi ke-${o + 1} pada soal ke-${i + 1} tidak lengkap.` };
      }
    }
    const correctIndex =
      typeof item.correctIndex === 'number' && item.correctIndex >= 0 && item.correctIndex < 5
        ? item.correctIndex
        : item.options.reduce((best, opt, idx, arr) => (opt.score > arr[best].score ? idx : best), 0);

    validated.push({
      id: typeof item.id === 'string' && item.id.trim() ? item.id.trim() : `${item.category.toLowerCase()}-${i + 1}`,
      category: item.category,
      topic: typeof item.topic === 'string' && item.topic.trim() ? item.topic.trim() : item.category,
      question: item.question.trim(),
      options: item.options.map((opt) => ({
        text: opt.text.trim(),
        score: opt.score,
        reason: typeof opt.reason === 'string' ? opt.reason.trim() : undefined,
      })),
      correctIndex,
      explanation:
        typeof item.explanation === 'string' && item.explanation.trim()
          ? item.explanation.trim()
          : 'Pembahasan tersedia sesuai standar SKD CAT BKN.',
    });
  }

  return { valid: true, questions: validated };
}

export function formatSecondsClock(seconds: number): string {
  const safe = Math.max(0, Math.floor(seconds));
  const hrs = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  if (hrs > 0) {
    return `${pad(hrs)}:${pad(mins)}:${pad(secs)}`;
  }
  return `${pad(mins)}:${pad(secs)}`;
}

export function resolveInitialScreen(search: string): 'auth' | 'home' {
  try {
    const params = new URLSearchParams(search);
    if (params.get('autostart') === '1') {
      return 'home';
    }
  } catch {
    // Ignore malformed query strings
  }
  return 'auth';
}
