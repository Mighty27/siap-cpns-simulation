import { useState } from 'react';
import {
  ArrowLeft,
  Check,
  CheckCircle2,
  ChevronDown,
  RotateCcw,
  X,
  XCircle,
} from 'lucide-react';
import { Category, QuizEvaluationItem, QuizResult } from '../types/cpns';
import { formatSecondsClock } from '../utils/quizLogic';

interface ResultsViewProps {
  result: QuizResult;
  onRetry: () => void;
  onBackHome: () => void;
}

type ReviewFilter = 'all' | 'needs_review' | 'optimal';

const OPTION_LETTERS = ['A', 'B', 'C', 'D', 'E'] as const;

function getReviewStatusMeta(item: QuizEvaluationItem) {
  const { question: q, answer: ans } = item;
  if (ans.status === 'skipped') {
    return {
      text: 'Dilewati (0 poin)',
      colorClass: 'text-[#b45309] dark:text-[#fbbf24]',
      isOptimal: false,
    };
  }
  if (ans.status === 'unanswered' || ans.selectedOptionIdx === null) {
    return {
      text: 'Belum Dijawab (0 poin)',
      colorClass: 'text-[#5c6660] dark:text-[#9aa8a2]',
      isOptimal: false,
    };
  }
  if (q.category === 'TKP') {
    if (ans.earnedScore === 5) {
      return {
        text: 'Skor TKP 5 / 5 (Optimal)',
        colorClass: 'text-[#047857] dark:text-[#34d399]',
        isOptimal: true,
      };
    }
    return {
      text: `Skor TKP ${ans.earnedScore} / 5`,
      colorClass: 'text-[#b45309] dark:text-[#fbbf24]',
      isOptimal: false,
    };
  }
  if (ans.status === 'correct') {
    return {
      text: 'Benar (+5 poin)',
      colorClass: 'text-[#047857] dark:text-[#34d399]',
      isOptimal: true,
    };
  }
  return {
    text: 'Salah (0 poin)',
    colorClass: 'text-[#b91c1c] dark:text-[#f87171]',
    isOptimal: false,
  };
}

