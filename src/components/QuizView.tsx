import { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  Flag,
  Loader2,
  SkipForward,
} from 'lucide-react';
import { QuizMode, SessionQuestion, UserAnswer } from '../types/cpns';
import {
  countPendingQuestions,
  createInitialAnswers,
  findNextSkippedIndex,
  formatSecondsClock,
  markQuestionSkipped,
  selectAnswerOption,
} from '../utils/quizLogic';

interface QuizViewProps {
  mode: QuizMode;
  questions: SessionQuestion[];
  timerEnabled: boolean;
  initialSeconds: number;
  onFinishSession: (answers: UserAnswer[], elapsedSeconds: number) => void;
}

const OPTION_LETTERS = ['A', 'B', 'C', 'D', 'E'] as const;

export function QuizView({
  mode,
  questions,
  timerEnabled,
  initialSeconds,
  onFinishSession,
}: QuizViewProps) {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [answers, setAnswers] = useState<UserAnswer[]>(() => createInitialAnswers(questions));
  const [secondsLeft, setSecondsLeft] = useState(initialSeconds);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [showPendingModal, setShowPendingModal] = useState(false);
  const [isSubmittingFinish, setIsSubmittingFinish] = useState(false);
  const hasSubmittedRef = useRef(false);

  useEffect(() => {
    const id = window.setInterval(() => {
      setElapsedSeconds((prev) => prev + 1);
      if (timerEnabled) {
        setSecondsLeft((prev) => {
          if (prev <= 1) {
            window.clearInterval(id);
            return 0;
          }
          return prev - 1;
        });
      }
    }, 1000);
    return () => window.clearInterval(id);
  }, [timerEnabled]);

  useEffect(() => {
    if (timerEnabled && secondsLeft === 0 && !hasSubmittedRef.current) {
      hasSubmittedRef.current = true;
      setIsSubmittingFinish(true);
      onFinishSession(answers, elapsedSeconds);
    }
  }, [timerEnabled, secondsLeft, answers, elapsedSeconds, onFinishSession]);

  const currentQ = questions[currentIndex];
  const currentAns = answers[currentIndex];
  const pending = countPendingQuestions(answers);
  const nextSkippedIdx = findNextSkippedIndex(answers, currentIndex);
  const isLowTime = timerEnabled && initialSeconds > 0 && secondsLeft <= Math.ceil(initialSeconds * 0.2);

  if (!currentQ || !currentAns) {
    return null;
  }

  const handleSelectOption = (optIdx: number) => {
    if (hasSubmittedRef.current) return;
    setAnswers((prev) => selectAnswerOption(prev, currentIndex, currentQ.id, optIdx));
  };

  const handleSkipQuestion = () => {
    setAnswers((prev) => markQuestionSkipped(prev, currentIndex));
    if (currentIndex < questions.length - 1) {
      setCurrentIndex(currentIndex + 1);
    }
  };

  const handleJumpToSkipped = () => {
    if (nextSkippedIdx !== null) {
      setCurrentIndex(nextSkippedIdx);
    }
  };

  const triggerFinish = () => {
    if (hasSubmittedRef.current || isSubmittingFinish) return;
    hasSubmittedRef.current = true;
    setIsSubmittingFinish(true);
    onFinishSession(answers, elapsedSeconds);
  };

  const handleAttemptFinish = () => {
    if (pending.totalPending > 0) {
      setShowPendingModal(true);
    } else {
      triggerFinish();
    }
  };

  const handleJumpToFirstPending = () => {
    const idx = answers.findIndex((a) => a.status === 'skipped' || a.status === 'unanswered');
    setShowPendingModal(false);
    if (idx >= 0) {
      setCurrentIndex(idx);
    }
  };

  const answeredTotal = questions.length - pending.totalPending;

  return (
    <main className="mx-auto flex w-full max-w-6xl flex-col gap-6 px-4 py-6 sm:px-6 sm:py-8">
      {/* Session Status Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-[#e2dfd7] bg-[#fbfaf7] px-5 py-3.5 dark:border-[#26322d] dark:bg-[#171f1c]">
        <div className="flex flex-wrap items-center gap-3 text-sm">
          <span className="font-display font-bold text-[#18221e] dark:text-[#edf2ef]">
            {mode === 'SKD' ? 'Try Out SKD CAT' : `Latihan Subtes ${mode}`}
          </span>
          <span className="text-[#8e9691]" aria-hidden="true">·</span>
          <span className="text-xs font-medium text-[#5c6660] tabular-nums dark:text-[#9aa8a2]">
            Terjawab {answeredTotal} dari {questions.length} soal
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {timerEnabled ? (
            <div
              aria-live="polite"
              className={`inline-flex items-center gap-2 rounded-lg border px-3 py-1.5 font-mono text-sm font-semibold tabular-nums ${
                isLowTime
                  ? 'border-[#fecaca] bg-[#fef2f2] text-[#b91c1c] dark:border-[#7f1d1d] dark:bg-[#451a1a] dark:text-[#fca5a5]'
                  : 'border-[#d6d2c7] bg-white text-[#18221e] dark:border-[#2c3a34] dark:bg-[#121816] dark:text-[#edf2ef]'
              }`}
            >
              <Clock className="h-4 w-4" aria-hidden="true" />
              <span>{formatSecondsClock(secondsLeft)}</span>
            </div>
          ) : (
            <span className="text-xs font-medium text-[#5c6660] dark:text-[#9aa8a2]">
              Mode Tanpa Batas Waktu
            </span>
          )}

          <button
            type="button"
            onClick={handleAttemptFinish}
            disabled={isSubmittingFinish}
            className="inline-flex items-center gap-2 rounded-lg bg-[#1d5b4c] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#16473b] disabled:opacity-60 whitespace-nowrap cursor-pointer dark:bg-[#237562] dark:hover:bg-[#1d5b4c]"
          >
            {isSubmittingFinish ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
            ) : (
              <Flag className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            <span>{isSubmittingFinish ? 'Menghitung...' : 'Selesai Ujian'}</span>
          </button>
        </div>
      </div>

      {/* Main 2-Column CAT Workspace */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
        {/* Left: Question & Editable Options */}
        <section className="flex flex-col gap-5 lg:col-span-8">
          <div className="rounded-xl border border-[#e2dfd7] bg-[#fbfaf7] p-6 sm:p-7 dark:border-[#26322d] dark:bg-[#171f1c]">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#e8e5dd] pb-3.5 dark:border-[#24302b]">
              <div className="flex items-center gap-2 text-xs font-medium text-[#5c6660] dark:text-[#9aa8a2]">
                <span className="font-mono font-semibold text-[#1d5b4c] dark:text-[#45c4a3]">
                  {currentQ.category}
                </span>
                <span aria-hidden="true">·</span>
                <span>{currentQ.topic}</span>
              </div>
              <span className="font-mono text-xs font-semibold text-[#4a5550] tabular-nums dark:text-[#a8b5af]">
                Soal {currentIndex + 1} / {questions.length}
              </span>
            </div>

            <h2 className="mt-5 text-base font-medium leading-relaxed text-[#18221e] sm:text-[17px] dark:text-[#edf2ef]">
              {currentQ.question}
            </h2>

            {/* Options A-E (Dapat dipilih dan diubah bebas hingga selesai ujian/waktu habis) */}
            <div className="mt-6 flex flex-col gap-2.5" role="radiogroup" aria-label="Pilihan jawaban">
              {currentQ.options.map((opt, oIdx) => {
                const isSelected = currentAns.selectedOptionIdx === oIdx;

                const cardStyle = isSelected
                  ? 'border-[#1d5b4c] bg-[#eef5f2] ring-1 ring-[#1d5b4c] text-[#18221e] dark:border-[#45c4a3] dark:bg-[#182924] dark:ring-[#45c4a3] dark:text-[#edf2ef]'
                  : 'border-[#e2dfd7] bg-white hover:border-[#1d5b4c] hover:bg-[#f6f9f8] dark:border-[#2a3832] dark:bg-[#121816] dark:hover:border-[#45c4a3] dark:hover:bg-[#192420]';

                return (
                  <button
                    key={oIdx}
                    type="button"
                    role="radio"
                    aria-checked={isSelected}
                    onClick={() => handleSelectOption(oIdx)}
                    className={`flex w-full items-start gap-3.5 rounded-lg border px-4 py-3.5 text-left transition-colors cursor-pointer ${cardStyle}`}
                  >
                    <span
                      className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-md border font-mono text-xs font-bold ${
                        isSelected
                          ? 'border-[#1d5b4c] bg-[#1d5b4c] text-white dark:border-[#45c4a3] dark:bg-[#237562]'
                          : 'border-[#d6d2c7] bg-[#f6f4ef] text-[#4a5550] dark:border-[#34443d] dark:bg-[#1a2420] dark:text-[#b4c2bc]'
                      }`}
                    >
                      {OPTION_LETTERS[oIdx]}
                    </span>
                    <span className="flex-1 text-sm leading-relaxed">{opt.text}</span>
                    {isSelected && (
                      <span className="ml-2 inline-flex shrink-0 items-center gap-1 self-center text-[11px] font-semibold text-[#1d5b4c] dark:text-[#45c4a3]">
                        <Check className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Dipilih</span>
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            {/* Info Editability Notice (Tanpa penguncian & tanpa pembocoran pembahasan) */}
            <div className="mt-5 rounded-lg border border-[#e2dfd7] bg-[#f6f4ef] px-4 py-3 text-xs leading-relaxed text-[#4a5550] dark:border-[#2a3832] dark:bg-[#121816] dark:text-[#a8b5af]">
              {currentAns.selectedOptionIdx !== null ? (
                <span>
                  Jawaban aktif:{' '}
                  <strong className="font-semibold text-[#18221e] dark:text-[#edf2ef]">
                    Opsi {OPTION_LETTERS[currentAns.selectedOptionIdx]}
                  </strong>
                  . Anda dapat meninjau ulang dan mengubah pilihan kapan saja hingga menekan{' '}
                  <strong className="font-semibold text-[#18221e] dark:text-[#edf2ef]">
                    Selesai Ujian
                  </strong>{' '}
                  atau waktu habis. Pembahasan lengkap ditampilkan setelah ujian selesai.
                </span>
              ) : (
                <span>
                  Pilih salah satu opsi A–E di atas. Semua jawaban masih bebas diubah hingga ujian diselesaikan atau waktu berakhir.
                </span>
              )}
            </div>

            {/* Question Action Controls */}
            <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-[#e8e5dd] pt-5 dark:border-[#24302b]">
              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => setCurrentIndex((prev) => Math.max(0, prev - 1))}
                  disabled={currentIndex === 0}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#d6d2c7] bg-white px-3.5 py-2 text-xs font-semibold text-[#18221e] transition-colors hover:bg-[#efece4] disabled:opacity-45 cursor-pointer dark:border-[#2c3a34] dark:bg-[#121816] dark:text-[#edf2ef] dark:hover:bg-[#1e2824]"
                >
                  <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                  <span>Sebelumnya</span>
                </button>

                <button
                  type="button"
                  onClick={handleSkipQuestion}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#e5c07b] bg-[#fffbeb] px-3.5 py-2 text-xs font-semibold text-[#92400e] transition-colors hover:bg-[#fef3c7] cursor-pointer dark:border-[#78350f] dark:bg-[#451a03]/50 dark:text-[#fcd34d] dark:hover:bg-[#78350f]/50"
                >
                  <SkipForward className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Lewati Soal</span>
                </button>

                {pending.skippedCount > 0 && (
                  <button
                    type="button"
                    onClick={handleJumpToSkipped}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#d6d2c7] bg-white px-3.5 py-2 text-xs font-semibold text-[#92400e] transition-colors hover:bg-[#fffbeb] cursor-pointer dark:border-[#3c3018] dark:bg-[#121816] dark:text-[#fbbf24] dark:hover:bg-[#2b200d]"
                  >
                    <span>Lompat ke Soal Dilewati ({pending.skippedCount})</span>
                  </button>
                )}
              </div>

              {currentIndex < questions.length - 1 ? (
                <button
                  type="button"
                  onClick={() => setCurrentIndex((prev) => Math.min(questions.length - 1, prev + 1))}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#1d5b4c] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#16473b] cursor-pointer dark:bg-[#237562] dark:hover:bg-[#1d5b4c]"
                >
                  <span>Berikutnya</span>
                  <ChevronRight className="h-4 w-4" aria-hidden="true" />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handleAttemptFinish}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#1d5b4c] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#16473b] cursor-pointer dark:bg-[#237562] dark:hover:bg-[#1d5b4c]"
                >
                  <Flag className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Selesai &amp; Lihat Hasil</span>
                </button>
              )}
            </div>
          </div>
        </section>

        {/* Right: Interactive Question Navigation Grid */}
        <aside className="lg:col-span-4">
          <div className="rounded-xl border border-[#e2dfd7] bg-[#fbfaf7] p-5 dark:border-[#26322d] dark:bg-[#171f1c]">
            <h3 className="font-display text-sm font-bold text-[#18221e] dark:text-[#edf2ef]">
              Navigasi Nomor Soal
            </h3>
            <p className="mt-1 text-xs text-[#5c6660] tabular-nums dark:text-[#9aa8a2]">
              Klik nomor untuk memeriksa atau mengubah jawaban secara langsung
            </p>

            <div className="mt-4 grid grid-cols-5 gap-2">
              {questions.map((q, idx) => {
                const ans = answers[idx];
                const isActive = idx === currentIndex;

                let cellClass =
                  'border-[#d6d2c7] bg-[#efece4] text-[#4a5550] dark:border-[#2c3a34] dark:bg-[#222d28] dark:text-[#a8b5af]';
                let statusLabel = 'Belum dijawab';
                let marker = '';

                if (ans.status === 'answered' || ans.status === 'correct' || ans.status === 'wrong') {
                  cellClass =
                    'border-[#1d5b4c] bg-[#e2efe9] text-[#144337] dark:border-[#3da88e] dark:bg-[#14332b] dark:text-[#a7f3d0]';
                  const letter =
                    ans.selectedOptionIdx !== null ? OPTION_LETTERS[ans.selectedOptionIdx] : '';
                  statusLabel = letter ? `Dijawab (${letter})` : 'Dijawab';
                  marker = letter || '✓';
                } else if (ans.status === 'skipped') {
                  cellClass =
                    'border-[#d97706] bg-[#fef3c7] text-[#92400e] dark:border-[#f59e0b] dark:bg-[#78350f]/70 dark:text-[#fde68a]';
                  statusLabel = 'Dilewati';
                  marker = '~';
                }

                return (
                  <button
                    key={q.id}
                    type="button"
                    onClick={() => setCurrentIndex(idx)}
                    aria-label={`Soal nomor ${idx + 1}: ${statusLabel}`}
                    aria-current={isActive ? 'step' : undefined}
                    className={`relative flex h-10 items-center justify-center rounded-lg border font-mono text-xs font-bold tabular-nums transition-transform cursor-pointer ${cellClass} ${
                      isActive
                        ? 'ring-2 ring-[#1d5b4c] ring-offset-2 ring-offset-[#fbfaf7] dark:ring-[#45c4a3] dark:ring-offset-[#171f1c]'
                        : ''
                    }`}
                  >
                    <span>{idx + 1}</span>
                    {marker && (
                      <span className="ml-0.5 text-[10px] leading-none opacity-85" aria-hidden="true">
                        ·{marker}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            {/* Non-hue-only Legend */}
            <div className="mt-5 grid grid-cols-1 gap-2 border-t border-[#e8e5dd] pt-4 text-[11px] text-[#4a5550] sm:grid-cols-3 lg:grid-cols-1 dark:border-[#24302b] dark:text-[#a8b5af]">
              <div className="flex items-center gap-2">
                <span className="inline-flex h-4 w-4 items-center justify-center rounded border border-[#1d5b4c] bg-[#e2efe9] font-mono text-[10px] font-bold text-[#144337] dark:border-[#3da88e] dark:bg-[#14332b] dark:text-[#a7f3d0]">
                  A
                </span>
                <span>Sudah dijawab (dapat diubah)</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="inline-flex h-4 w-4 items-center justify-center rounded border border-[#d97706] bg-[#fef3c7] font-mono text-[10px] font-bold text-[#92400e]">
                  ~
                </span>
                <span>Dilewati sementara</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="inline-flex h-4 w-4 items-center justify-center rounded border border-[#d6d2c7] bg-[#efece4] font-mono text-[10px] font-bold text-[#4a5550]">
                  ·
                </span>
                <span>Belum dijawab</span>
              </div>
            </div>
          </div>
        </aside>
      </div>

      {/* Confirmation Modal for Pending Questions */}
      {showPendingModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-labelledby="pending-dialog-title"
        >
          <div className="w-full max-w-md rounded-xl border border-[#d6d2c7] bg-[#fbfaf7] p-6 shadow-xl dark:border-[#2c3a34] dark:bg-[#171f1c]">
            <div className="flex items-start gap-3">
              <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-[#d97706]" aria-hidden="true" />
              <div>
                <h2
                  id="pending-dialog-title"
                  className="font-display text-lg font-bold text-[#18221e] dark:text-[#edf2ef]"
                >
                  Masih Ada Soal Tertunda
                </h2>
                <p className="mt-2 text-sm leading-relaxed text-[#4a5550] dark:text-[#a8b5af]">
                  Terdapat{' '}
                  <strong className="tabular-nums text-[#18221e] dark:text-[#edf2ef]">
                    {pending.unansweredCount} soal belum dijawab
                  </strong>{' '}
                  dan{' '}
                  <strong className="tabular-nums text-[#18221e] dark:text-[#edf2ef]">
                    {pending.skippedCount} soal dilewati
                  </strong>
                  . Apakah Anda ingin meninjau soal tertunda terlebih dahulu atau langsung menyelesaikan ujian?
                </p>
              </div>
            </div>

            <div className="mt-6 flex flex-wrap items-center justify-end gap-3">
              <button
                type="button"
                onClick={handleJumpToFirstPending}
                className="rounded-lg border border-[#d6d2c7] bg-white px-4 py-2 text-xs font-semibold text-[#18221e] hover:bg-[#efece4] cursor-pointer dark:border-[#2c3a34] dark:bg-[#1e2824] dark:text-[#edf2ef]"
              >
                Tinjau Soal Tertunda
              </button>
              <button
                type="button"
                disabled={isSubmittingFinish}
                onClick={() => {
                  setShowPendingModal(false);
                  triggerFinish();
                }}
                className="inline-flex items-center gap-2 rounded-lg bg-[#1d5b4c] px-4 py-2 text-xs font-semibold text-white hover:bg-[#16473b] disabled:opacity-60 cursor-pointer dark:bg-[#237562] dark:hover:bg-[#1d5b4c]"
              >
                {isSubmittingFinish && <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />}
                <span>{isSubmittingFinish ? 'Menghitung...' : 'Kumpulkan Sekarang'}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
