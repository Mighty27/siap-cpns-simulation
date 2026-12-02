import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  Flag,
  Loader2,
  Lock,
  SkipForward,
  X,
} from 'lucide-react';
import { QuizMode, SessionQuestion, UserAnswer } from '../types/cpns';
import {
  canLockDraftAnswer,
  countPendingQuestions,
  findNextSkippedIndex,
  formatSecondsClock,
  gradeAnswer,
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
  const [answers, setAnswers] = useState<UserAnswer[]>(() =>
    questions.map((q) => ({
      questionId: q.id,
      selectedOptionIdx: null,
      status: 'unanswered',
      earnedScore: 0,
    }))
  );
  const [draftSelections, setDraftSelections] = useState<Array<number | null>>(() =>
    questions.map(() => null)
  );
  const [secondsLeft, setSecondsLeft] = useState(initialSeconds);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [showPendingModal, setShowPendingModal] = useState(false);
  const [isSubmittingFinish, setIsSubmittingFinish] = useState(false);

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
    if (timerEnabled && secondsLeft === 0) {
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

  const isAnswered = currentAns.status === 'correct' || currentAns.status === 'wrong';
  const currentDraftIdx = draftSelections[currentIndex] ?? null;
  const canLock = canLockDraftAnswer(currentDraftIdx, currentAns.status);

  const handleSelectOption = (optIdx: number) => {
    if (isAnswered) return;
    setDraftSelections((prev) => prev.map((val, idx) => (idx === currentIndex ? optIdx : val)));
  };

  const handleConfirmAnswer = () => {
    if (!canLock || currentDraftIdx === null) return;
    const graded = gradeAnswer(currentQ, currentDraftIdx);
    setAnswers((prev) => prev.map((a, idx) => (idx === currentIndex ? graded : a)));
  };

  const handleSkipQuestion = () => {
    if (!isAnswered) {
      setAnswers((prev) =>
        prev.map((a, idx) => (idx === currentIndex ? { ...a, status: 'skipped' } : a))
      );
    }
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
    if (isSubmittingFinish) return;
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
      {/* Session Status Bar (No API buttons) */}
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
        {/* Left: Question & Instant Explanation */}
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

            {/* Options A-E */}
            <div className="mt-6 flex flex-col gap-2.5" role="radiogroup" aria-label="Pilihan jawaban">
              {currentQ.options.map((opt, oIdx) => {
                const isSelected = isAnswered
                  ? currentAns.selectedOptionIdx === oIdx
                  : currentDraftIdx === oIdx;
                const isOptimalOption =
                  currentQ.category === 'TKP'
                    ? opt.score === 5
                    : oIdx === currentQ.correctIndex;

                let cardStyle =
                  'border-[#e2dfd7] bg-white hover:border-[#1d5b4c] hover:bg-[#f6f9f8] dark:border-[#2a3832] dark:bg-[#121816] dark:hover:border-[#45c4a3] dark:hover:bg-[#192420]';

                if (isAnswered) {
                  if (isOptimalOption) {
                    cardStyle =
                      'border-[#059669] bg-[#ecfdf5] text-[#064e3b] dark:border-[#34d399] dark:bg-[#064e3b]/40 dark:text-[#ecfdf5]';
                  } else if (isSelected && !isOptimalOption) {
                    cardStyle =
                      currentQ.category === 'TKP'
                        ? 'border-[#d97706] bg-[#fffbeb] text-[#78350f] dark:border-[#fbbf24] dark:bg-[#451a03]/40 dark:text-[#fef3c7]'
                        : 'border-[#dc2626] bg-[#fef2f2] text-[#7f1d1d] dark:border-[#f87171] dark:bg-[#450a0a]/45 dark:text-[#fee2e2]';
                  }
                } else if (isSelected) {
                  cardStyle =
                    'border-[#1d5b4c] bg-[#eef5f2] ring-1 ring-[#1d5b4c] dark:border-[#45c4a3] dark:bg-[#182924] dark:ring-[#45c4a3]';
                }

                return (
                  <button
                    key={oIdx}
                    type="button"
                    role="radio"
                    aria-checked={isSelected}
                    disabled={isAnswered}
                    onClick={() => handleSelectOption(oIdx)}
                    className={`flex w-full items-start gap-3.5 rounded-lg border px-4 py-3.5 text-left transition-colors ${
                      isAnswered ? 'cursor-default' : 'cursor-pointer'
                    } ${cardStyle}`}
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
                    {!isAnswered && isSelected && (
                      <span className="ml-2 shrink-0 self-center text-[11px] font-semibold text-[#1d5b4c] dark:text-[#45c4a3]">
                        Dipilih
                      </span>
                    )}
                    {isAnswered && currentQ.category === 'TKP' && (
                      <span className="ml-2 shrink-0 font-mono text-xs font-semibold tabular-nums opacity-85">
                        +{opt.score}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            {/* Konfirmasi Kunci Jawaban User */}
            {!isAnswered && (
              <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[#e2dfd7] bg-[#f6f4ef] px-4 py-3.5 dark:border-[#2a3832] dark:bg-[#121816]">
                <p className="text-xs leading-relaxed text-[#4a5550] dark:text-[#a8b5af]">
                  {currentDraftIdx !== null ? (
                    <>
                      Pilihan sementara:{' '}
                      <strong className="font-semibold text-[#18221e] dark:text-[#edf2ef]">
                        Opsi {OPTION_LETTERS[currentDraftIdx]}
                      </strong>{' '}
                      (belum dikunci). Pastikan pilihan Anda sudah tepat sebelum mengunci.
                    </>
                  ) : (
                    'Pilih salah satu opsi A–E di atas, lalu tekan Kunci Jawaban untuk mengonfirmasi.'
                  )}
                </p>
                <button
                  type="button"
                  onClick={handleConfirmAnswer}
                  disabled={!canLock}
                  className="inline-flex items-center gap-2 rounded-lg bg-[#1d5b4c] px-4 py-2.5 text-xs font-semibold text-white shadow-xs transition-colors hover:bg-[#16473b] disabled:cursor-not-allowed disabled:opacity-45 whitespace-nowrap shrink-0 cursor-pointer dark:bg-[#237562] dark:hover:bg-[#1d5b4c]"
                >
                  <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Kunci Jawaban</span>
                </button>
              </div>
            )}

            {/* Kunci Jawaban & Pembahasan Lengkap */}
            {isAnswered && (
              <div
                aria-live="polite"
                className="mt-6 rounded-lg border border-[#d6d2c7] bg-[#f6f4ef] p-5 dark:border-[#2c3a34] dark:bg-[#121816]"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#e2dfd7] pb-2.5 dark:border-[#24302b]">
                  <h3 className="font-display text-sm font-bold text-[#18221e] dark:text-[#edf2ef]">
                    Kunci Jawaban & Pembahasan
                  </h3>
                  <span
                    className={`inline-flex items-center gap-1.5 text-xs font-bold tabular-nums ${
                      currentAns.status === 'correct'
                        ? 'text-[#047857] dark:text-[#34d399]'
                        : 'text-[#b91c1c] dark:text-[#f87171]'
                    }`}
                  >
                    {currentAns.status === 'correct' ? (
                      <Check className="h-3.5 w-3.5" aria-hidden="true" />
                    ) : (
                      <X className="h-3.5 w-3.5" aria-hidden="true" />
                    )}
                    {currentQ.category === 'TKP'
                      ? `Skor Pilihan Anda: ${currentAns.earnedScore} / 5 (Terbaik: ${OPTION_LETTERS[currentQ.correctIndex]})`
                      : currentAns.status === 'correct'
                        ? `Benar (+5 poin) · Kunci: ${OPTION_LETTERS[currentQ.correctIndex]}`
                        : `Salah (0 poin) · Kunci: ${OPTION_LETTERS[currentQ.correctIndex]}`}
                  </span>
                </div>

                <p className="mt-3 text-sm leading-relaxed text-[#2f3a35] dark:text-[#d0dbd6]">
                  {currentQ.explanation}
                </p>

                {/* Skor 1-5 & alasan tiap opsi A-E untuk TKP */}
                {currentQ.category === 'TKP' && (
                  <div className="mt-4 border-t border-[#e2dfd7] pt-3.5 dark:border-[#24302b]">
                    <p className="text-xs font-semibold text-[#4a5550] dark:text-[#9aa8a2]">
                      Rincian Skor (1–5) & Alasan Tiap Opsi A–E:
                    </p>
                    <ul className="mt-2.5 flex flex-col gap-2">
                      {currentQ.options.map((opt, idx) => (
                        <li
                          key={idx}
                          className="rounded-md border border-[#e2dfd7] bg-white px-3 py-2 text-xs leading-relaxed dark:border-[#24302b] dark:bg-[#171f1c]"
                        >
                          <div className="flex items-center justify-between gap-2 font-semibold text-[#18221e] dark:text-[#edf2ef]">
                            <span>Opsi {OPTION_LETTERS[idx]}</span>
                            <span className="font-mono text-[#1d5b4c] tabular-nums dark:text-[#45c4a3]">
                              Skor {opt.score}
                            </span>
                          </div>
                          <p className="mt-1 text-[#4a5550] dark:text-[#a8b5af]">
                            {opt.reason || `Penilaian aspek ${currentQ.topic} dengan bobot ${opt.score} poin.`}
                          </p>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            )}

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
                  <span>Selesai & Lihat Hasil</span>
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
              Klik nomor untuk berpindah soal secara langsung
            </p>

            <div className="mt-4 grid grid-cols-5 gap-2">
              {questions.map((q, idx) => {
                const ans = answers[idx];
                const isActive = idx === currentIndex;

                let cellClass =
                  'border-[#d6d2c7] bg-[#efece4] text-[#4a5550] dark:border-[#2c3a34] dark:bg-[#222d28] dark:text-[#a8b5af]';
                let statusLabel = 'Belum dijawab';
                let marker = '';

                if (ans.status === 'correct') {
                  cellClass =
                    'border-[#059669] bg-[#d1fae5] text-[#065f46] dark:border-[#10b981] dark:bg-[#064e3b] dark:text-[#a7f3d0]';
                  statusLabel = q.category === 'TKP' ? 'Skor 5' : 'Benar';
                  marker = '✓';
                } else if (ans.status === 'wrong') {
                  cellClass =
                    'border-[#dc2626] bg-[#fee2e2] text-[#991b1b] dark:border-[#ef4444] dark:bg-[#7f1d1d]/70 dark:text-[#fecaca]';
                  statusLabel = q.category === 'TKP' ? `Skor ${ans.earnedScore}` : 'Salah';
                  marker = '!';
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
                      isActive ? 'ring-2 ring-[#1d5b4c] ring-offset-2 ring-offset-[#fbfaf7] dark:ring-[#45c4a3] dark:ring-offset-[#171f1c]' : ''
                    }`}
                  >
                    <span>{idx + 1}</span>
                    {marker && (
                      <span className="ml-0.5 text-[10px] leading-none" aria-hidden="true">
                        {marker}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            {/* Non-hue-only Legend */}
            <div className="mt-5 grid grid-cols-2 gap-2 border-t border-[#e8e5dd] pt-4 text-[11px] text-[#4a5550] dark:border-[#24302b] dark:text-[#a8b5af]">
              <div className="flex items-center gap-2">
                <span className="inline-flex h-4 w-4 items-center justify-center rounded border border-[#059669] bg-[#d1fae5] font-mono text-[10px] font-bold text-[#065f46]">
                  ✓
                </span>
                <span>Benar / Skor 5</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="inline-flex h-4 w-4 items-center justify-center rounded border border-[#dc2626] bg-[#fee2e2] font-mono text-[10px] font-bold text-[#991b1b]">
                  !
                </span>
                <span>Salah / Skor &lt;5</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="inline-flex h-4 w-4 items-center justify-center rounded border border-[#d97706] bg-[#fef3c7] font-mono text-[10px] font-bold text-[#92400e]">
                  ~
                </span>
                <span>Dilewati</span>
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
                  . Apakah Anda ingin meninjau soal tertunda terlebih dahulu atau langsung mengumpulkan ujian?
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
