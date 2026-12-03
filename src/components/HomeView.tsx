import { useState } from 'react';
import { User } from 'firebase/auth';
import {
  ArrowRight,
  BookOpen,
  Calendar,
  Database,
  ExternalLink,
  FolderOpen,
  Loader2,
  LogIn,
  Moon,
  Plus,
  RefreshCw,
  Shuffle,
  Sun,
  Timer,
  Trash2,
  User as UserIcon,
} from 'lucide-react';
import {
  Category,
  DriveReference,
  FriendRankingRow,
  Question,
  QuizMode,
  QuizSettings,
  ScoreHistoryEntry,
} from '../types/cpns';
import { formatReferenceDate, validateDriveUrl } from '../utils/driveUrls';
import { GenerationProgressState } from '../utils/loadingLogic';
import { SECONDS_PER_QUESTION } from '../utils/quizLogic';
import { FriendsSection } from './FriendsSection';
import {
  DriveReferencesSkeleton,
  DriveVerificationProgress,
  GenerationProgressPanel,
} from './LoadingIndicator';
import { ScoreProgressChart } from './ScoreProgressChart';

interface HomeViewProps {
  theme: 'paper' | 'dark';
  onToggleTheme: () => void;
  currentUser: User | null;
  onRequireAuthForDrive: () => void;
  questions: Question[];
  settings: QuizSettings;
  onUpdateSettings: (next: QuizSettings) => void;
  defaultDrives: DriveReference[];
  communityDrives: DriveReference[];
  isDrivesLoading?: boolean;
  driveVerificationStage?: string | null;
  deletingDriveId?: string | null;
  onVerifyAndAddDrive: (
    label: string,
    url: string
  ) => Promise<{ accepted: boolean; message: string }>;
  onRemoveCommunityDrive: (id: string) => Promise<void>;
  onStartQuiz: (mode: QuizMode, count: number | null) => void;
  onOpenBankModal: () => void;
  onRegenerateQuestions: () => Promise<void>;
  isGenerating: boolean;
  generationPhase: string | null;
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
  theme,
  onToggleTheme,
  currentUser,
  onRequireAuthForDrive,
  questions,
  settings,
  onUpdateSettings,
  defaultDrives,
  communityDrives,
  isDrivesLoading = false,
  driveVerificationStage = null,
  deletingDriveId = null,
  onVerifyAndAddDrive,
  onRemoveCommunityDrive,
  onStartQuiz,
  onOpenBankModal,
  onRegenerateQuestions,
  isGenerating,
  generationPhase,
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
  const [driveLabel, setDriveLabel] = useState('');
  const [driveUrlInput, setDriveUrlInput] = useState('');
  const [driveStatus, setDriveStatus] = useState<{
    type: 'error' | 'success';
    message: string;
  } | null>(null);
  const [isVerifyingDrive, setIsVerifyingDrive] = useState(false);
  const [selectedTryoutCount, setSelectedTryoutCount] = useState<45 | 30 | 15>(45);

  const countsByCategory: Record<Category, number> = {
    TIU: questions.filter((q) => q.category === 'TIU').length,
    TWK: questions.filter((q) => q.category === 'TWK').length,
    TKP: questions.filter((q) => q.category === 'TKP').length,
  };

  const handleAddDriveSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setDriveStatus(null);

    const check = validateDriveUrl(driveUrlInput);
    if (!check.valid || !check.normalizedUrl) {
      setDriveStatus({
        type: 'error',
        message: check.error || 'Tautan Google Drive tidak valid.',
      });
      return;
    }

    const alreadyExists = [...defaultDrives, ...communityDrives].some(
      (d) => d.url === check.normalizedUrl
    );
    if (alreadyExists) {
      setDriveStatus({
        type: 'error',
        message: 'Tautan tersebut sudah terdaftar dalam daftar referensi materi CPNS.',
      });
      return;
    }

