import { useState } from 'react';
import { User } from 'firebase/auth';
import {
  ArrowLeft,
  Calendar,
  ExternalLink,
  FolderOpen,
  Loader2,
  LogIn,
  Plus,
  RefreshCw,
  Trash2,
  User as UserIcon,
} from 'lucide-react';
import { DriveReference } from '../types/cpns';
import { formatReferenceDate, validateDriveUrl } from '../utils/driveUrls';
import { GenerationProgressState } from '../utils/loadingLogic';
import {
  DriveReferencesSkeleton,
  DriveVerificationProgress,
  GenerationProgressPanel,
} from './LoadingIndicator';

interface ReferencesViewProps {
  currentUser: User | null;
  onRequireAuthForDrive: () => void;
  defaultDrives: DriveReference[];
  communityDrives: DriveReference[];
  isDrivesLoading?: boolean;
  driveVerificationStage?: string | null;
  deletingDriveId?: string | null;
  isGenerating: boolean;
  generationPhase: string | null;
  generationProgress: GenerationProgressState | null;
  generationFeedback: { type: 'success' | 'error'; message: string; detail?: string } | null;
  onVerifyAndAddDrive: (
    label: string,
    url: string
  ) => Promise<{ accepted: boolean; message: string }>;
  onRemoveCommunityDrive: (id: string) => Promise<void>;
  onRegenerateQuestions: () => Promise<void>;
  onBackHome: () => void;
}

