export type TransitionKind =
  | 'enter-home'
  | 'open-auth'
  | 'open-references'
  | 'start-quiz'
  | 'finish-quiz'
  | 'retry-quiz';

export interface GenerationProgressState {
  step: number;
  totalSteps: number;
  percent: number;
  label: string;
  sublabel?: string;
}

export interface TransitionMeta {
  kind: TransitionKind;
  title: string;
  subtitle: string;
}

export function shouldShowBootLoader(authReady: boolean, search: string): boolean {
  if (authReady) return false;
  try {
    const params = new URLSearchParams(search);
    if (params.get('autostart') === '1') {
      return false;
    }
  } catch {
    // Ignore malformed query string
  }
  return true;
}

export function computeGenerationProgress(
  step: number,
  totalSteps: number,
  label: string,
  sublabel?: string
): GenerationProgressState {
  const safeTotal = Math.max(1, Math.floor(totalSteps));
  const safeStep = Math.max(0, Math.min(safeTotal, Math.floor(step)));
  // Start at 12% so progress bar immediately shows visual momentum, scale smoothly up to 100%
  const rawPercent =
    safeStep === 0 ? 10 : safeStep >= safeTotal ? 100 : Math.round(12 + (safeStep / safeTotal) * 84);

  return {
    step: safeStep,
    totalSteps: safeTotal,
    percent: Math.max(0, Math.min(100, rawPercent)),
    label,
    sublabel,
  };
}

export function getTransitionMeta(kind: TransitionKind, detail?: string): TransitionMeta {
  switch (kind) {
    case 'enter-home':
      return {
        kind,
        title: 'Memuat Beranda SiapCPNS',
        subtitle: detail || 'Menyiapkan bank soal SKD dan riwayat skor Anda...',
      };
    case 'open-auth':
      return {
        kind,
        title: 'Membuka Halaman Akun',
        subtitle: detail || 'Menyiapkan layanan autentikasi akun...',
      };
    case 'open-references':
      return {
        kind,
        title: 'Membuka Referensi Google Drive',
        subtitle: detail || 'Memuat modul materi CPNS dan daftar kontributor terverifikasi...',
      };
    case 'start-quiz':
      return {
        kind,
        title: 'Menyiapkan Sesi Ujian CAT',
        subtitle: detail || 'Menyusun paket soal dan mengacak urutan opsi jawaban...',
      };
    case 'retry-quiz':
      return {
        kind,
        title: 'Memulai Ulang Sesi Latihan',
        subtitle: detail || 'Menyiapkan set soal baru untuk sesi berikutnya...',
      };
    case 'finish-quiz':
      return {
        kind,
        title: 'Menghitung Hasil & Evaluasi',
        subtitle: detail || 'Merekap skor ambang batas BKN dan pembahasan soal...',
      };
  }
}
