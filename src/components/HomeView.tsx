import { useState } from 'react';
import { User } from 'firebase/auth';
import { ArrowRight, BookOpen } from 'lucide-react';
import {
  Category,
  FriendRankingRow,
  Question,
  QuizMode,
  QuizSettings,
  ScoreHistoryEntry,
} from '../types/cpns';
import { GenerationProgressState } from '../utils/loadingLogic';
import { SECONDS_PER_QUESTION } from '../utils/quizLogic';
import { FriendsSection } from './FriendsSection';
import { GenerationProgressPanel } from './LoadingIndicator';
import { ScoreProgressChart } from './ScoreProgressChart';

interface HomeViewProps {
  currentUser: User | null;
  onRequireAuthForFriends: () => void;
  questions: Question[];
  settings: QuizSettings;
  onStartQuiz: (mode: QuizMode, count: number | null) => void;
  isGenerating: boolean;
  generationProgress: GenerationProgressState | null;
  generationFeedback: { type: 'success' | 'error'; message: string; detail?: string } | null;
  scoreHistory: ScoreHistoryEntry[];
  isClearingHistory?: boolean;
  onClearHistory: () => void;
  ownFriendCode: string | null;
  leaderboardRows: FriendRankingRow[];
  friendsCount: number;
  isLoadingFriends: boolean;
  removingFriendUid: string | null;
  friendSyncError: string | null;
  onAddFriend: (identifier: string) => Promise<{ added: boolean; message: string }>;
  onRemoveFriend: (friendUid: string) => Promise<void>;
  onRefreshFriendsStats: () => Promise<void>;
}

const SUBTEST_META: Record<
  Category,
  { title: string; subtitle: string; topics: string; passingNote: string }
> = {
  TIU: {
    title: 'Tes Intelegensi Umum',
    subtitle: 'Kemampuan verbal, numerik, dan figural/analitis',
    topics: 'Analogi · Silogisme · Deret · Perbandingan · Analitis',
    passingNote: 'Ambang batas BKN 80/175 (45,7%)',
  },
  TWK: {
    title: 'Tes Wawasan Kebangsaan',
    subtitle: 'Penguasaan pilar negara dan implementasi kebangsaan',
    topics: 'Pancasila · UUD 1945 · NKRI · Integritas · Bahasa Indonesia',
    passingNote: 'Ambang batas BKN 65/150 (43,3%)',
  },
  TKP: {
    title: 'Tes Karakteristik Pribadi',
    subtitle: 'Penilaian perilaku kerja ASN berorientasi pelayanan',
    topics: 'Pelayanan Publik · Jejaring · TIK · Sosial Budaya · Anti Radikalisme',
    passingNote: 'Ambang batas BKN 166/225 (73,8%) · Skala 1–5',
  },
};

