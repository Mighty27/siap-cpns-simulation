import {
  FriendEntry,
  FriendRankingRow,
  LearnerStats,
  ScoreHistoryEntry,
} from '../types/cpns';

/**
 * Menghasilkan Kode Teman deterministik sepanjang 6 karakter alfanumerik (mis. CPNS-A1B2C3)
 * dari UID pengguna agar mudah dibagikan tanpa membocorkan email.
 */
export function deriveFriendCode(uid: string): string {
  const clean = uid.replace(/[^a-zA-Z0-9]/g, '').toUpperCase();
  if (!clean) return 'CPNS-000000';
  let hash = 2166136261;
  for (let i = 0; i < clean.length; i++) {
    hash ^= clean.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const suffix = (hash >>> 0).toString(36).toUpperCase().padStart(6, '0').slice(0, 6);
  return `CPNS-${suffix}`;
}

export function normalizeFriendCode(input: string): string {
  const compact = input.trim().toUpperCase().replace(/\s+/g, '');
  if (!compact) return '';
  if (compact.startsWith('CPNS-')) return compact;
  if (/^[A-Z0-9]{6}$/.test(compact)) return `CPNS-${compact}`;
  return compact;
}

export function parseFriendLookupTarget(
  rawInput: string
): { kind: 'email'; email: string } | { kind: 'code'; code: string; docId: string } | { kind: 'invalid'; error: string } {
  const trimmed = rawInput.trim();
  if (!trimmed) {
    return {
      kind: 'invalid',
      error: 'Masukkan Kode Teman (mis. CPNS-XXXXXX) atau alamat email teman Anda.',
    };
  }

  if (trimmed.includes('@')) {
    const email = trimmed.toLowerCase();
    const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailPattern.test(email) || email.length > 160) {
      return { kind: 'invalid', error: 'Format alamat email teman tidak valid.' };
    }
    return { kind: 'email', email };
  }

  const normalizedCode = normalizeFriendCode(trimmed);
  if (!/^CPNS-[A-Z0-9]{4,12}$/.test(normalizedCode)) {
    return {
      kind: 'invalid',
      error: 'Format Kode Teman harus seperti CPNS-XXXXXX atau masukkan alamat email yang valid.',
    };
  }

  return {
    kind: 'code',
    code: normalizedCode,
    docId: `code_${normalizedCode.replace(/[^A-Z0-9_-]/g, '_')}`,
  };
}

/**
 * Menghitung hash SHA-256 hex untuk email agar pencarian teman via email
 * tidak perlu menyimpan atau mengekspos alamat email secara publik di Firestore.
 */
export async function buildEmailLookupDocId(email: string): Promise<string> {
  const normalized = email.trim().toLowerCase();
  const encoded = new TextEncoder().encode(normalized);

  if (typeof globalThis.crypto !== 'undefined' && globalThis.crypto.subtle) {
    const digest = await globalThis.crypto.subtle.digest('SHA-256', encoded);
    const hex = Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
    return `email_${hex}`;
  }

  // Fallback deterministik untuk lingkungan non-WebCrypto
  let h1 = 0x811c9dc5;
  let h2 = 0x9e3779b9;
  for (let i = 0; i < encoded.length; i++) {
    h1 ^= encoded[i];
    h1 = Math.imul(h1, 0x01000193);
    h2 ^= encoded[i] + i;
    h2 = Math.imul(h2, 0x85ebca6b);
  }
  return `email_${(h1 >>> 0).toString(16).padStart(8, '0')}${(h2 >>> 0).toString(16).padStart(8, '0')}`;
}

