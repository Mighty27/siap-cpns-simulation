import { User } from 'firebase/auth';
import {
  Database,
  FolderOpen,
  Loader2,
  LogIn,
  RefreshCw,
  Shuffle,
  Timer,
  UserCheck,
  X,
} from 'lucide-react';
import { QuizSettings } from '../types/cpns';
import { GenerationProgressState } from '../utils/loadingLogic';
import { GenerationProgressPanel } from './LoadingIndicator';

interface BurgerMenuProps {
  isOpen: boolean;
  currentUser: User | null;
  settings: QuizSettings;
  totalDriveSources: number;
  isGenerating: boolean;
  generationPhase: string | null;
  generationProgress: GenerationProgressState | null;
  generationFeedback: { type: 'success' | 'error'; message: string; detail?: string } | null;
  onClose: () => void;
  onUpdateSettings: (next: QuizSettings) => void;
  onOpenAuth: () => void;
  onOpenReferencesPage: () => void;
  onOpenBankModal: () => void;
  onRegenerateQuestions: () => Promise<void>;
}

export function BurgerMenu({
  isOpen,
  currentUser,
  settings,
  totalDriveSources,
  isGenerating,
  generationPhase,
  generationProgress,
  generationFeedback,
  onClose,
  onUpdateSettings,
  onOpenAuth,
  onOpenReferencesPage,
  onOpenBankModal,
  onRegenerateQuestions,
}: BurgerMenuProps) {
  const shortName = currentUser
    ? (currentUser.displayName || currentUser.email || 'Akun').split(' ')[0].slice(0, 16)
    : '';

  return (
    <div
      id="siapcpns-burger-menu"
      role="dialog"
      aria-modal="true"
      aria-hidden={!isOpen}
      aria-label="Menu pengaturan dan akun"
      className={`fixed inset-0 z-50 overflow-hidden bg-black/35 backdrop-blur-xs transition-[opacity,visibility] duration-200 ${
        isOpen ? 'visible opacity-100 pointer-events-auto' : 'invisible opacity-0 pointer-events-none'
      }`}
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          onClose();
        }
      }}
    >
      <div className="pointer-events-none mx-auto flex max-w-7xl justify-end px-4 pt-16 sm:px-6">
        <aside
          className={`w-full max-w-[360px] max-h-[calc(100vh-5.25rem)] overflow-y-auto rounded-xl border border-[#e2dfd7] bg-[#fbfaf7] p-5 shadow-xl transition-[opacity,transform] duration-200 ease-out dark:border-[#26322d] dark:bg-[#171f1c] ${
            isOpen
              ? 'pointer-events-auto translate-y-0 opacity-100'
              : 'pointer-events-none -translate-y-2 opacity-0'
          }`}
        >
          {/* Header Menu */}
          <div className="flex items-center justify-between gap-3 border-b border-[#e8e5dd] pb-3.5 dark:border-[#24302b]">
            <div>
              <h2 className="font-display text-base font-bold text-[#18221e] dark:text-[#edf2ef]">
                Menu &amp; Pengaturan
              </h2>
              <p className="mt-0.5 text-xs text-[#5c6660] dark:text-[#9aa8a2]">
                Kontrol latihan, referensi Drive, dan akun Anda
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Tutup menu"
              className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[#d6d2c7] bg-white text-[#4a5550] transition-colors hover:bg-[#efece4] cursor-pointer dark:border-[#2c3a34] dark:bg-[#121816] dark:text-[#a8b5af] dark:hover:bg-[#1e2824]"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          <div className="mt-4 flex flex-col gap-5">
            {/* 1. Bagian Akun */}
            <section aria-label="Akun pengguna">
              <p className="text-[11px] font-semibold tracking-wide text-[#5c6660] dark:text-[#9aa8a2]">
                Akun Belajar
              </p>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenAuth();
                }}
                className="mt-2 flex min-h-[44px] w-full items-center justify-between gap-3 rounded-lg border border-[#d6d2c7] bg-white px-3.5 py-2.5 text-left transition-colors hover:bg-[#f1eee6] cursor-pointer dark:border-[#2c3a34] dark:bg-[#121816] dark:hover:bg-[#1c2622]"
              >
                <span className="flex min-w-0 items-center gap-2.5">
                  {currentUser ? (
                    <UserCheck
                      className="h-4 w-4 shrink-0 text-[#1d5b4c] dark:text-[#45c4a3]"
                      aria-hidden="true"
                    />
                  ) : (
                    <LogIn
                      className="h-4 w-4 shrink-0 text-[#1d5b4c] dark:text-[#45c4a3]"
                      aria-hidden="true"
                    />
                  )}
                  <span className="flex min-w-0 flex-col">
                    <span className="truncate text-xs font-semibold text-[#18221e] dark:text-[#edf2ef]">
                      {currentUser ? `Akun · ${shortName}` : 'Masuk / Daftar Akun'}
                    </span>
                    <span className="truncate text-[11px] text-[#5c6660] dark:text-[#9aa8a2]">
                      {currentUser
                        ? currentUser.email || 'Profil terhubung ke cloud'
                        : 'Simpan riwayat skor & kode teman'}
                    </span>
                  </span>
                </span>
                <span className="shrink-0 text-[11px] font-semibold text-[#1d5b4c] dark:text-[#45c4a3]">
                  {currentUser ? 'Kelola' : 'Masuk'}
                </span>
              </button>
            </section>

            {/* 2. Bagian Pengaturan Sesi (Timer & Sistem Acak) */}
            <section
              aria-label="Pengaturan latihan"
              className="border-t border-[#e8e5dd] pt-4 dark:border-[#24302b]"
            >
              <p className="text-[11px] font-semibold tracking-wide text-[#5c6660] dark:text-[#9aa8a2]">
                Pengaturan Latihan
              </p>
              <div className="mt-2 flex flex-col gap-2">
                {/* Tombol Timer */}
                <button
                  type="button"
                  role="switch"
                  aria-checked={settings.timerEnabled}
                  onClick={() =>
                    onUpdateSettings({ ...settings, timerEnabled: !settings.timerEnabled })
                  }
                  className="flex min-h-[44px] w-full items-center justify-between gap-3 rounded-lg border border-[#e2dfd7] bg-white px-3.5 py-2.5 text-left transition-colors hover:bg-[#f1eee6] cursor-pointer dark:border-[#2a3832] dark:bg-[#121816] dark:hover:bg-[#1c2622]"
                >
                  <span className="flex items-center gap-2.5">
                    <Timer
                      className={`h-4 w-4 shrink-0 ${
                        settings.timerEnabled
                          ? 'text-[#1d5b4c] dark:text-[#45c4a3]'
                          : 'text-[#7c8580]'
                      }`}
                      aria-hidden="true"
                    />
                    <span className="flex flex-col">
                      <span className="text-xs font-semibold text-[#18221e] dark:text-[#edf2ef]">
                        Timer CAT (~55 dtk/soal)
                      </span>
                      <span className="text-[11px] text-[#5c6660] dark:text-[#9aa8a2]">
                        {settings.timerEnabled ? 'Aktif saat sesi' : 'Nonaktif (Santai)'}
                      </span>
                    </span>
                  </span>
                  <span
                    aria-hidden="true"
                    className={`inline-flex h-5 w-9 shrink-0 items-center rounded-full p-0.5 transition-colors ${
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

                {/* Tombol Sistem Acak */}
                <button
                  type="button"
                  role="switch"
                  aria-checked={settings.shuffleEnabled}
                  onClick={() =>
                    onUpdateSettings({ ...settings, shuffleEnabled: !settings.shuffleEnabled })
                  }
                  className="flex min-h-[44px] w-full items-center justify-between gap-3 rounded-lg border border-[#e2dfd7] bg-white px-3.5 py-2.5 text-left transition-colors hover:bg-[#f1eee6] cursor-pointer dark:border-[#2a3832] dark:bg-[#121816] dark:hover:bg-[#1c2622]"
                >
                  <span className="flex items-center gap-2.5">
                    <Shuffle
                      className={`h-4 w-4 shrink-0 ${
                        settings.shuffleEnabled
                          ? 'text-[#1d5b4c] dark:text-[#45c4a3]'
                          : 'text-[#7c8580]'
                      }`}
                      aria-hidden="true"
                    />
                    <span className="flex flex-col">
                      <span className="text-xs font-semibold text-[#18221e] dark:text-[#edf2ef]">
                        Acak Soal &amp; Opsi
                      </span>
                      <span className="text-[11px] text-[#5c6660] dark:text-[#9aa8a2]">
                        {settings.shuffleEnabled ? 'Diacak tiap sesi' : 'Sesuai urutan bank'}
                      </span>
                    </span>
                  </span>
                  <span
                    aria-hidden="true"
                    className={`inline-flex h-5 w-9 shrink-0 items-center rounded-full p-0.5 transition-colors ${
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
              </div>
            </section>

            {/* 3. Bagian Referensi, Bank Soal & Regenerate Soal */}
            <section
              aria-label="Sumber materi dan bank soal"
              className="border-t border-[#e8e5dd] pt-4 dark:border-[#24302b]"
            >
              <p className="text-[11px] font-semibold tracking-wide text-[#5c6660] dark:text-[#9aa8a2]">
                Materi &amp; Bank Soal
              </p>
              <div className="mt-2 flex flex-col gap-2">
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenReferencesPage();
                  }}
                  className="inline-flex min-h-[44px] w-full items-center justify-between gap-2 rounded-lg border border-[#d6d2c7] bg-white px-3.5 py-2.5 text-xs font-semibold text-[#18221e] transition-colors hover:bg-[#efece4] whitespace-nowrap cursor-pointer dark:border-[#2c3a34] dark:bg-[#121816] dark:text-[#edf2ef] dark:hover:bg-[#1e2824]"
                >
                  <span className="inline-flex items-center gap-2.5">
                    <FolderOpen
                      className="h-4 w-4 shrink-0 text-[#1d5b4c] dark:text-[#45c4a3]"
                      aria-hidden="true"
                    />
                    <span>Referensi Drive ({totalDriveSources})</span>
                  </span>
                  <span className="text-[11px] font-medium text-[#5c6660] dark:text-[#9aa8a2]">
                    Kelola
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenBankModal();
                  }}
                  className="inline-flex min-h-[44px] w-full items-center justify-between gap-2 rounded-lg border border-[#d6d2c7] bg-white px-3.5 py-2.5 text-xs font-semibold text-[#18221e] transition-colors hover:bg-[#efece4] whitespace-nowrap cursor-pointer dark:border-[#2c3a34] dark:bg-[#121816] dark:text-[#edf2ef] dark:hover:bg-[#1e2824]"
                >
                  <span className="inline-flex items-center gap-2.5">
                    <Database
                      className="h-4 w-4 shrink-0 text-[#5c6660] dark:text-[#9aa8a2]"
                      aria-hidden="true"
                    />
                    <span>Bank Soal JSON</span>
                  </span>
                  <span className="text-[11px] font-medium text-[#5c6660] dark:text-[#9aa8a2]">
                    Edit
                  </span>
                </button>

                <button
                  type="button"
                  onClick={onRegenerateQuestions}
                  disabled={isGenerating}
                  className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg bg-[#1d5b4c] px-4 py-2.5 text-xs font-semibold text-white shadow-xs transition-colors hover:bg-[#16473b] disabled:cursor-not-allowed disabled:opacity-65 whitespace-nowrap cursor-pointer dark:bg-[#237562] dark:hover:bg-[#1d5b4c]"
                >
                  {isGenerating ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                      <span className="truncate">{generationPhase || 'Menyusun 45 Soal Baru...'}</span>
                    </>
                  ) : (
                    <>
                      <RefreshCw className="h-4 w-4" aria-hidden="true" />
                      <span>Regenerate Soal</span>
                    </>
                  )}
                </button>
              </div>

              {isGenerating && generationProgress && (
                <div className="mt-3">
                  <GenerationProgressPanel progress={generationProgress} />
                </div>
              )}

              {generationFeedback && (
                <div
                  role={generationFeedback.type === 'error' ? 'alert' : 'status'}
                  className={`mt-3 rounded-lg border px-3.5 py-2.5 text-xs leading-relaxed ${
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
          </div>
        </aside>
      </div>
    </div>
  );
}