export function HomeView({
  currentUser,
  onRequireAuthForFriends,
  questions,
  settings,
  onStartQuiz,
  isGenerating,
  generationProgress,
  generationFeedback,
  scoreHistory,
  isClearingHistory = false,
  onClearHistory,
  ownFriendCode,
  leaderboardRows,
  friendsCount,
  isLoadingFriends,
  removingFriendUid,
  friendSyncError,
  onAddFriend,
  onRemoveFriend,
  onRefreshFriendsStats,
}: HomeViewProps) {
  const [selectedTryoutCount, setSelectedTryoutCount] = useState<45 | 30 | 15>(45);

  const countsByCategory: Record<Category, number> = {
    TIU: questions.filter((q) => q.category === 'TIU').length,
    TWK: questions.filter((q) => q.category === 'TWK').length,
    TKP: questions.filter((q) => q.category === 'TKP').length,
  };

  const tryoutMinutes = Math.round((selectedTryoutCount * SECONDS_PER_QUESTION) / 60);

  return (
    <main
      id="top"
      className="mx-auto w-full max-w-7xl px-4 py-8 sm:px-6 sm:py-10"
    >
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-start">
        {/* Main Study Column */}
        <div className="flex flex-col gap-9 lg:col-span-8">
          {/* Hero + Active Generation Feedback (controls moved to Burger Menu & Navbar) */}
          <section className="flex flex-col gap-5">
            <div className="max-w-3xl">
              <p className="text-xs font-semibold tracking-wide text-[#1d5b4c] dark:text-[#45c4a3]">
                Simulasi SKD CAT BKN · Bank Soal {questions.length} Butir Aktif
              </p>
              <h1
                className="mt-2 font-display text-3xl font-bold tracking-tight text-[#18221e] sm:text-4xl dark:text-[#edf2ef]"
                style={{ textWrap: 'balance' }}
              >
                Latihan Soal CPNS SKD Terstruktur Berbasis Materi Google Drive
              </h1>
              <p className="mt-3 text-base leading-relaxed text-[#4a5550] dark:text-[#a8b5af]">
                Uji kesiapan TIU, TWK, dan TKP dengan simulasi waktu standar CAT, ubah pilihan bebas hingga sesi berakhir, dan pelajari pembahasan detail tiap soal.
              </p>
            </div>

            {isGenerating && generationProgress && (
              <GenerationProgressPanel progress={generationProgress} />
            )}

            {generationFeedback && (
              <div
                role={generationFeedback.type === 'error' ? 'alert' : 'status'}
                className={`rounded-lg border px-4 py-3 text-xs leading-relaxed ${
                  generationFeedback.type === 'error'
                    ? 'border-[#fecaca] bg-[#fef2f2] text-[#991b1b] dark:border-[#7f1d1d] dark:bg-[#451a1a] dark:text-[#fca5a5]'
                    : 'border-[#a7f3d0] bg-[#ecfdf5] text-[#065f46] dark:border-[#065f46] dark:bg-[#064e3b]/50 dark:text-[#6ee7b7]'
                }`}
              >
                <p className="font-semibold">{generationFeedback.message}</p>
                {generationFeedback.detail && (
                  <p className="mt-0.5 opacity-90">{generationFeedback.detail}</p>
                )}
              </div>
            )}
          </section>

          {/* Banner Try Out SKD Gabungan (45 / 30 / 15 Soal) */}
          <section
            id="tryout-skd"
            className="scroll-mt-20 rounded-xl border border-[#174a3e] bg-[#1d5b4c] p-6 text-white sm:p-7 dark:border-[#2a6b5b] dark:bg-[#133b31]"
          >
            <div className="flex flex-col justify-between gap-6 xl:flex-row xl:items-center">
              <div className="max-w-lg">
                <p className="text-xs font-semibold tracking-wide text-[#bde5d8]">
                  Simulasi Terpadu · TIU + TWK + TKP
                </p>
                <h2 className="mt-1.5 font-display text-2xl font-bold tracking-tight sm:text-3xl">
                  Try Out SKD Gabungan
                </h2>
                <p className="mt-2 text-sm leading-relaxed text-[#e0f2ec]">
                  Latihan simulasi gabungan proporsional dengan sistem penilaian ambang batas BKN. Jawaban bebas diubah selama sesi berlangsung, lalu pembahasan lengkap terbuka di akhir ujian.
                </p>
              </div>

              <div className="flex flex-col gap-3 xl:items-end">
                <div
                  role="group"
                  aria-label="Pilih jumlah soal Try Out SKD"
                  className="inline-flex w-fit items-center gap-1 rounded-lg bg-[#144337] p-1 dark:bg-[#0d2a23]"
                >
                  {([45, 30, 15] as const).map((count) => {
                    const active = selectedTryoutCount === count;
                    return (
                      <button
                        key={count}
                        type="button"
                        onClick={() => setSelectedTryoutCount(count)}
                        className={`rounded-md px-3.5 py-2 text-xs font-semibold tabular-nums transition-colors whitespace-nowrap cursor-pointer ${
                          active
                            ? 'bg-white text-[#18221e] shadow-xs'
                            : 'text-[#d3ede4] hover:text-white'
                        }`}
                      >
                        {count} Soal
                      </button>
                    );
                  })}
                </div>

                <div className="flex flex-wrap items-center gap-4">
                  <span className="text-xs font-medium text-[#cfece3] tabular-nums">
                    {selectedTryoutCount / 3} TIU · {selectedTryoutCount / 3} TWK · {selectedTryoutCount / 3} TKP ·{' '}
                    {settings.timerEnabled ? `~${tryoutMinutes} menit` : 'Tanpa timer'}
                  </span>
                  <button
                    type="button"
                    disabled={isGenerating}
                    onClick={() => onStartQuiz('SKD', selectedTryoutCount)}
                    className="inline-flex items-center gap-2 rounded-lg bg-white px-5 py-2.5 text-sm font-bold text-[#18221e] transition-colors hover:bg-[#eef4f1] disabled:cursor-not-allowed disabled:opacity-65 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <span>Mulai Try Out SKD</span>
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              </div>
            </div>
          </section>

          {/* 3 Kartu Subtes Mandiri (TIU, TWK, TKP) */}
          <section id="subtes-mandiri" className="scroll-mt-20 flex flex-col gap-4">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="font-display text-xl font-bold text-[#18221e] dark:text-[#edf2ef]">
                Latihan Subtes Mandiri
              </h2>
              <p className="text-xs text-[#5c6660] dark:text-[#9aa8a2]">
                Fokus pendalaman materi per kategori kompetensi dasar
              </p>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {(['TIU', 'TWK', 'TKP'] as Category[]).map((cat) => {
                const meta = SUBTEST_META[cat];
                const count = countsByCategory[cat];
                const minutes = Math.round((count * SECONDS_PER_QUESTION) / 60);

                return (
                  <article
                    key={cat}
                    className="flex flex-col justify-between rounded-xl border border-[#e2dfd7] bg-[#fbfaf7] p-5 transition-colors hover:border-[#c8c3b6] dark:border-[#26322d] dark:bg-[#171f1c] dark:hover:border-[#354740]"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2 text-xs text-[#5c6660] dark:text-[#9aa8a2]">
                        <span className="font-mono font-semibold text-[#1d5b4c] dark:text-[#45c4a3]">
                          Subtes {cat}
                        </span>
                        <span className="tabular-nums">
                          {count} Soal · {settings.timerEnabled ? `~${minutes} mnt` : 'Bebas waktu'}
                        </span>
                      </div>

                      <h3 className="mt-2 font-display text-lg font-bold text-[#18221e] dark:text-[#edf2ef]">
                        {meta.title}
                      </h3>
                      <p className="mt-1.5 text-sm leading-relaxed text-[#4a5550] dark:text-[#a8b5af]">
                        {meta.subtitle}
                      </p>

                      <div className="mt-4 border-t border-[#e8e5dd] pt-3 text-xs leading-relaxed text-[#5c6660] dark:border-[#24302b] dark:text-[#9aa8a2]">
                        <p>{meta.topics}</p>
                        <p className="mt-1 font-medium text-[#3b4540] dark:text-[#b8c4be]">
                          {meta.passingNote}
                        </p>
                      </div>
                    </div>

                    <div className="mt-5">
                      <button
                        type="button"
                        onClick={() => onStartQuiz(cat, count)}
                        disabled={count === 0 || isGenerating}
                        className="inline-flex w-full items-center justify-center gap-2 rounded-lg border border-[#1d5b4c] bg-transparent px-4 py-2.5 text-xs font-semibold text-[#1d5b4c] transition-colors hover:bg-[#1d5b4c] hover:text-white disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer dark:border-[#3da88e] dark:text-[#45c4a3] dark:hover:bg-[#237562] dark:hover:text-white"
                      >
                        <BookOpen className="h-4 w-4" aria-hidden="true" />
                        <span>Mulai Latihan {cat}</span>
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          </section>

          {/* Grafik SVG Perkembangan Skor */}
          <ScoreProgressChart
            history={scoreHistory}
            isClearing={isClearingHistory}
            onClearHistory={onClearHistory}
          />
        </div>

        {/* Sticky Right Sidebar Pertemanan & Ranking (Desktop) */}
        <aside
          id="teman-sidebar"
          aria-label="Sidebar Pertemanan dan Peringkat Belajar"
          className="hidden lg:sticky lg:top-20 lg:col-span-4 lg:block"
        >
          <FriendsSection
            variant="sidebar"
            currentUser={currentUser}
            ownFriendCode={ownFriendCode}
            leaderboardRows={leaderboardRows}
            friendsCount={friendsCount}
            isLoadingFriends={isLoadingFriends}
            removingFriendUid={removingFriendUid}
            syncError={friendSyncError}
            onAddFriend={onAddFriend}
            onRemoveFriend={onRemoveFriend}
            onRefreshFriendsStats={onRefreshFriendsStats}
            onRequireAuth={onRequireAuthForFriends}
          />
        </aside>
      </div>
    </main>
  );
}
