import { useState } from 'react';
import { User } from 'firebase/auth';
import {
  Check,
  ChevronDown,
  Copy,
  Loader2,
  LogIn,
  RefreshCw,
  Trash2,
  Trophy,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { FriendRankingRow } from '../types/cpns';
import { formatShortStudyDate } from '../utils/friendLogic';

interface FriendsSectionProps {
  variant?: 'sidebar' | 'drawer';
  currentUser: User | null;
  ownFriendCode: string | null;
  leaderboardRows: FriendRankingRow[];
  friendsCount: number;
  isLoadingFriends: boolean;
  removingFriendUid: string | null;
  syncError: string | null;
  onAddFriend: (identifier: string) => Promise<{ added: boolean; message: string }>;
  onRemoveFriend: (friendUid: string) => Promise<void>;
  onRefreshFriendsStats: () => Promise<void>;
  onRequireAuth: () => void;
  onCloseDrawer?: () => void;
}

export function FriendsSection({
  variant = 'sidebar',
  currentUser,
  ownFriendCode,
  leaderboardRows,
  friendsCount,
  isLoadingFriends,
  removingFriendUid,
  syncError,
  onAddFriend,
  onRemoveFriend,
  onRefreshFriendsStats,
  onRequireAuth,
  onCloseDrawer,
}: FriendsSectionProps) {
  const [friendInput, setFriendInput] = useState('');
  const [isAdding, setIsAdding] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(
    null
  );
  const [expandedFriendUids, setExpandedFriendUids] = useState<string[]>([]);

  const isVerified = Boolean(currentUser && currentUser.emailVerified);
  const isDrawer = variant === 'drawer';

  const handleCopyCode = async () => {
    if (!ownFriendCode || typeof navigator === 'undefined' || !navigator.clipboard) return;
    try {
      await navigator.clipboard.writeText(ownFriendCode);
      setCopiedCode(true);
      window.setTimeout(() => setCopiedCode(false), 2000);
    } catch {
      // Clipboard blocked by browser policy
    }
  };

  const handleSubmitAddFriend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!friendInput.trim()) return;
    setFeedback(null);
    setIsAdding(true);
    try {
      const outcome = await onAddFriend(friendInput.trim());
      setFeedback({
        type: outcome.added ? 'success' : 'error',
        message: outcome.message,
      });
      if (outcome.added) {
        setFriendInput('');
      }
    } finally {
      setIsAdding(false);
    }
  };

  const handleRefreshStats = async () => {
    setIsRefreshing(true);
    try {
      await onRefreshFriendsStats();
    } finally {
      setIsRefreshing(false);
    }
  };

  const toggleExpandRow = (uid: string) => {
    setExpandedFriendUids((prev) =>
      prev.includes(uid) ? prev.filter((id) => id !== uid) : [...prev, uid]
    );
  };

  return (
    <div
      className={
        isDrawer
          ? 'flex h-full flex-col gap-5 p-5'
          : 'flex flex-col gap-4 rounded-xl border border-[#e2dfd7] bg-[#fbfaf7] p-5 dark:border-[#26322d] dark:bg-[#171f1c]'
      }
    >
      {/* Header Sidebar */}
      <div className="flex items-start justify-between gap-3 border-b border-[#e8e5dd] pb-3.5 dark:border-[#24302b]">
        <div>
          <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[#1d5b4c] dark:text-[#45c4a3]">
            <Users className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Komunitas Belajar</span>
          </div>
          <h2 className="mt-1 font-display text-lg font-bold leading-snug text-[#18221e] dark:text-[#edf2ef]">
            Teman &amp; Peringkat Belajar
          </h2>
          <p className="mt-1 text-xs leading-relaxed text-[#5c6660] dark:text-[#9aa8a2]">
            Tambahkan teman via Kode Teman atau Email untuk melihat perbandingan skor.
          </p>
        </div>

        {isDrawer && onCloseDrawer && (
          <button
            type="button"
            onClick={onCloseDrawer}
            aria-label="Tutup sidebar pertemanan"
            className="rounded-lg border border-[#d6d2c7] bg-white p-1.5 text-[#4a5550] hover:bg-[#efece4] cursor-pointer dark:border-[#2c3a34] dark:bg-[#121816] dark:text-[#a8b5af] dark:hover:bg-[#1e2824]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        )}
      </div>

      {/* Kode Teman & Tombol Segarkan */}
      {isVerified && ownFriendCode && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#d6d2c7] bg-white px-3 py-2.5 dark:border-[#2c3a34] dark:bg-[#121816]">
          <div className="flex items-center gap-1.5">
            <span className="text-[11px] text-[#5c6660] dark:text-[#9aa8a2]">Kode:</span>
            <span className="font-mono text-xs font-bold text-[#1d5b4c] tabular-nums dark:text-[#45c4a3]">
              {ownFriendCode}
            </span>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={handleCopyCode}
              aria-label="Salin Kode Teman"
              className="inline-flex items-center gap-1 rounded px-2 py-1 text-[11px] font-semibold text-[#18221e] hover:bg-[#efece4] cursor-pointer dark:text-[#edf2ef] dark:hover:bg-[#1e2824]"
            >
              {copiedCode ? (
                <>
                  <Check className="h-3 w-3 text-[#047857] dark:text-[#34d399]" aria-hidden="true" />
                  <span className="text-[#047857] dark:text-[#34d399]">Tersalin</span>
                </>
              ) : (
                <>
                  <Copy className="h-3 w-3" aria-hidden="true" />
                  <span>Salin</span>
                </>
              )}
            </button>

            {friendsCount > 0 && (
              <button
                type="button"
                onClick={handleRefreshStats}
                disabled={isRefreshing}
                aria-label="Segarkan skor teman"
                className="inline-flex items-center gap-1 rounded border border-[#d6d2c7] bg-[#fbfaf7] px-2 py-1 text-[11px] font-semibold text-[#18221e] hover:bg-[#efece4] disabled:opacity-60 cursor-pointer dark:border-[#2c3a34] dark:bg-[#171f1c] dark:text-[#edf2ef] dark:hover:bg-[#1e2824]"
              >
                <RefreshCw
                  className={`h-3 w-3 ${isRefreshing ? 'animate-spin' : ''}`}
                  aria-hidden="true"
                />
                <span>Segarkan</span>
              </button>
            )}
          </div>
        </div>
      )}

      {/* Add Friend Panel / Auth Prompt */}
      <div>
        {!isVerified ? (
          <div className="flex flex-col gap-3 rounded-lg border border-[#d6d2c7] bg-white p-3.5 dark:border-[#2a3832] dark:bg-[#121816]">
            <div>
              <p className="text-xs font-bold text-[#18221e] dark:text-[#edf2ef]">
                Masuk untuk Menambah Teman
              </p>
              <p className="mt-1 text-[11px] leading-relaxed text-[#5c6660] dark:text-[#9aa8a2]">
                {currentUser && !currentUser.emailVerified
                  ? 'Verifikasi email Anda untuk memperoleh Kode Teman dan sinkronisasi peringkat.'
                  : 'Masuk atau daftar akun SiapCPNS untuk menambah teman dan memantau ranking belajar.'}
              </p>
            </div>
            <button
              type="button"
              onClick={onRequireAuth}
              className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#1d5b4c] px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#16473b] cursor-pointer dark:bg-[#237562] dark:hover:bg-[#1d5b4c]"
            >
              <LogIn className="h-3.5 w-3.5" aria-hidden="true" />
              <span>
                {currentUser && !currentUser.emailVerified
                  ? 'Cek Verifikasi Akun'
                  : 'Masuk / Daftar Akun'}
              </span>
            </button>
          </div>
        ) : (
          <form
            onSubmit={handleSubmitAddFriend}
            className="rounded-lg border border-[#e2dfd7] bg-white p-3.5 dark:border-[#2a3832] dark:bg-[#121816]"
          >
            <label
              htmlFor={`friend-identifier-input-${variant}`}
              className="block text-[11px] font-semibold text-[#18221e] dark:text-[#edf2ef]"
            >
              Tambah Teman (Kode Teman / Email)
            </label>
            <div className="mt-2 flex flex-col gap-2">
              <input
                id={`friend-identifier-input-${variant}`}
                type="text"
                value={friendInput}
                onChange={(e) => {
                  setFriendInput(e.target.value);
                  if (feedback) setFeedback(null);
                }}
                disabled={isAdding}
                placeholder="CPNS-A1B2C3 atau teman@gmail.com"
                className="w-full rounded-lg border border-[#d6d2c7] bg-[#fbfaf7] px-3 py-2 text-xs text-[#18221e] placeholder:text-[#7c8580] focus:border-[#1d5b4c] focus:outline-none disabled:opacity-60 dark:border-[#2c3a34] dark:bg-[#171f1c] dark:text-[#edf2ef] dark:placeholder:text-[#6e7d77] dark:focus:border-[#45c4a3]"
              />
              <button
                type="submit"
                disabled={isAdding || !friendInput.trim()}
                className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-[#1d5b4c] px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#16473b] disabled:opacity-55 cursor-pointer dark:bg-[#237562] dark:hover:bg-[#1d5b4c]"
              >
                {isAdding ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                    <span>Mencari Teman...</span>
                  </>
                ) : (
                  <>
                    <UserPlus className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Tambah Teman</span>
                  </>
                )}
              </button>
            </div>

            {feedback && (
              <div
                role={feedback.type === 'error' ? 'alert' : 'status'}
                className={`mt-2.5 rounded-lg border px-3 py-2 text-[11px] font-medium leading-relaxed ${
                  feedback.type === 'error'
                    ? 'border-[#fecaca] bg-[#fef2f2] text-[#991b1b] dark:border-[#7f1d1d] dark:bg-[#451a1a] dark:text-[#fca5a5]'
                    : 'border-[#a7f3d0] bg-[#ecfdf5] text-[#065f46] dark:border-[#065f46] dark:bg-[#064e3b]/50 dark:text-[#6ee7b7]'
                }`}
              >
                {feedback.message}
              </div>
            )}
          </form>
        )}

        {syncError && (
          <div
            role="alert"
            className="mt-2.5 rounded-lg border border-[#fde68a] bg-[#fffbeb] px-3 py-2.5 text-[11px] leading-relaxed text-[#92400e] dark:border-[#78350f] dark:bg-[#451a03]/45 dark:text-[#fcd34d]"
          >
            {syncError}
          </div>
        )}
      </div>

      {/* Leaderboard / Friend Ranking List */}
      <div className="flex flex-1 flex-col">
        <div className="flex items-center justify-between gap-2">
          <h3 className="inline-flex items-center gap-1.5 font-display text-xs font-bold text-[#18221e] dark:text-[#edf2ef]">
            <Trophy className="h-3.5 w-3.5 text-[#d97706] dark:text-[#fbbf24]" aria-hidden="true" />
            <span>Peringkat Belajar ({leaderboardRows.length})</span>
          </h3>
          <span className="text-[10px] text-[#5c6660] dark:text-[#9aa8a2]">
            Klik untuk detail
          </span>
        </div>

        {isLoadingFriends ? (
          <div className="mt-2.5 flex items-center gap-2 rounded-lg border border-[#e2dfd7] bg-white px-3 py-5 text-xs text-[#5c6660] dark:border-[#2a3832] dark:bg-[#121816] dark:text-[#9aa8a2]">
            <Loader2 className="h-4 w-4 animate-spin text-[#1d5b4c] dark:text-[#45c4a3]" aria-hidden="true" />
            <span>Memuat daftar teman...</span>
          </div>
        ) : leaderboardRows.length === 0 ? (
          <div className="mt-2.5 rounded-lg border border-dashed border-[#d6d2c7] bg-white px-3.5 py-5 text-center text-[11px] leading-relaxed text-[#5c6660] dark:border-[#2c3a34] dark:bg-[#121816] dark:text-[#9aa8a2]">
            Belum ada data peringkat. Selesaikan 1 sesi latihan atau masuk untuk melihat ranking belajar Anda dan teman.
          </div>
        ) : (
          <div className="mt-2.5 flex flex-col gap-2">
            {leaderboardRows.map((row) => {
              const isExpanded = expandedFriendUids.includes(row.uid);
              const isRemovingThis = removingFriendUid === row.uid;
              const rankHighlight =
                row.rank === 1
                  ? 'border-[#d97706] bg-[#fffbeb] text-[#92400e] dark:border-[#b45309] dark:bg-[#451a03]/60 dark:text-[#fcd34d]'
                  : row.rank === 2
                    ? 'border-[#9ca3af] bg-[#f3f4f6] text-[#374151] dark:border-[#4b5563] dark:bg-[#1f2937] dark:text-[#e5e7eb]'
                    : row.rank === 3
                      ? 'border-[#c2410c] bg-[#fff7ed] text-[#9a3412] dark:border-[#9a3412] dark:bg-[#431407]/60 dark:text-[#fdba74]'
                      : 'border-[#d6d2c7] bg-[#f6f4ef] text-[#4a5550] dark:border-[#2c3a34] dark:bg-[#1a2420] dark:text-[#a8b5af]';

              return (
                <div
                  key={row.uid}
                  className={`overflow-hidden rounded-lg border transition-colors ${
                    row.isSelf
                      ? 'border-[#1d5b4c]/55 bg-white dark:border-[#3da88e]/50 dark:bg-[#121816]'
                      : 'border-[#e2dfd7] bg-white dark:border-[#2a3832] dark:bg-[#121816]'
                  }`}
                >
                  <button
                    type="button"
                    aria-expanded={isExpanded}
                    onClick={() => toggleExpandRow(row.uid)}
                    className="flex w-full items-center justify-between gap-2.5 px-3 py-2.5 text-left transition-colors hover:bg-[#f6f4ef] cursor-pointer dark:hover:bg-[#18211d]"
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      <span
                        className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-md border font-mono text-[11px] font-bold tabular-nums ${rankHighlight}`}
                      >
                        #{row.rank}
                      </span>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="truncate text-xs font-bold text-[#18221e] dark:text-[#edf2ef]">
                            {row.displayName}
                          </span>
                          {row.isSelf && (
                            <span className="shrink-0 font-mono text-[10px] font-bold text-[#1d5b4c] dark:text-[#45c4a3]">
                              (Anda)
                            </span>
                          )}
                        </div>
                        <p className="mt-0.5 truncate text-[10px] text-[#5c6660] tabular-nums dark:text-[#9aa8a2]">
                          {row.sessionsCount} sesi · Rata-rata {row.averagePercentage}%
                        </p>
                      </div>
                    </div>

                    <div className="flex shrink-0 items-center gap-2">
                      <div className="text-right">
                        <p className="text-[10px] text-[#5c6660] dark:text-[#9aa8a2]">Terbaik</p>
                        <p className="font-mono text-xs font-bold text-[#1d5b4c] tabular-nums dark:text-[#45c4a3]">
                          {row.bestPercentage}%
                        </p>
                      </div>
                      <ChevronDown
                        className={`h-3.5 w-3.5 text-[#5c6660] transition-transform duration-200 dark:text-[#9aa8a2] ${
                          isExpanded ? 'rotate-180' : ''
                        }`}
                        aria-hidden="true"
                      />
                    </div>
                  </button>

                  {isExpanded && (
                    <div className="border-t border-[#e8e5dd] bg-[#fbfaf7] px-3 py-3 dark:border-[#24302b] dark:bg-[#171f1c]">
                      <div className="grid grid-cols-2 gap-2">
                        <div className="rounded border border-[#e2dfd7] bg-white p-2 dark:border-[#2a3832] dark:bg-[#121816]">
                          <p className="text-[10px] text-[#5c6660] dark:text-[#9aa8a2]">
                            Sesi Terakhir
                          </p>
                          <p className="mt-0.5 font-mono text-xs font-bold text-[#18221e] tabular-nums dark:text-[#edf2ef]">
                            {row.sessionsCount > 0
                              ? `${row.latestMode} · ${row.latestScore}/${row.latestMaxScore}`
                              : 'Belum latihan'}
                          </p>
                        </div>
                        <div className="rounded border border-[#e2dfd7] bg-white p-2 dark:border-[#2a3832] dark:bg-[#121816]">
                          <p className="text-[10px] text-[#5c6660] dark:text-[#9aa8a2]">
                            TIU Terakhir
                          </p>
                          <p className="mt-0.5 font-mono text-xs font-bold text-[#1d5b4c] tabular-nums dark:text-[#45c4a3]">
                            {row.latestTiuPercent !== null ? `${row.latestTiuPercent}%` : '—'}
                          </p>
                        </div>
                        <div className="rounded border border-[#e2dfd7] bg-white p-2 dark:border-[#2a3832] dark:bg-[#121816]">
                          <p className="text-[10px] text-[#5c6660] dark:text-[#9aa8a2]">
                            TWK Terakhir
                          </p>
                          <p className="mt-0.5 font-mono text-xs font-bold text-[#2563eb] tabular-nums dark:text-[#60a5fa]">
                            {row.latestTwkPercent !== null ? `${row.latestTwkPercent}%` : '—'}
                          </p>
                        </div>
                        <div className="rounded border border-[#e2dfd7] bg-white p-2 dark:border-[#2a3832] dark:bg-[#121816]">
                          <p className="text-[10px] text-[#5c6660] dark:text-[#9aa8a2]">
                            TKP Terakhir
                          </p>
                          <p className="mt-0.5 font-mono text-xs font-bold text-[#d97706] tabular-nums dark:text-[#fbbf24]">
                            {row.latestTkpPercent !== null ? `${row.latestTkpPercent}%` : '—'}
                          </p>
                        </div>
                      </div>

                      <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#5c6660] dark:text-[#9aa8a2]">
                        <span className="tabular-nums">
                          {row.sessionsCount > 0
                            ? `${formatShortStudyDate(row.latestStudyIso)} (${row.latestPercentage}%)`
                            : `${row.friendCode}`}
                        </span>

                        {!row.isSelf && isVerified && (
                          <button
                            type="button"
                            disabled={isRemovingThis}
                            onClick={() => onRemoveFriend(row.uid)}
                            className="inline-flex items-center gap-1 rounded px-2 py-1 text-[11px] font-medium text-[#991b1b] hover:bg-[#fef2f2] disabled:opacity-60 cursor-pointer dark:text-[#f87171] dark:hover:bg-[#451a1a]"
                          >
                            {isRemovingThis ? (
                              <Loader2 className="h-3 w-3 animate-spin" aria-hidden="true" />
                            ) : (
                              <Trash2 className="h-3 w-3" aria-hidden="true" />
                            )}
                            <span>{isRemovingThis ? 'Menghapus...' : 'Hapus'}</span>
                          </button>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