    setIsVerifyingDrive(true);
    try {
      const outcome = await onVerifyAndAddDrive(driveLabel.trim(), check.normalizedUrl);
      if (outcome.accepted) {
        setDriveStatus({ type: 'success', message: outcome.message });
        setDriveLabel('');
        setDriveUrlInput('');
      } else {
        setDriveStatus({ type: 'error', message: outcome.message });
      }
    } finally {
      setIsVerifyingDrive(false);
    }
  };

  const tryoutMinutes = Math.round((selectedTryoutCount * SECONDS_PER_QUESTION) / 60);
  const canContributeDrive = Boolean(currentUser && currentUser.emailVerified);

  return (
    <main id="top" className="mx-auto flex w-full max-w-6xl flex-col gap-10 px-4 py-8 sm:px-6 sm:py-10">
      {/* Hero + Centralized Settings Bar */}
      <section className="flex flex-col gap-6">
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
            Uji kesiapan TIU, TWK, dan TKP dengan simulasi waktu standar CAT, pembahasan rinci setiap opsi, serta kurasi otomatis materi belajar CPNS dari kontribusi referensi Google Drive.
          </p>
        </div>

        {/* Bilah Pengaturan Beranda */}
        <div className="flex flex-col gap-4 rounded-xl border border-[#e2dfd7] bg-[#fbfaf7] p-4 sm:p-5 dark:border-[#26322d] dark:bg-[#171f1c]">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex w-full flex-col gap-3 sm:w-auto sm:flex-row sm:flex-wrap sm:items-center sm:gap-3">
              {/* Toggle Timer CAT */}
              <button
                type="button"
                role="switch"
                aria-checked={settings.timerEnabled}
                onClick={() =>
                  onUpdateSettings({ ...settings, timerEnabled: !settings.timerEnabled })
                }
                className="inline-flex w-full items-center justify-between gap-3 rounded-lg border border-[#e2dfd7] bg-white px-3.5 py-2.5 text-left transition-colors hover:bg-[#f1eee6] cursor-pointer sm:w-auto sm:justify-start dark:border-[#2a3832] dark:bg-[#121816] dark:hover:bg-[#1c2622]"
              >
                <span className="flex items-center gap-3">
                  <Timer
                    className={`h-4 w-4 shrink-0 ${
                      settings.timerEnabled
                        ? 'text-[#1d5b4c] dark:text-[#45c4a3]'
                        : 'text-[#7c8580]'
                    }`}
                    aria-hidden="true"
                  />
                  <span className="flex flex-col">
                    <span className="text-xs font-semibold text-[#18221e] dark:text-[#edf2ef] whitespace-nowrap">
                      Timer CAT (~55 detik/soal)
                    </span>
                    <span className="text-[11px] text-[#5c6660] dark:text-[#9aa8a2]">
                      {settings.timerEnabled ? 'Aktif saat sesi' : 'Nonaktif (Mode Santai)'}
                    </span>
                  </span>
                </span>
                <span
                  aria-hidden="true"
                  className={`ml-1 inline-flex h-5 w-9 shrink-0 items-center rounded-full p-0.5 transition-colors ${
                    settings.timerEnabled
                      ? 'bg-[#1d5b4c] dark:bg-[#2a856f]'
                      : 'bg-[#d0ccc2] dark:bg-[#33413b]'
                  }`}
                >
                  <span
                    className={`h-4 w-4 rounded-full bg-white transition-transform ${
                      settings.timerEnabled ? 'translate-x-4' : 'translate-x-0'
                    }`}
                  />
                </span>
              </button>

              {/* Toggle Acak Urutan Soal & Opsi */}
              <button
                type="button"
                role="switch"
                aria-checked={settings.shuffleEnabled}
                onClick={() =>
                  onUpdateSettings({ ...settings, shuffleEnabled: !settings.shuffleEnabled })
                }
                className="inline-flex w-full items-center justify-between gap-3 rounded-lg border border-[#e2dfd7] bg-white px-3.5 py-2.5 text-left transition-colors hover:bg-[#f1eee6] cursor-pointer sm:w-auto sm:justify-start dark:border-[#2a3832] dark:bg-[#121816] dark:hover:bg-[#1c2622]"
              >
                <span className="flex items-center gap-3">
                  <Shuffle
                    className={`h-4 w-4 shrink-0 ${
                      settings.shuffleEnabled
                        ? 'text-[#1d5b4c] dark:text-[#45c4a3]'
                        : 'text-[#7c8580]'
                    }`}
                    aria-hidden="true"
                  />
                  <span className="flex flex-col">
                    <span className="text-xs font-semibold text-[#18221e] dark:text-[#edf2ef] whitespace-nowrap">
                      Acak Urutan Soal & Opsi A–E
                    </span>
                    <span className="text-[11px] text-[#5c6660] dark:text-[#9aa8a2]">
                      {settings.shuffleEnabled ? 'Urutan diacak tiap sesi' : 'Urutan sesuai bank soal'}
                    </span>
                  </span>
                </span>
                <span
                  aria-hidden="true"
                  className={`ml-1 inline-flex h-5 w-9 shrink-0 items-center rounded-full p-0.5 transition-colors ${
                    settings.shuffleEnabled
                      ? 'bg-[#1d5b4c] dark:bg-[#2a856f]'
                      : 'bg-[#d0ccc2] dark:bg-[#33413b]'
                  }`}
                >
                  <span
                    className={`h-4 w-4 rounded-full bg-white transition-transform ${
                      settings.shuffleEnabled ? 'translate-x-4' : 'translate-x-0'
                    }`}
                  />
                </span>
              </button>

              {/* Toggle Mode Kertas / Mode Gelap */}
              <button
                type="button"
                onClick={onToggleTheme}
                aria-label={theme === 'paper' ? 'Aktifkan Mode Gelap' : 'Aktifkan Mode Kertas'}
                className="inline-flex w-full items-center justify-center gap-2 rounded-lg border border-[#e2dfd7] bg-white px-3.5 py-2.5 text-xs font-semibold text-[#18221e] transition-colors hover:bg-[#f1eee6] cursor-pointer sm:w-auto dark:border-[#2a3832] dark:bg-[#121816] dark:text-[#edf2ef] dark:hover:bg-[#1c2622]"
              >
                {theme === 'paper' ? (
                  <>
                    <Moon className="h-4 w-4 text-[#1d5b4c]" aria-hidden="true" />
                    <span>Mode Gelap</span>
                  </>
                ) : (
                  <>
                    <Sun className="h-4 w-4 text-[#45c4a3]" aria-hidden="true" />
                    <span>Mode Kertas</span>
                  </>
                )}
              </button>
            </div>

            {/* Action Cluster: Kelola Bank Soal + 1 Centralized Generate Soal Button */}
            <div className="flex w-full flex-col gap-2.5 sm:w-auto sm:flex-row sm:flex-wrap sm:items-center sm:gap-3">
              <button
                type="button"
                onClick={onOpenBankModal}
                className="inline-flex w-full items-center justify-center gap-2 rounded-lg border border-[#d6d2c7] bg-white px-4 py-2.5 text-xs font-semibold text-[#18221e] transition-colors hover:bg-[#efece4] whitespace-nowrap shrink-0 cursor-pointer sm:w-auto dark:border-[#2c3a34] dark:bg-[#1e2824] dark:text-[#edf2ef] dark:hover:bg-[#26332e]"
              >
                <Database className="h-4 w-4 text-[#5c6660] dark:text-[#9aa8a2]" aria-hidden="true" />
                <span>Kelola Bank Soal JSON</span>
              </button>

              <button
                type="button"
                onClick={onRegenerateQuestions}
                disabled={isGenerating || isVerifyingDrive}
                className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#1d5b4c] px-5 py-2.5 text-xs font-semibold text-white shadow-xs transition-colors hover:bg-[#16473b] disabled:cursor-not-allowed disabled:opacity-65 whitespace-nowrap shrink-0 cursor-pointer sm:w-auto dark:bg-[#237562] dark:hover:bg-[#1d5b4c]"
              >
                {isGenerating ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                    <span>{generationPhase || 'Menyusun 45 Soal Baru...'}</span>
                  </>
                ) : (
                  <>
                    <RefreshCw className="h-4 w-4" aria-hidden="true" />
                    <span>Generate Soal</span>
                  </>
                )}
              </button>
            </div>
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
        </div>
      </section>

      {/* Banner Try Out SKD Gabungan (45 / 30 / 15 Soal) */}
      <section
        id="tryout-skd"
        className="rounded-xl border border-[#174a3e] bg-[#1d5b4c] p-6 text-white sm:p-8 dark:border-[#2a6b5b] dark:bg-[#133b31]"
      >
        <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-center">
          <div className="max-w-xl">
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

          <div className="flex flex-col gap-3 sm:items-end">
            <div
              role="group"
              aria-label="Pilih jumlah soal Try Out SKD"
              className="inline-flex items-center gap-1 rounded-lg bg-[#144337] p-1 dark:bg-[#0d2a23]"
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
      <section id="subtes-mandiri" className="flex flex-col gap-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="font-display text-xl font-bold text-[#18221e] dark:text-[#edf2ef]">
            Latihan Subtes Mandiri
          </h2>
          <p className="text-xs text-[#5c6660] dark:text-[#9aa8a2]">
            Fokus pendalaman materi per kategori kompetensi dasar
          </p>
        </div>

        <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
          {(['TIU', 'TWK', 'TKP'] as Category[]).map((cat) => {
            const meta = SUBTEST_META[cat];
            const count = countsByCategory[cat];
            const minutes = Math.round((count * SECONDS_PER_QUESTION) / 60);

            return (
              <article
                key={cat}
                className="flex flex-col justify-between rounded-xl border border-[#e2dfd7] bg-[#fbfaf7] p-6 transition-colors hover:border-[#c8c3b6] dark:border-[#26322d] dark:bg-[#171f1c] dark:hover:border-[#354740]"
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

      {/* Panel Referensi Materi Google Drive CPNS dengan Pencantuman Kontributor & Tanggal */}
      <section
        id="referensi-drive"
        className="rounded-xl border border-[#e2dfd7] bg-[#fbfaf7] p-6 dark:border-[#26322d] dark:bg-[#171f1c]"
      >
        <div className="border-b border-[#e8e5dd] pb-4 dark:border-[#24302b]">
          <h2 className="font-display text-xl font-bold text-[#18221e] dark:text-[#edf2ef]">
            Referensi Materi Google Drive CPNS
          </h2>
          <p className="mt-1 text-sm text-[#5c6660] dark:text-[#9aa8a2]">
            Klik tautan untuk mempelajari modul secara langsung. Tautan baru yang Anda kirimkan akan diperiksa otomatis kesesuaiannya dengan materi CPNS; bila valid, sistem langsung mempelajarinya dan memperbarui 45 soal latihan.
          </p>
        </div>

        {/* 3 Default Drive Links */}
        <ul className="mt-5 grid grid-cols-1 gap-3 md:grid-cols-3">
          {defaultDrives.map((item, index) => (
            <li
              key={item.id}
              className="flex flex-col justify-between rounded-lg border border-[#e2dfd7] bg-white p-4 dark:border-[#2a3832] dark:bg-[#121816]"
            >
              <div>
                <span className="text-xs font-medium text-[#5c6660] dark:text-[#9aa8a2]">
                  Referensi Utama 0{index + 1} · {item.detectedTopics?.join(' / ')}
                </span>
                <h3 className="mt-1 text-sm font-bold text-[#18221e] dark:text-[#edf2ef]">
                  {item.label}
                </h3>
                <div className="mt-2.5 flex flex-col gap-1 text-[11px] text-[#5c6660] dark:text-[#9aa8a2]">
                  <span className="inline-flex items-center gap-1.5">
                    <UserIcon className="h-3 w-3 shrink-0" aria-hidden="true" />
                    <span>Pemberi referensi: {item.contributorName}</span>
                  </span>
                  <span className="inline-flex items-center gap-1.5 tabular-nums">
                    <Calendar className="h-3 w-3 shrink-0" aria-hidden="true" />
                    <span>Tanggal: {formatReferenceDate(item.addedAt)}</span>
                  </span>
                </div>
              </div>
              <a
                href={item.url}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-3.5 inline-flex items-center gap-1.5 text-xs font-semibold text-[#1d5b4c] hover:underline dark:text-[#45c4a3]"
              >
                <FolderOpen className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>Buka Folder Drive</span>
                <ExternalLink className="h-3 w-3 shrink-0" aria-hidden="true" />
              </a>
            </li>
          ))}
        </ul>

        {/* Community Verified Drive References with Contributor & Date */}
        {isDrivesLoading ? (
          <DriveReferencesSkeleton />
        ) : (
          communityDrives.length > 0 && (
            <div className="mt-5">
              <h3 className="text-xs font-semibold text-[#4a5550] dark:text-[#a8b5af]">
                Referensi Materi Kontributor Terverifikasi ({communityDrives.length})
              </h3>
              <ul className="mt-2.5 divide-y divide-[#e8e5dd] rounded-lg border border-[#e2dfd7] bg-white dark:divide-[#24302b] dark:border-[#2a3832] dark:bg-[#121816]">
                {communityDrives.map((item) => {
                  const isMine = Boolean(currentUser && item.contributorUid === currentUser.uid);
                  const isDeletingThis = deletingDriveId === item.id;
                  return (
                    <li
                      key={item.id}
                      className="flex flex-wrap items-start justify-between gap-3 px-4 py-3.5"
                    >
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-bold text-[#18221e] dark:text-[#edf2ef]">
                          {item.label}
                        </p>
                        <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#5c6660] dark:text-[#9aa8a2]">
                          <span className="inline-flex items-center gap-1">
                            <UserIcon className="h-3 w-3 shrink-0" aria-hidden="true" />
                            <span>Pemberi referensi: {item.contributorName}</span>
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="inline-flex items-center gap-1 tabular-nums">
                            <Calendar className="h-3 w-3 shrink-0" aria-hidden="true" />
                            <span>{formatReferenceDate(item.addedAt)}</span>
                          </span>
                          {item.detectedTopics && item.detectedTopics.length > 0 && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="text-[#1d5b4c] dark:text-[#45c4a3]">
                                {item.detectedTopics.join(' / ')}
                              </span>
                            </>
                          )}
                        </div>
                        <a
                          href={item.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="mt-1.5 inline-flex max-w-full items-center gap-1 truncate text-xs font-semibold text-[#1d5b4c] hover:underline dark:text-[#45c4a3]"
                        >
                          <span className="truncate">{item.url}</span>
                          <ExternalLink className="h-3 w-3 shrink-0" aria-hidden="true" />
                        </a>
                      </div>

                      {isMine && (
                        <button
                          type="button"
                          disabled={isDeletingThis}
                          onClick={() => onRemoveCommunityDrive(item.id)}
                          aria-label={`Hapus tautan ${item.label}`}
                          className="inline-flex items-center gap-1 rounded-md px-2.5 py-1.5 text-xs font-medium text-[#991b1b] hover:bg-[#fef2f2] disabled:opacity-60 cursor-pointer dark:text-[#f87171] dark:hover:bg-[#451a1a]"
                        >
                          {isDeletingThis ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                          ) : (
                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          )}
                          <span>{isDeletingThis ? 'Menghapus...' : 'Hapus'}</span>
                        </button>
                      )}
                    </li>
                  );
                })}
              </ul>
            </div>
          )
        )}

        {/* Form Tambah Tautan Google Drive dengan Deteksi Materi CPNS */}
        <div className="mt-5 border-t border-[#e8e5dd] pt-5 dark:border-[#24302b]">
          {!canContributeDrive ? (
            <div className="flex flex-wrap items-center justify-between gap-4 rounded-lg border border-[#d6d2c7] bg-white p-4 dark:border-[#2a3832] dark:bg-[#121816]">
              <div>
                <p className="text-sm font-bold text-[#18221e] dark:text-[#edf2ef]">
                  Ingin Menambahkan Referensi Materi Google Drive?
                </p>
                <p className="mt-1 text-xs text-[#5c6660] dark:text-[#9aa8a2]">
                  {currentUser && !currentUser.emailVerified
                    ? 'Verifikasi email akun Anda terlebih dahulu untuk menambahkan tautan materi CPNS dan mencantumkan nama kontributor.'
                    : 'Silakan masuk atau daftar akun terlebih dahulu agar nama Anda dan tanggal kontribusi tercatat pada referensi materi.'}
                </p>
              </div>
              <button
                type="button"
                onClick={onRequireAuthForDrive}
                className="inline-flex items-center gap-2 rounded-lg bg-[#1d5b4c] px-4 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-[#16473b] whitespace-nowrap cursor-pointer dark:bg-[#237562] dark:hover:bg-[#1d5b4c]"
              >
                <LogIn className="h-4 w-4" aria-hidden="true" />
                <span>
                  {currentUser && !currentUser.emailVerified
                    ? 'Cek Verifikasi Akun'
                    : 'Masuk / Daftar Akun'}
                </span>
              </button>
            </div>
          ) : (
            <form onSubmit={handleAddDriveSubmit}>
              <p className="text-xs font-semibold text-[#18221e] dark:text-[#edf2ef]">
                Tambahkan Folder atau File Google Drive Publik (Deteksi Otomatis Materi CPNS)
              </p>
              <p className="mt-0.5 text-[11px] text-[#5c6660] dark:text-[#9aa8a2]">
                Tautan yang tidak berisi materi CPNS akan otomatis ditolak sistem. Materi yang valid akan dipelajari untuk men-generate ulang soal secara otomatis.
              </p>
              <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-12">
                <div className="sm:col-span-4">
                  <label htmlFor="custom-drive-label" className="sr-only">
                    Label materi Google Drive
                  </label>
                  <input
                    id="custom-drive-label"
                    type="text"
                    value={driveLabel}
                    onChange={(e) => setDriveLabel(e.target.value)}
                    disabled={isVerifyingDrive || isGenerating}
                    placeholder="Nama materi (opsional, mis. Modul TWK)"
                    className="w-full rounded-lg border border-[#d6d2c7] bg-white px-3.5 py-2.5 text-sm text-[#18221e] placeholder:text-[#7c8580] focus:border-[#1d5b4c] focus:outline-none disabled:opacity-60 dark:border-[#2c3a34] dark:bg-[#121816] dark:text-[#edf2ef] dark:placeholder:text-[#6e7d77] dark:focus:border-[#45c4a3]"
                  />
                </div>
                <div className="sm:col-span-5">
                  <label htmlFor="custom-drive-url" className="sr-only">
                    URL Google Drive
                  </label>
                  <input
                    id="custom-drive-url"
                    type="url"
                    value={driveUrlInput}
                    onChange={(e) => {
                      setDriveUrlInput(e.target.value);
                      if (driveStatus) setDriveStatus(null);
                    }}
                    disabled={isVerifyingDrive || isGenerating}
                    placeholder="https://drive.google.com/drive/folders/..."
                    className="w-full rounded-lg border border-[#d6d2c7] bg-white px-3.5 py-2.5 text-sm text-[#18221e] placeholder:text-[#7c8580] focus:border-[#1d5b4c] focus:outline-none disabled:opacity-60 dark:border-[#2c3a34] dark:bg-[#121816] dark:text-[#edf2ef] dark:placeholder:text-[#6e7d77] dark:focus:border-[#45c4a3]"
                  />
                </div>
                <div className="sm:col-span-3">
                  <button
                    type="submit"
                    disabled={isVerifyingDrive || isGenerating}
                    className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-[#1d5b4c] px-4 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-[#16473b] disabled:opacity-60 whitespace-nowrap cursor-pointer dark:bg-[#237562] dark:hover:bg-[#1d5b4c]"
                  >
                    {isVerifyingDrive ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                        <span>Memeriksa Materi...</span>
                      </>
                    ) : (
                      <>
                        <Plus className="h-4 w-4" aria-hidden="true" />
                        <span>Tambah & Verifikasi</span>
                      </>
                    )}
                  </button>
                </div>
              </div>

              {(isVerifyingDrive || driveVerificationStage) && (
                <DriveVerificationProgress
                  stageLabel={driveVerificationStage || 'Memeriksa tautan & materi Google Drive...'}
                />
              )}

              {driveStatus && (
                <div
                  role={driveStatus.type === 'error' ? 'alert' : 'status'}
                  className={`mt-3 rounded-lg border px-4 py-2.5 text-xs font-medium ${
                    driveStatus.type === 'error'
                      ? 'border-[#fecaca] bg-[#fef2f2] text-[#991b1b] dark:border-[#7f1d1d] dark:bg-[#451a1a] dark:text-[#fca5a5]'
                      : 'border-[#a7f3d0] bg-[#ecfdf5] text-[#065f46] dark:border-[#065f46] dark:bg-[#064e3b]/50 dark:text-[#6ee7b7]'
                  }`}
                >
                  {driveStatus.message}
                </div>
              )}
            </form>
          )}
        </div>
      </section>

      {/* Grafik SVG Perkembangan Skor */}
      <ScoreProgressChart
        history={scoreHistory}
        isClearing={isClearingHistory}
        onClearHistory={onClearHistory}
      />

      {/* Daftar Teman & Friend Ranking */}
      <FriendsSection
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
        onRequireAuth={onRequireAuthForDrive}
      />
    </main>
  );
}
