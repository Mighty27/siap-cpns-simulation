import { CheckCircle2, Loader2 } from 'lucide-react';
import { GenerationProgressState } from '../utils/loadingLogic';

export function TopLoadingBar({
  active,
  percent,
}: {
  active: boolean;
  percent?: number | null;
}) {
  if (!active) return null;

  const isDeterminate = typeof percent === 'number' && percent > 0 && percent <= 100;

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed top-0 right-0 left-0 z-50 h-0.5 overflow-hidden bg-[#d8e7e2] dark:bg-[#1a2c26]"
    >
      {isDeterminate ? (
        <div
          className="h-full origin-left bg-[#1d5b4c] transition-transform duration-300 ease-out dark:bg-[#45c4a3]"
          style={{ transform: `scaleX(${Math.max(0.05, Math.min(1, percent / 100))})` }}
        />
      ) : (
        <div className="siapcpns-top-bar h-full w-1/2 bg-[#1d5b4c] dark:bg-[#45c4a3]" />
      )}
    </div>
  );
}

export function BootScreenLoader() {
  return (
    <div
      role="status"
      aria-live="polite"
      aria-label="Memuat aplikasi SiapCPNS"
      className="flex min-h-[calc(100vh-4rem)] flex-col items-center justify-center px-4 py-16"
    >
      <div className="flex w-full max-w-sm flex-col items-center rounded-xl border border-[#e2dfd7] bg-[#fbfaf7] px-6 py-8 text-center dark:border-[#26322d] dark:bg-[#171f1c]">
        <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-[#cde6dd] bg-[#eef7f4] text-[#1d5b4c] dark:border-[#235447] dark:bg-[#122b24] dark:text-[#45c4a3]">
          <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
        </div>
        <p className="mt-4 font-display text-lg font-bold text-[#18221e] dark:text-[#edf2ef]">
          Menyiapkan SiapCPNS
        </p>
        <p className="mt-1.5 text-xs leading-relaxed text-[#5c6660] dark:text-[#9aa8a2]">
          Memeriksa sesi akun dan memuat bank soal SKD CAT...
        </p>
      </div>
    </div>
  );
}

export function TransitionOverlay({
  title,
  subtitle,
}: {
  title: string;
  subtitle: string;
}) {
  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#f6f4ef]/80 p-4 backdrop-blur-xs dark:bg-[#0f1412]/80"
    >
      <div className="siapcpns-screen-enter flex w-full max-w-sm flex-col items-center rounded-xl border border-[#d6d2c7] bg-[#fbfaf7] px-6 py-7 text-center shadow-lg dark:border-[#2c3a34] dark:bg-[#171f1c]">
        <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-[#cde6dd] bg-[#eef7f4] text-[#1d5b4c] dark:border-[#235447] dark:bg-[#122b24] dark:text-[#45c4a3]">
          <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
        </div>
        <p className="mt-4 font-display text-base font-bold text-[#18221e] dark:text-[#edf2ef]">
          {title}
        </p>
        <p className="mt-1 text-xs leading-relaxed text-[#5c6660] dark:text-[#9aa8a2]">
          {subtitle}
        </p>
      </div>
    </div>
  );
}

const GENERATION_STAGES = [
  'Pindai Drive',
  'Susun TIU',
  'Susun TWK',
  'Susun TKP',
  'Validasi 45 Soal',
];

export function GenerationProgressPanel({
  progress,
}: {
  progress: GenerationProgressState;
}) {
  return (
    <div
      role="status"
      aria-live="polite"
      className="rounded-lg border border-[#cde6dd] bg-[#eef7f4] p-4 text-[#15483b] dark:border-[#235447] dark:bg-[#122b24] dark:text-[#d5f4ea]"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <Loader2 className="h-4 w-4 shrink-0 animate-spin text-[#1d5b4c] dark:text-[#45c4a3]" aria-hidden="true" />
          <p className="text-xs font-bold">{progress.label}</p>
        </div>
        <span className="font-mono text-xs font-bold tabular-nums">
          Langkah {progress.step}/{progress.totalSteps} · {progress.percent}%
        </span>
      </div>

      {progress.sublabel && (
        <p className="mt-1 pl-6 text-[11px] opacity-85">{progress.sublabel}</p>
      )}

      <div
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={progress.percent}
        aria-label="Progres penyusunan soal otomatis"
        className="mt-3 h-2 w-full overflow-hidden rounded-full bg-[#d3eae2] dark:bg-[#1b3c33]"
      >
        <div
          className="h-full origin-left rounded-full bg-[#1d5b4c] transition-transform duration-300 ease-out dark:bg-[#45c4a3]"
          style={{ transform: `scaleX(${Math.max(0.05, progress.percent / 100)})` }}
        />
      </div>

      <div className="mt-3 grid grid-cols-2 gap-1.5 sm:grid-cols-5">
        {GENERATION_STAGES.map((stageName, idx) => {
          const isCompleted =
            idx === 0
              ? progress.step > 1
              : idx === 1
                ? progress.step > 2
                : idx === 2
                  ? progress.step > 3
                  : idx === 3
                    ? progress.step > 5
                    : progress.step >= 6 && progress.percent === 100;
          const isCurrent =
            !isCompleted &&
            (idx === 0
              ? progress.step === 1
              : idx === 1
                ? progress.step === 2
                : idx === 2
                  ? progress.step === 3
                  : idx === 3
                    ? progress.step === 4 || progress.step === 5
                    : progress.step >= 6);
          return (
            <div
              key={stageName}
              className={`flex items-center gap-1.5 text-[11px] ${
                isCompleted
                  ? 'font-semibold text-[#065f46] dark:text-[#6ee7b7]'
                  : isCurrent
                    ? 'font-semibold text-[#18221e] dark:text-[#edf2ef]'
                    : 'opacity-60'
              }`}
            >
              {isCompleted ? (
                <CheckCircle2 className="h-3 w-3 shrink-0" aria-hidden="true" />
              ) : isCurrent ? (
                <Loader2 className="h-3 w-3 shrink-0 animate-spin" aria-hidden="true" />
              ) : (
                <span className="inline-block h-1.5 w-1.5 shrink-0 rounded-full bg-current opacity-50" aria-hidden="true" />
              )}
              <span className="truncate">{stageName}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function DriveVerificationProgress({ stageLabel }: { stageLabel: string }) {
  return (
    <div
      role="status"
      aria-live="polite"
      className="mt-3 flex items-center gap-2.5 rounded-lg border border-[#cde6dd] bg-[#eef7f4] px-4 py-3 text-xs font-medium text-[#15483b] dark:border-[#235447] dark:bg-[#122b24] dark:text-[#a7e3d1]"
    >
      <Loader2 className="h-4 w-4 shrink-0 animate-spin" aria-hidden="true" />
      <span>{stageLabel}</span>
    </div>
  );
}

export function DriveReferencesSkeleton() {
  return (
    <div
      aria-busy="true"
      aria-label="Memuat daftar referensi materi kontributor"
      className="mt-5"
    >
      <p className="flex items-center gap-2 text-xs font-medium text-[#5c6660] dark:text-[#9aa8a2]">
        <Loader2 className="h-3.5 w-3.5 animate-spin text-[#1d5b4c] dark:text-[#45c4a3]" aria-hidden="true" />
        <span>Memuat referensi materi kontributor...</span>
      </p>
      <div className="mt-2.5 space-y-2 rounded-lg border border-[#e2dfd7] bg-white p-4 dark:border-[#2a3832] dark:bg-[#121816]">
        <div className="siapcpns-skeleton h-4 w-2/3 rounded bg-[#efece4] dark:bg-[#222d28]" />
        <div className="siapcpns-skeleton h-3 w-1/2 rounded bg-[#efece4] dark:bg-[#222d28]" />
      </div>
    </div>
  );
}
