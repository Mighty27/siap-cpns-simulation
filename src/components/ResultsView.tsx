import { ArrowLeft, CheckCircle2, RotateCcw, XCircle } from 'lucide-react';
import { Category, QuizResult } from '../types/cpns';
import { formatSecondsClock } from '../utils/quizLogic';

interface ResultsViewProps {
  result: QuizResult;
  onRetry: () => void;
  onBackHome: () => void;
}

const OPTION_LETTERS = ['A', 'B', 'C', 'D', 'E'] as const;

export function ResultsView({ result, onRetry, onBackHome }: ResultsViewProps) {
  const activeCategories = (['TIU', 'TWK', 'TKP'] as Category[]).filter(
    (cat) => result.categories[cat].totalQuestions > 0
  );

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

      {/* Daftar Evaluasi Khusus (Salah, Dilewati, Belum Dijawab, atau TKP < 5) */}
      <section className="flex flex-col gap-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="font-display text-xl font-bold text-[#18221e] dark:text-[#edf2ef]">
            Evaluasi Khusus ({result.evaluations.length} Soal)
          </h2>
          <p className="text-xs text-[#5c6660] dark:text-[#9aa8a2]">
            Menampilkan soal yang salah, dilewati, belum dijawab, atau TKP dengan skor kurang dari 5
          </p>
        </div>

        {result.evaluations.length === 0 ? (
          <div className="rounded-xl border border-[#a7f3d0] bg-[#ecfdf5] p-6 text-center dark:border-[#065f46] dark:bg-[#064e3b]/40">
            <p className="font-display text-base font-bold text-[#065f46] dark:text-[#6ee7b7]">
              Luar Biasa! Tidak Ada Soal untuk Dievaluasi
            </p>
            <p className="mt-1 text-sm text-[#047857] dark:text-[#a7f3d0]">
              Seluruh soal pada sesi ini berhasil Anda jawab dengan skor maksimal.
            </p>
          </div>
        ) : (
          <div className="flex flex-col gap-4">
            {result.evaluations.map((item) => {
              const { question: q, answer: ans, questionNumber, bestOptionIndex } = item;
              let statusText = 'Belum Dijawab (0 poin)';
              let statusColor = 'text-[#5c6660] dark:text-[#9aa8a2]';

              if (ans.status === 'skipped') {
                statusText = 'Dilewati (0 poin)';
                statusColor = 'text-[#b45309] dark:text-[#fbbf24]';
              } else if (q.category === 'TKP' && ans.selectedOptionIdx !== null) {
                statusText = `Skor TKP ${ans.earnedScore} / 5 (Belum Optimal)`;
                statusColor = 'text-[#b45309] dark:text-[#fbbf24]';
              } else if (ans.status === 'wrong') {
                statusText = 'Jawaban Salah (0 poin)';
                statusColor = 'text-[#b91c1c] dark:text-[#f87171]';
              }

              return (
                <article
                  key={q.id}
                  className="rounded-xl border border-[#e2dfd7] bg-[#fbfaf7] p-6 dark:border-[#26322d] dark:bg-[#171f1c]"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#e8e5dd] pb-3 dark:border-[#24302b]">
                    <div className="flex items-center gap-2 text-xs font-medium text-[#5c6660] dark:text-[#9aa8a2]">
                      <span className="font-mono font-bold text-[#18221e] tabular-nums dark:text-[#edf2ef]">
                        Soal #{questionNumber}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono font-semibold text-[#1d5b4c] dark:text-[#45c4a3]">
                        {q.category}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{q.topic}</span>
                    </div>
                    <span className={`text-xs font-bold tabular-nums ${statusColor}`}>
                      {statusText}
                    </span>
                  </div>

                  <p className="mt-4 text-sm font-medium leading-relaxed text-[#18221e] dark:text-[#edf2ef]">
                    {q.question}
                  </p>

                  <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div className="rounded-lg border border-[#e2dfd7] bg-white p-3.5 text-xs dark:border-[#2a3832] dark:bg-[#121816]">
                      <p className="font-semibold text-[#5c6660] dark:text-[#9aa8a2]">
                        Jawaban Anda
                      </p>
                      <p className="mt-1 text-[#18221e] dark:text-[#edf2ef]">
                        {ans.selectedOptionIdx !== null
                          ? `${OPTION_LETTERS[ans.selectedOptionIdx]}. ${q.options[ans.selectedOptionIdx]?.text}`
                          : 'Tidak ada pilihan yang dikunci'}
                      </p>
                    </div>
                    <div className="rounded-lg border border-[#a7f3d0] bg-[#ecfdf5] p-3.5 text-xs dark:border-[#065f46] dark:bg-[#064e3b]/40">
                      <p className="font-semibold text-[#065f46] dark:text-[#6ee7b7]">
                        {q.category === 'TKP' ? 'Pilihan Terbaik (Skor 5)' : 'Kunci Jawaban Benar'}
                      </p>
                      <p className="mt-1 text-[#064e3b] dark:text-[#ecfdf5]">
                        {OPTION_LETTERS[bestOptionIndex]}. {q.options[bestOptionIndex]?.text}
                      </p>
                    </div>
                  </div>

                  <div className="mt-4 text-xs leading-relaxed text-[#3b4540] dark:text-[#c7d3ce]">
                    <span className="font-bold text-[#18221e] dark:text-[#edf2ef]">Pembahasan: </span>
                    {q.explanation}
                  </div>

                  {q.category === 'TKP' && (
                    <div className="mt-3 grid grid-cols-1 gap-1.5 border-t border-[#e8e5dd] pt-3 text-[11px] dark:border-[#24302b]">
                      {q.options.map((opt, optIdx) => (
                        <div
                          key={optIdx}
                          className="flex items-start justify-between gap-3 text-[#4a5550] dark:text-[#a8b5af]"
                        >
                          <span>
                            <strong className="font-mono text-[#18221e] dark:text-[#edf2ef]">
                              {OPTION_LETTERS[optIdx]} (Skor {opt.score}):
                            </strong>{' '}
                            {opt.reason || opt.text}
                          </span>
                        </div>
                      ))}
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
