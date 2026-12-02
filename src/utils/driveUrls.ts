import { DriveReference } from '../types/cpns';

export const DEFAULT_DRIVE_REFERENCES: DriveReference[] = [
  {
    id: 'default-skd',
    label: 'Folder Utama Materi SKD CPNS',
    url: 'https://drive.google.com/drive/folders/17_2EWyscMd9lukFe8NbIICBFgxDynhai',
    isDefault: true,
    contributorName: 'Tim Kurikulum SiapCPNS',
    addedAt: '2026-12-01T00:00:00.000Z',
    detectedTopics: ['TIU', 'TWK', 'TKP'],
  },
  {
    id: 'default-tiu',
    label: 'Folder Materi TIU CPNS',
    url: 'https://drive.google.com/drive/folders/1zSSOJ7LTZmkwuezNfmmd_4BwLmlkF6zS',
    isDefault: true,
    contributorName: 'Tim Kurikulum SiapCPNS',
    addedAt: '2026-12-01T00:00:00.000Z',
    detectedTopics: ['TIU', 'Aritmatika', 'Deret', 'Silogisme'],
  },
  {
    id: 'default-bank-tiu',
    label: 'Folder Khusus Bank Soal TIU',
    url: 'https://drive.google.com/drive/folders/1rjs8lXRyAqK_8PdumjuVF3JK7fURCU3G',
    isDefault: true,
    contributorName: 'Tim Kurikulum SiapCPNS',
    addedAt: '2026-12-01T00:00:00.000Z',
    detectedTopics: ['TIU', 'Bank Soal', 'Analisa TIU'],
  },
];

export function formatReferenceDate(dateIso: string): string {
  const d = new Date(dateIso);
  if (Number.isNaN(d.getTime())) return 'Tanggal tidak diketahui';
  return d.toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
}

const ALLOWED_DRIVE_HOSTS = new Set(['drive.google.com', 'docs.google.com']);

export function validateDriveUrl(rawUrl: string): { valid: boolean; normalizedUrl?: string; error?: string } {
  const trimmed = rawUrl.trim();
  if (!trimmed) {
    return { valid: false, error: 'Masukkan tautan Google Drive terlebih dahulu.' };
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return { valid: false, error: 'Format tautan tidak valid. Pastikan diawali https://' };
  }

  if (parsed.protocol !== 'https:') {
    return { valid: false, error: 'Tautan harus menggunakan protokol https://' };
  }

  if (!ALLOWED_DRIVE_HOSTS.has(parsed.hostname.toLowerCase())) {
    return {
      valid: false,
      error: 'Hanya tautan dari drive.google.com atau docs.google.com yang diizinkan.',
    };
  }

  if (!parsed.pathname || parsed.pathname === '/') {
    return { valid: false, error: 'Tautan harus mengarah ke folder atau dokumen Google Drive.' };
  }

  return { valid: true, normalizedUrl: parsed.toString() };
}

export function extractDriveResourceId(url: string): { kind: 'folder' | 'document' | 'file' | 'unknown'; id: string | null } {
  try {
    const parsed = new URL(url);
    const folderMatch = parsed.pathname.match(/\/folders\/([a-zA-Z0-9_-]+)/);
    if (folderMatch) {
      return { kind: 'folder', id: folderMatch[1] };
    }
    const docMatch = parsed.pathname.match(/\/document\/d\/([a-zA-Z0-9_-]+)/);
    if (docMatch) {
      return { kind: 'document', id: docMatch[1] };
    }
    const fileMatch = parsed.pathname.match(/\/file\/d\/([a-zA-Z0-9_-]+)/);
    if (fileMatch) {
      return { kind: 'file', id: fileMatch[1] };
    }
    const idParam = parsed.searchParams.get('id');
    if (idParam && /^[a-zA-Z0-9_-]+$/.test(idParam)) {
      return { kind: 'file', id: idParam };
    }
    return { kind: 'unknown', id: null };
  } catch {
    return { kind: 'unknown', id: null };
  }
}