export function ResultsView({ result, onRetry, onBackHome }: ResultsViewProps) {
  const [filter, setFilter] = useState<ReviewFilter>('all');
  const [openQuestionIds, setOpenQuestionIds] = useState<string[]>([]);

  const activeCategories = (['TIU', 'TWK', 'TKP'] as Category[]).filter(
    (cat) => result.categories[cat].totalQuestions > 0
  );

  const allReviews = result.reviews?.length > 0 ? result.reviews : result.evaluations;
  const optimalCount = allReviews.filter((item) => getReviewStatusMeta(item).isOptimal).length;
  const needsReviewCount = allReviews.length - optimalCount;

  const visibleReviews = allReviews.filter((item) => {
    const { isOptimal } = getReviewStatusMeta(item);
    if (filter === 'needs_review') return !isOptimal;
    if (filter === 'optimal') return isOptimal;
    return true;
  });

  const toggleQuestionDropdown = (questionKey: string) => {
    setOpenQuestionIds((prev) =>
      prev.includes(questionKey) ? prev.filter((id) => id !== questionKey) : [...prev, questionKey]
    );
  };

  const allVisibleKeys = visibleReviews.map((item) => `${item.questionNumber}-${item.question.id}`);
  const allVisibleExpanded =
    allVisibleKeys.length > 0 && allVisibleKeys.every((k) => openQuestionIds.includes(k));

  const handleToggleAllVisible = () => {
    if (allVisibleExpanded) {
      setOpenQuestionIds((prev) => prev.filter((k) => !allVisibleKeys.includes(k)));
    } else {
      setOpenQuestionIds((prev) => Array.from(new Set([...prev, ...allVisibleKeys])));
    }
  };

  return (
    <main className="mx-auto flex w-full max-w-6xl flex-col gap-8 px-4 py-8 sm:px-6 sm:py-10">
      {/* Summary Header Card */}
      <section className="rounded-xl border border-[#e2dfd7] bg-[#fbfaf7] p-6 sm:p-8 dark:border-[#26322d] dark:bg-[#171f1c]">
        <div className="flex flex-col justify-between gap-6 md:flex-row md:items-center">
          <div>
            <div className="inline-flex items-center gap-2 text-xs font-bold">
              {result.overallPassed ? (
                <span className="inline-flex items-center gap-1.5 text-[#047857] dark:text-[#34d399]">
                  <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                  Memenuhi Ambang Batas Proporsional BKN
                </span>
              ) : (
                <span className="inline-flex items-center gap-1.5 text-[#b91c1c] dark:text-[#f87171]">
                  <XCircle className="h-4 w-4" aria-hidden="true" />
                  Belum Memenuhi Ambang Batas Proporsional
                </span>
              )}
            </div>

            <h1 className="mt-2 font-display text-2xl font-bold text-[#18221e] sm:text-3xl dark:text-[#edf2ef]">
              Hasil {result.mode === 'SKD' ? 'Try Out SKD Gabungan' : `Latihan Subtes ${result.mode}`}
            </h1>
            <p className="mt-1.5 text-sm text-[#5c6660] tabular-nums dark:text-[#9aa8a2]">
              Terjawab {result.answeredCount} / {result.totalQuestions} soal · Dilewati {result.skippedCount} · Waktu {formatSecondsClock(result.durationSeconds)}
            </p>
          </div>

          <div className="flex items-baseline gap-6 border-t border-[#e8e5dd] pt-4 md:border-t-0 md:pt-0 dark:border-[#24302b]">
            <div>
              <p className="text-xs font-medium text-[#5c6660] dark:text-[#9aa8a2]">Skor Total</p>
              <p className="font-mono text-3xl font-bold text-[#1d5b4c] tabular-nums dark:text-[#45c4a3]">
                {result.totalScore}
                <span className="text-base font-normal text-[#5c6660] dark:text-[#9aa8a2]">
                  /{result.maxTotalScore}
                </span>
              </p>
            </div>
            <div>
              <p className="text-xs font-medium text-[#5c6660] dark:text-[#9aa8a2]">Ketuntasan</p>
              <p className="font-mono text-3xl font-bold text-[#18221e] tabular-nums dark:text-[#edf2ef]">
                {result.completionPercentage}%
              </p>
            </div>
          </div>
        </div>

        <div className="mt-6 flex flex-wrap items-center gap-3 border-t border-[#e8e5dd] pt-5 dark:border-[#24302b]">
          <button
            type="button"
            onClick={onRetry}
            className="inline-flex items-center gap-2 rounded-lg bg-[#1d5b4c] px-4 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-[#16473b] cursor-pointer dark:bg-[#237562] dark:hover:bg-[#1d5b4c]"
          >
            <RotateCcw className="h-4 w-4" aria-hidden="true" />
            <span>Ulangi Sesi Ini</span>
          </button>
          <button
            type="button"
            onClick={onBackHome}
            className="inline-flex items-center gap-2 rounded-lg border border-[#d6d2c7] bg-white px-4 py-2.5 text-xs font-semibold text-[#18221e] transition-colors hover:bg-[#efece4] cursor-pointer dark:border-[#2c3a34] dark:bg-[#121816] dark:text-[#edf2ef] dark:hover:bg-[#1e2824]"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>Kembali ke Beranda</span>
          </button>
        </div>
      </section>

      {/* Rincian Skor per Kategori */}
      <section className="flex flex-col gap-4">
        <h2 className="font-display text-xl font-bold text-[#18221e] dark:text-[#edf2ef]">
          Rincian Skor per Kategori
        </h2>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          {activeCategories.map((cat) => {
            const summary = result.categories[cat];
            return (
              <div
                key={cat}
                className="rounded-xl border border-[#e2dfd7] bg-[#fbfaf7] p-5 dark:border-[#26322d] dark:bg-[#171f1c]"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-sm font-bold text-[#1d5b4c] dark:text-[#45c4a3]">
                    {cat}
                  </span>
                  <span
                    className={`text-xs font-bold ${
                      summary.passed
                        ? 'text-[#047857] dark:text-[#34d399]'
                        : 'text-[#b91c1c] dark:text-[#f87171]'
                    }`}
                  >
                    {summary.passed ? 'Memenuhi' : 'Perlu Latihan'}
                  </span>
                </div>

                <div className="mt-3 flex items-baseline justify-between">
                  <span className="font-mono text-2xl font-bold text-[#18221e] tabular-nums dark:text-[#edf2ef]">
                    {summary.score} / {summary.maxScore}
                  </span>
                  <span className="font-mono text-xs font-semibold text-[#5c6660] tabular-nums dark:text-[#9aa8a2]">
                    {summary.percentage}%
                  </span>
                </div>

                <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-[#e2dfd7] dark:bg-[#26322d]">
                  <div
                    className={`h-full rounded-full ${
                      summary.passed
                        ? 'bg-[#1d5b4c] dark:bg-[#34d399]'
                        : 'bg-[#dc2626] dark:bg-[#f87171]'
                    }`}
                    style={{ width: `${Math.min(100, summary.percentage)}%` }}
                  />
                </div>

                <p className="mt-3 text-xs text-[#5c6660] tabular-nums dark:text-[#9aa8a2]">
                  {cat === 'TKP'
                    ? `Skor 5 optimal: ${summary.correctOrMaxCount} dari ${summary.totalQuestions} soal`
                    : `Benar: ${summary.correctOrMaxCount} dari ${summary.totalQuestions} soal`}{' '}
                  · Target ≥ {summary.passingThreshold}
                </p>
              </div>
            );
          })}
        </div>
      </section>

      {/* Pembahasan & Penjelasan Lengkap Setiap Soal (Dropdown Interaktif) */}
      <section className="flex flex-col gap-4">
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
          <div>
            <h2 className="font-display text-xl font-bold text-[#18221e] dark:text-[#edf2ef]">
              Pembahasan &amp; Evaluasi Setiap Soal ({allReviews.length} Soal)
            </h2>
            <p className="mt-1 text-xs text-[#5c6660] dark:text-[#9aa8a2]">
              Klik salah satu soal di bawah ini untuk membuka panel dropdown rincian opsi jawaban, kunci benar, dan pembahasan lengkapnya.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0 sm:flex-nowrap">
            <div
              role="group"
              aria-label="Filter daftar pembahasan soal"
              className="inline-flex rounded-lg border border-[#d6d2c7] bg-[#fbfaf7] p-0.5 dark:border-[#2c3a34] dark:bg-[#121816]"
            >
              {(
                [
                  { id: 'all', label: `Semua (${allReviews.length})` },
                  { id: 'needs_review', label: `Evaluasi (${needsReviewCount})` },
                  { id: 'optimal', label: `Tepat (${optimalCount})` },
                ] as const
              ).map((tab) => {
                const active = filter === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setFilter(tab.id)}
                    className={`rounded-md px-3 py-1.5 text-xs font-semibold tabular-nums transition-colors cursor-pointer whitespace-nowrap ${
                      active
                        ? 'bg-[#1d5b4c] text-white dark:bg-[#237562]'
                        : 'text-[#4a5550] hover:text-[#18221e] dark:text-[#9aa8a2] dark:hover:text-[#edf2ef]'
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>

            {visibleReviews.length > 0 && (
              <button
                type="button"
                onClick={handleToggleAllVisible}
                className="rounded-lg border border-[#d6d2c7] bg-white px-3 py-2 text-xs font-semibold text-[#18221e] transition-colors hover:bg-[#efece4] cursor-pointer whitespace-nowrap shrink-0 dark:border-[#2c3a34] dark:bg-[#171f1c] dark:text-[#edf2ef] dark:hover:bg-[#1e2824]"
              >
                {allVisibleExpanded ? 'Tutup Semua' : 'Buka Semua'}
              </button>
            )}
          </div>
        </div>

        {visibleReviews.length === 0 ? (
          <div className="rounded-xl border border-[#e2dfd7] bg-[#fbfaf7] p-6 text-center dark:border-[#26322d] dark:bg-[#171f1c]">
            <p className="font-display text-base font-bold text-[#18221e] dark:text-[#edf2ef]">
              Tidak Ada Soal pada Filter Ini
            </p>
            <p className="mt-1 text-xs text-[#5c6660] dark:text-[#9aa8a2]">
              Pilih tab Semua untuk melihat seluruh soal dan pembahasannya.
            </p>
          </div>
        ) : (
          <div className="flex flex-col gap-3">
            {visibleReviews.map((item) => {
              const { question: q, answer: ans, questionNumber, bestOptionIndex } = item;
              const itemKey = `${questionNumber}-${q.id}`;
              const isOpen = openQuestionIds.includes(itemKey);
              const statusMeta = getReviewStatusMeta(item);
              const panelId = `explanation-panel-${itemKey}`;

              return (
                <article
                  key={itemKey}
                  className="overflow-hidden rounded-xl border border-[#e2dfd7] bg-[#fbfaf7] transition-colors dark:border-[#26322d] dark:bg-[#171f1c]"
                >
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    aria-controls={panelId}
                    onClick={() => toggleQuestionDropdown(itemKey)}
                    className="flex w-full items-start justify-between gap-4 px-5 py-4 text-left transition-colors hover:bg-[#f2efe8] cursor-pointer dark:hover:bg-[#1c2622]"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        <span className="font-mono font-bold text-[#18221e] tabular-nums dark:text-[#edf2ef]">
                          Soal #{questionNumber}
                        </span>
                        <span className="text-[#8e9691]" aria-hidden="true">·</span>
                        <span className="font-mono font-semibold text-[#1d5b4c] dark:text-[#45c4a3]">
                          {q.category}
                        </span>
                        <span className="text-[#8e9691]" aria-hidden="true">·</span>
                        <span className="text-[#5c6660] dark:text-[#9aa8a2]">{q.topic}</span>
                        <span className="text-[#8e9691]" aria-hidden="true">·</span>
                        <span className={`font-bold tabular-nums ${statusMeta.colorClass}`}>
                          {statusMeta.text}
                        </span>
                      </div>

                      <p
                        className={`mt-2 text-sm font-medium leading-relaxed text-[#18221e] dark:text-[#edf2ef] ${
                          isOpen ? '' : 'line-clamp-2'
                        }`}
                      >
                        {q.question}
                      </p>
                    </div>

                    <div className="mt-0.5 flex shrink-0 items-center gap-1.5 text-xs font-semibold text-[#1d5b4c] dark:text-[#45c4a3]">
                      <span className="hidden sm:inline">
                        {isOpen ? 'Tutup Pembahasan' : 'Lihat Pembahasan'}
                      </span>
                      <ChevronDown
                        className={`h-4 w-4 transition-transform duration-200 ${
                          isOpen ? 'rotate-180' : ''
                        }`}
                        aria-hidden="true"
                      />
                    </div>
                  </button>

                  {isOpen && (
                    <div
                      id={panelId}
                      className="border-t border-[#e8e5dd] bg-white px-5 py-5 dark:border-[#24302b] dark:bg-[#121816]"
                    >
                      {/* Ringkasan Pilihan User vs Kunci */}
                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                        <div className="rounded-lg border border-[#e2dfd7] bg-[#fbfaf7] p-3.5 text-xs dark:border-[#2a3832] dark:bg-[#171f1c]">
                          <p className="font-semibold text-[#5c6660] dark:text-[#9aa8a2]">
                            Pilihan Anda
                          </p>
                          <p className="mt-1 leading-relaxed text-[#18221e] dark:text-[#edf2ef]">
                            {ans.selectedOptionIdx !== null
                              ? `${OPTION_LETTERS[ans.selectedOptionIdx]}. ${q.options[ans.selectedOptionIdx]?.text}`
                              : 'Tidak ada pilihan yang dipilih'}
                          </p>
                        </div>
                        <div className="rounded-lg border border-[#a7f3d0] bg-[#ecfdf5] p-3.5 text-xs dark:border-[#065f46] dark:bg-[#064e3b]/40">
                          <p className="font-semibold text-[#065f46] dark:text-[#6ee7b7]">
                            {q.category === 'TKP' ? 'Pilihan Terbaik (Skor 5)' : 'Kunci Jawaban Benar'}
                          </p>
                          <p className="mt-1 leading-relaxed text-[#064e3b] dark:text-[#ecfdf5]">
                            {OPTION_LETTERS[bestOptionIndex]}. {q.options[bestOptionIndex]?.text}
                          </p>
                        </div>
                      </div>

                      {/* Daftar Lengkap 5 Opsi A-E beserta Skor & Alasan */}
                      <div className="mt-4">
                        <p className="text-xs font-semibold text-[#4a5550] dark:text-[#9aa8a2]">
                          Rincian Seluruh Opsi Jawaban (A–E):
                        </p>
                        <ul className="mt-2 flex flex-col gap-2">
                          {q.options.map((opt, optIdx) => {
                            const isUserPick = ans.selectedOptionIdx === optIdx;
                            const isBest = optIdx === bestOptionIndex;

                            let optionBorder =
                              'border-[#e2dfd7] bg-[#fbfaf7] dark:border-[#24302b] dark:bg-[#171f1c]';
                            if (isBest) {
                              optionBorder =
                                'border-[#10b981] bg-[#ecfdf5] dark:border-[#059669] dark:bg-[#064e3b]/35';
                            } else if (isUserPick) {
                              optionBorder =
                                q.category === 'TKP'
                                  ? 'border-[#d97706] bg-[#fffbeb] dark:border-[#b45309] dark:bg-[#451a03]/35'
                                  : 'border-[#dc2626] bg-[#fef2f2] dark:border-[#991b1b] dark:bg-[#450a0a]/40';
                            }

                            return (
                              <li
                                key={optIdx}
                                className={`rounded-lg border px-3.5 py-2.5 text-xs leading-relaxed ${optionBorder}`}
                              >
                                <div className="flex flex-wrap items-start justify-between gap-2">
                                  <div className="flex flex-1 items-start gap-2.5">
                                    <span className="font-mono font-bold text-[#18221e] dark:text-[#edf2ef]">
                                      {OPTION_LETTERS[optIdx]}.
                                    </span>
                                    <span className="flex-1 text-[#18221e] dark:text-[#edf2ef]">
                                      {opt.text}
                                    </span>
                                  </div>
                                  <div className="flex shrink-0 items-center gap-2 font-mono text-[11px] font-bold tabular-nums">
                                    {isUserPick && (
                                      <span className="inline-flex items-center gap-1 text-[#18221e] dark:text-[#edf2ef]">
                                        {isBest ? (
                                          <Check className="h-3 w-3 text-[#047857] dark:text-[#34d399]" aria-hidden="true" />
                                        ) : (
                                          <X className="h-3 w-3 text-[#b91c1c] dark:text-[#f87171]" aria-hidden="true" />
                                        )}
                                        Pilihan Anda
                                      </span>
                                    )}
                                    <span
                                      className={
                                        isBest
                                          ? 'text-[#047857] dark:text-[#34d399]'
                                          : 'text-[#5c6660] dark:text-[#9aa8a2]'
                                      }
                                    >
                                      {q.category === 'TKP'
                                        ? `Skor ${opt.score}`
                                        : isBest
                                          ? '+5'
                                          : '+0'}
                                    </span>
                                  </div>
                                </div>
                                {opt.reason && (
                                  <p className="mt-1.5 border-t border-black/5 pt-1.5 text-[11px] text-[#4a5550] dark:border-white/5 dark:text-[#a8b5af]">
                                    {opt.reason}
                                  </p>
                                )}
                              </li>
                            );
                          })}
                        </ul>
                      </div>

                      {/* Pembahasan Lengkap */}
                      <div className="mt-4 rounded-lg border border-[#e2dfd7] bg-[#f6f4ef] p-4 dark:border-[#24302b] dark:bg-[#171f1c]">
                        <h3 className="font-display text-xs font-bold uppercase tracking-wide text-[#1d5b4c] dark:text-[#45c4a3]">
                          Pembahasan &amp; Penjelasan Detail
                        </h3>
                        <p className="mt-1.5 text-sm leading-relaxed text-[#2f3a35] dark:text-[#d0dbd6]">
                          {q.explanation}
                        </p>
                      </div>
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </section>
    </main>
  );
}