export function ReferencesView({
  currentUser,
  onRequireAuthForDrive,
  defaultDrives,
  communityDrives,
  isDrivesLoading = false,
  driveVerificationStage = null,
  deletingDriveId = null,
  isGenerating,
  generationPhase,
  generationProgress,
  generationFeedback,
  onVerifyAndAddDrive,
  onRemoveCommunityDrive,
  onRegenerateQuestions,
  onBackHome,
}: ReferencesViewProps) {
  const [driveLabel, setDriveLabel] = useState('');
  const [driveUrlInput, setDriveUrlInput] = useState('');
  const [driveStatus, setDriveStatus] = useState<{
    type: 'error' | 'success';
    message: string;
  } | null>(null);
  const [isVerifyingDrive, setIsVerifyingDrive] = useState(false);

  const canContributeDrive = Boolean(currentUser && currentUser.emailVerified);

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

  return (
    <main className="mx-auto flex w-full max-w-6xl flex-col gap-8 px-4 py-8 sm:px-6 sm:py-10">
      {/* Header Halaman Khusus Referensi */}
      <section className="flex flex-col justify-between gap-5 rounded-xl border border-[#e2dfd7] bg-[#fbfaf7] p-6 sm:flex-row sm:items-end sm:p-7 dark:border-[#26322d] dark:bg-[#171f1c]">
        <div className="max-w-2xl">
          <button
            type="button"
            onClick={onBackHome}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1d5b4c] hover:underline cursor-pointer dark:text-[#45c4a3]"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Kembali ke Beranda</span>
          </button>

          <h1 className="mt-3 font-display text-2xl font-bold tracking-tight text-[#18221e] sm:text-3xl dark:text-[#edf2ef]">
            Referensi &amp; Tambah Materi Google Drive CPNS
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-[#4a5550] dark:text-[#a8b5af]">
            Kelola sumber modul belajar CPNS dari Google Drive. Tautan baru yang dikirimkan akan diperiksa otomatis kesesuaiannya dengan materi SKD; bila valid, sistem langsung mempelajarinya dan memperbarui 45 soal latihan.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={onRegenerateQuestions}
            disabled={isGenerating || isVerifyingDrive}
            className="inline-flex items-center gap-2 rounded-lg bg-[#1d5b4c] px-4 py-2.5 text-xs font-semibold text-white shadow-xs transition-colors hover:bg-[#16473b] disabled:cursor-not-allowed disabled:opacity-65 whitespace-nowrap cursor-pointer dark:bg-[#237562] dark:hover:bg-[#1d5b4c]"
          >
            {isGenerating ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                <span>{generationPhase || 'Menyusun 45 Soal Baru...'}</span>
              </>
            ) : (
              <>
                <RefreshCw className="h-4 w-4" aria-hidden="true" />
                <span>Perbarui 45 Soal dari Referensi</span>
              </>
            )}
          </button>
        </div>
      </section>

      {isGenerating && generationProgress && (
        <GenerationProgressPanel progress={generationProgress} />
      )}

      {generationFeedback && (
        <div
          role={generationFeedback.type === 'error' ? 'alert' : 'status'}
          className={`rounded-xl border px-5 py-3.5 text-xs leading-relaxed ${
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

      {/* Form Tambah Tautan Google Drive Baru */}
      <section className="rounded-xl border border-[#e2dfd7] bg-[#fbfaf7] p-6 dark:border-[#26322d] dark:bg-[#171f1c]">
        <div className="border-b border-[#e8e5dd] pb-3.5 dark:border-[#24302b]">
          <h2 className="font-display text-lg font-bold text-[#18221e] dark:text-[#edf2ef]">
            Tambah Referensi Materi Google Drive
          </h2>
          <p className="mt-1 text-xs text-[#5c6660] dark:text-[#9aa8a2]">
            Pastikan tautan folder atau dokumen Google Drive disetel dapat dilihat publik agar sistem dapat memverifikasi isi materi CPNS secara otomatis.
          </p>
        </div>

        <div className="mt-4">
          {!canContributeDrive ? (
            <div className="flex flex-wrap items-center justify-between gap-4 rounded-lg border border-[#d6d2c7] bg-white p-4 dark:border-[#2a3832] dark:bg-[#121816]">
              <div>
                <p className="text-sm font-bold text-[#18221e] dark:text-[#edf2ef]">
                  Masuk untuk Menambahkan Referensi Materi Google Drive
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
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-12">
                <div className="sm:col-span-4">
                  <label htmlFor="custom-drive-label" className="mb-1 block text-xs font-semibold text-[#18221e] dark:text-[#edf2ef]">
                    Label Materi (Opsional)
                  </label>
                  <input
                    id="custom-drive-label"
                    type="text"
                    value={driveLabel}
                    onChange={(e) => setDriveLabel(e.target.value)}
                    disabled={isVerifyingDrive || isGenerating}
                    placeholder="Mis. Modul TWK & Pilar Negara"
                    className="w-full rounded-lg border border-[#d6d2c7] bg-white px-3.5 py-2.5 text-sm text-[#18221e] placeholder:text-[#7c8580] focus:border-[#1d5b4c] focus:outline-none disabled:opacity-60 dark:border-[#2c3a34] dark:bg-[#121816] dark:text-[#edf2ef] dark:placeholder:text-[#6e7d77] dark:focus:border-[#45c4a3]"
                  />
                </div>
                <div className="sm:col-span-5">
                  <label htmlFor="custom-drive-url" className="mb-1 block text-xs font-semibold text-[#18221e] dark:text-[#edf2ef]">
                    Tautan Google Drive / Docs Publik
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
                <div className="sm:col-span-3 sm:self-end">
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
                        <span>Tambah &amp; Verifikasi</span>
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

      {/* Daftar Referensi Utama & Kontributor */}
      <section className="rounded-xl border border-[#e2dfd7] bg-[#fbfaf7] p-6 dark:border-[#26322d] dark:bg-[#171f1c]">
        <h2 className="font-display text-lg font-bold text-[#18221e] dark:text-[#edf2ef]">
          Daftar Sumber Referensi Aktif ({defaultDrives.length + communityDrives.length} Sumber)
        </h2>

        {/* 3 Default Drive Links */}
        <ul className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-3">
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

        {/* Community Verified Drive References */}
        {isDrivesLoading ? (
          <DriveReferencesSkeleton />
        ) : (
          <div className="mt-6">
            <h3 className="text-xs font-semibold text-[#4a5550] dark:text-[#a8b5af]">
              Referensi Materi Kontributor Terverifikasi ({communityDrives.length})
            </h3>
            {communityDrives.length === 0 ? (
              <p className="mt-2 rounded-lg border border-dashed border-[#d6d2c7] bg-white px-4 py-5 text-center text-xs text-[#5c6660] dark:border-[#2c3a34] dark:bg-[#121816] dark:text-[#9aa8a2]">
                Belum ada tautan tambahan dari kontributor. Jadilah yang pertama menambahkan folder materi CPNS di formulir atas.
              </p>
            ) : (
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
            )}
          </div>
        )}
      </section>
    </main>
  );
}