export function buildLearnerStatsSummary(params: {
  uid: string;
  displayName: string;
  history: ScoreHistoryEntry[];
  nowIso?: string;
}): LearnerStats {
  const { uid, displayName, history, nowIso = new Date().toISOString() } = params;
  const friendCode = deriveFriendCode(uid);
  const safeName = displayName.trim().slice(0, 80) || 'Peserta CPNS';

  if (history.length === 0) {
    return {
      uid,
      displayName: safeName,
      friendCode,
      sessionsCount: 0,
      bestPercentage: 0,
      averagePercentage: 0,
      latestPercentage: 0,
      latestScore: 0,
      latestMaxScore: 0,
      latestMode: 'BARU',
      latestTiuPercent: null,
      latestTwkPercent: null,
      latestTkpPercent: null,
      latestStudyIso: nowIso,
    };
  }

  const sorted = [...history].sort(
    (a, b) => new Date(a.dateIso).getTime() - new Date(b.dateIso).getTime()
  );

  const percentages = sorted.map((entry) => {
    if (!entry.maxScore || entry.maxScore <= 0) return 0;
    return Math.min(100, Math.max(0, Math.round((entry.totalScore / entry.maxScore) * 100)));
  });

  const bestPercentage = Math.max(...percentages);
  const averagePercentage = Math.round(
    percentages.reduce((sum, p) => sum + p, 0) / percentages.length
  );
  const latest = sorted[sorted.length - 1];
  const latestPercentage = percentages[percentages.length - 1];

  return {
    uid,
    displayName: safeName,
    friendCode,
    sessionsCount: sorted.length,
    bestPercentage,
    averagePercentage,
    latestPercentage,
    latestScore: Math.max(0, Math.round(latest.totalScore)),
    latestMaxScore: Math.max(1, Math.round(latest.maxScore)),
    latestMode: latest.mode,
    latestTiuPercent: typeof latest.tiuPercent === 'number' ? latest.tiuPercent : null,
    latestTwkPercent: typeof latest.twkPercent === 'number' ? latest.twkPercent : null,
    latestTkpPercent: typeof latest.tkpPercent === 'number' ? latest.tkpPercent : null,
    latestStudyIso: latest.dateIso || nowIso,
  };
}

export function buildFriendLeaderboard(params: {
  selfStats: LearnerStats | null;
  friends: FriendEntry[];
  friendStatsByUid: Record<string, LearnerStats>;
}): FriendRankingRow[] {
  const { selfStats, friends, friendStatsByUid } = params;
  const rows: Omit<FriendRankingRow, 'rank'>[] = [];

  if (selfStats) {
    rows.push({
      ...selfStats,
      isSelf: true,
    });
  }

  for (const friend of friends) {
    if (selfStats && friend.friendUid === selfStats.uid) continue;
    const stats = friendStatsByUid[friend.friendUid];
    if (stats) {
      rows.push({
        ...stats,
        isSelf: false,
        addedAt: friend.addedAt,
      });
    } else {
      rows.push({
        uid: friend.friendUid,
        displayName: friend.displayName,
        friendCode: friend.friendCode,
        sessionsCount: 0,
        bestPercentage: 0,
        averagePercentage: 0,
        latestPercentage: 0,
        latestScore: 0,
        latestMaxScore: 0,
        latestMode: 'BARU',
        latestTiuPercent: null,
        latestTwkPercent: null,
        latestTkpPercent: null,
        latestStudyIso: friend.addedAt,
        isSelf: false,
        addedAt: friend.addedAt,
      });
    }
  }

  rows.sort((a, b) => {
    if (b.bestPercentage !== a.bestPercentage) return b.bestPercentage - a.bestPercentage;
    if (b.averagePercentage !== a.averagePercentage) {
      return b.averagePercentage - a.averagePercentage;
    }
    if (b.sessionsCount !== a.sessionsCount) return b.sessionsCount - a.sessionsCount;
    if (b.latestPercentage !== a.latestPercentage) return b.latestPercentage - a.latestPercentage;
    return a.displayName.localeCompare(b.displayName, 'id-ID');
  });

  return rows.map((row, idx) => ({
    ...row,
    rank: idx + 1,
  }));
}

export function formatShortStudyDate(iso: string): string {
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return 'Belum ada sesi';
  return dt.toLocaleDateString('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}
