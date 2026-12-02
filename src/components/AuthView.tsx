import { useState } from 'react';
import {
  createUserWithEmailAndPassword,
  sendEmailVerification,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
  User,
} from 'firebase/auth';
import { ArrowLeft, CheckCircle2, Loader2, LogOut, Mail, ShieldCheck, UserCheck } from 'lucide-react';
import { auth, googleProvider } from '../firebase';
import { ensureUserProfileDoc } from '../services/firestoreService';

interface AuthViewProps {
  currentUser: User | null;
  initialTab?: 'login' | 'register';
  contextNotice?: string | null;
  canReturnBack?: boolean;
  onAuthBusyChange?: (busy: boolean) => void;
  onSuccessBackHome: () => void;
}

function mapFirebaseAuthError(err: unknown): string {
  const code = (err as { code?: string })?.code || '';
  switch (code) {
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'Email atau kata sandi tidak cocok. Periksa kembali data masuk Anda.';
    case 'auth/email-already-in-use':
      return 'Email ini sudah terdaftar. Silakan masuk melalui tab Masuk atau gunakan Google.';
    case 'auth/weak-password':
      return 'Kata sandi terlalu lemah. Gunakan minimal 6 karakter.';
    case 'auth/invalid-email':
      return 'Format alamat email tidak valid.';
    case 'auth/popup-closed-by-user':
      return 'Jendela login Google ditutup sebelum selesai.';
    case 'auth/operation-not-allowed':
      return 'Login Email/Kata Sandi belum diaktifkan di Firebase Console (Authentication → Sign-in method → Email/Password). Gunakan tombol Masuk dengan Google di atas untuk masuk langsung.';
    default:
      return err instanceof Error ? err.message : 'Gagal memproses autentikasi akun.';
  }
}

export function AuthView({
  currentUser,
  initialTab = 'login',
  contextNotice,
  canReturnBack = false,
  onAuthBusyChange,
  onSuccessBackHome,
}: AuthViewProps) {
  const [tab, setTab] = useState<'login' | 'register'>(initialTab);
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSigningOut, setIsSigningOut] = useState(false);
  const [loadingLabel, setLoadingLabel] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);

  const setBusyState = (busy: boolean, label: string | null = null) => {
    setIsSubmitting(busy);
    setLoadingLabel(label);
    onAuthBusyChange?.(busy);
  };

  const handleGoogleAuth = async () => {
    setErrorMsg(null);
    setInfoMsg(null);
    setBusyState(true, 'Menghubungkan jendela login Google...');
    try {
      const cred = await signInWithPopup(auth, googleProvider);
      setLoadingLabel('Menyiapkan profil akun Anda...');
      await ensureUserProfileDoc(cred.user);
      onSuccessBackHome();
    } catch (err) {
      setErrorMsg(mapFirebaseAuthError(err));
    } finally {
      setBusyState(false, null);
    }
  };

  const handleEmailAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setInfoMsg(null);

    const trimmedEmail = email.trim();
    if (!trimmedEmail || !password) {
      setErrorMsg('Lengkapi email dan kata sandi terlebih dahulu.');
      return;
    }

    if (tab === 'register' && fullName.trim().length < 2) {
      setErrorMsg('Masukkan nama lengkap minimal 2 karakter untuk pencantuman kontributor.');
      return;
    }

    setBusyState(
      true,
      tab === 'register'
        ? 'Mendaftarkan akun baru SiapCPNS...'
        : 'Memverifikasi email dan kata sandi...'
    );
    try {
      if (tab === 'register') {
        const cred = await createUserWithEmailAndPassword(auth, trimmedEmail, password);
        setLoadingLabel('Menyimpan nama kontributor & mengirim email verifikasi...');
        await updateProfile(cred.user, { displayName: fullName.trim().slice(0, 80) });
        await sendEmailVerification(cred.user);
        setInfoMsg(
          'Akun berhasil didaftarkan! Tautan verifikasi telah dikirim ke email Anda. Klik tautan tersebut lalu periksa status di bawah agar Anda dapat menambahkan referensi materi Drive.'
        );
      } else {
        const cred = await signInWithEmailAndPassword(auth, trimmedEmail, password);
        if (cred.user.emailVerified) {
          setLoadingLabel('Menyiapkan ruang latihan & riwayat skor...');
          await ensureUserProfileDoc(cred.user);
          onSuccessBackHome();
        } else {
          setInfoMsg(
            'Email Anda belum terverifikasi. Periksa kotak masuk email Anda atau klik kirim ulang tautan verifikasi.'
          );
        }
      }
    } catch (err) {
      setErrorMsg(mapFirebaseAuthError(err));
    } finally {
      setBusyState(false, null);
    }
  };

  const handleResendVerification = async () => {
    if (!currentUser) return;
    setErrorMsg(null);
    setInfoMsg(null);
    setBusyState(true, 'Mengirim ulang tautan verifikasi email...');
    try {
      await sendEmailVerification(currentUser);
      setInfoMsg('Email verifikasi baru telah dikirim. Periksa kotak masuk atau folder spam Anda.');
    } catch (err) {
      setErrorMsg(mapFirebaseAuthError(err));
    } finally {
      setBusyState(false, null);
    }
  };

  const handleCheckVerification = async () => {
    if (!currentUser) return;
    setErrorMsg(null);
    setInfoMsg(null);
    setBusyState(true, 'Memeriksa status verifikasi email...');
    try {
      await currentUser.reload();
      if (currentUser.emailVerified) {
        setLoadingLabel('Verifikasi berhasil! Menyiapkan akun...');
        await ensureUserProfileDoc(currentUser);
        onSuccessBackHome();
      } else {
        setInfoMsg(
          'Email masih tercatat belum terverifikasi. Klik tautan di kotak masuk Anda lalu coba periksa kembali.'
        );
      }
    } catch (err) {
      setErrorMsg(mapFirebaseAuthError(err));
    } finally {
      setBusyState(false, null);
    }
  };

  const handleSignOut = async () => {
    setErrorMsg(null);
    setInfoMsg(null);
    setIsSigningOut(true);
    setLoadingLabel('Mengakhiri sesi akun...');
    onAuthBusyChange?.(true);
    try {
      await signOut(auth);
    } catch (err) {
      setErrorMsg(mapFirebaseAuthError(err));
    } finally {
      setIsSigningOut(false);
      setLoadingLabel(null);
      onAuthBusyChange?.(false);
    }
  };

  if (currentUser) {
    return (
      <main className="mx-auto flex w-full max-w-xl flex-col gap-6 px-4 py-10 sm:px-6">
        <button
          type="button"
          onClick={onSuccessBackHome}
          className="inline-flex w-fit items-center gap-1.5 text-xs font-semibold text-[#1d5b4c] hover:underline cursor-pointer dark:text-[#45c4a3]"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>Kembali ke Beranda</span>
        </button>

        <section className="rounded-xl border border-[#e2dfd7] bg-[#fbfaf7] p-6 sm:p-8 dark:border-[#26322d] dark:bg-[#171f1c]">
          <div className="flex items-start justify-between gap-4 border-b border-[#e8e5dd] pb-4 dark:border-[#24302b]">
            <div>
              <p className="text-xs font-semibold text-[#1d5b4c] dark:text-[#45c4a3]">
                Akun Terhubung · SiapCPNS
              </p>
              <h1 className="mt-1 font-display text-2xl font-bold text-[#18221e] dark:text-[#edf2ef]">
                {currentUser.displayName || 'Peserta CPNS'}
              </h1>
              <p className="mt-1 text-sm text-[#5c6660] dark:text-[#9aa8a2]">{currentUser.email}</p>
            </div>
            <UserCheck className="h-6 w-6 shrink-0 text-[#1d5b4c] dark:text-[#45c4a3]" aria-hidden="true" />
          </div>

          <div className="mt-5 flex flex-col gap-3">
            {currentUser.emailVerified ? (
              <div className="flex items-center gap-2 rounded-lg border border-[#a7f3d0] bg-[#ecfdf5] px-4 py-3 text-xs font-medium text-[#065f46] dark:border-[#065f46] dark:bg-[#064e3b]/50 dark:text-[#6ee7b7]">
                <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>
                  Email terverifikasi. Nama Anda akan dicantumkan otomatis saat menyumbangkan referensi materi Drive CPNS.
                </span>
              </div>
            ) : (
              <div className="flex flex-col gap-2.5 rounded-lg border border-[#fde68a] bg-[#fffbeb] px-4 py-3 text-xs text-[#92400e] dark:border-[#78350f] dark:bg-[#451a03]/50 dark:text-[#fcd34d]">
                <p className="font-semibold">Email belum terverifikasi</p>
                <p>
                  Verifikasi email diperlukan sebelum Anda dapat menambahkan tautan referensi Google Drive ke sistem.
                </p>
                <div className="flex flex-wrap gap-2 pt-1">
                  <button
                    type="button"
                    onClick={handleResendVerification}
                    disabled={isSubmitting || isSigningOut}
                    className="inline-flex items-center gap-1.5 rounded-md bg-[#92400e] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#78350f] disabled:opacity-60 cursor-pointer"
                  >
                    {isSubmitting && <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />}
                    <span>Kirim Ulang Verifikasi</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleCheckVerification}
                    disabled={isSubmitting || isSigningOut}
                    className="rounded-md border border-[#d97706] px-3 py-1.5 text-xs font-semibold text-[#92400e] disabled:opacity-60 dark:text-[#fcd34d] cursor-pointer"
                  >
                    Saya Sudah Verifikasi (Periksa)
                  </button>
                </div>
              </div>
            )}

            {(isSubmitting || isSigningOut) && loadingLabel && (
              <div
                role="status"
                aria-live="polite"
                className="flex items-center gap-2 rounded-lg border border-[#cde6dd] bg-[#eef7f4] px-3.5 py-2.5 text-xs font-medium text-[#15483b] dark:border-[#235447] dark:bg-[#122b24] dark:text-[#a7e3d1]"
              >
                <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin" aria-hidden="true" />
                <span>{loadingLabel}</span>
              </div>
            )}

            {errorMsg && (
              <p role="alert" className="text-xs font-medium text-[#b91c1c] dark:text-[#f87171]">
                {errorMsg}
              </p>
            )}
            {infoMsg && (
              <p role="status" className="text-xs font-medium text-[#047857] dark:text-[#34d399]">
                {infoMsg}
              </p>
            )}
          </div>

          <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-[#e8e5dd] pt-5 dark:border-[#24302b]">
            <button
              type="button"
              onClick={onSuccessBackHome}
              disabled={isSubmitting || isSigningOut}
              className="rounded-lg bg-[#1d5b4c] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#16473b] disabled:opacity-60 cursor-pointer dark:bg-[#237562]"
            >
              Lanjut ke Latihan & Referensi
            </button>
            <button
              type="button"
              onClick={handleSignOut}
              disabled={isSubmitting || isSigningOut}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#d6d2c7] bg-white px-4 py-2.5 text-xs font-semibold text-[#991b1b] hover:bg-[#fef2f2] disabled:opacity-60 cursor-pointer dark:border-[#2c3a34] dark:bg-[#121816] dark:text-[#f87171] dark:hover:bg-[#451a1a]"
            >
              {isSigningOut ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
              ) : (
                <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              <span>{isSigningOut ? 'Keluar...' : 'Keluar dari Akun'}</span>
            </button>
          </div>
        </section>
      </main>
    );
  }

  return (
    <main className="mx-auto flex w-full max-w-lg flex-col gap-5 px-4 py-10 sm:px-6">
      {canReturnBack && (
        <button
          type="button"
          onClick={onSuccessBackHome}
          className="inline-flex w-fit items-center gap-1.5 text-xs font-semibold text-[#1d5b4c] hover:underline cursor-pointer dark:text-[#45c4a3]"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>Kembali ke Beranda</span>
        </button>
      )}

      <section className="rounded-xl border border-[#e2dfd7] bg-[#fbfaf7] p-6 sm:p-8 dark:border-[#26322d] dark:bg-[#171f1c]">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h1 className="font-display text-2xl font-bold text-[#18221e] dark:text-[#edf2ef]">
              {tab === 'login' ? 'Masuk ke SiapCPNS' : 'Daftar Akun SiapCPNS'}
            </h1>
            <p className="mt-1.5 text-sm leading-relaxed text-[#5c6660] dark:text-[#9aa8a2]">
              Simpan riwayat skor latihan dan sumbangkan referensi materi Google Drive CPNS dengan pencantuman nama kontributor Anda.
            </p>
          </div>
          <ShieldCheck className="h-6 w-6 shrink-0 text-[#1d5b4c] dark:text-[#45c4a3]" aria-hidden="true" />
        </div>

        {contextNotice && (
          <div className="mt-4 rounded-lg border border-[#cde6dd] bg-[#eef7f4] px-4 py-3 text-xs font-medium text-[#15483b] dark:border-[#235447] dark:bg-[#122b24] dark:text-[#a7e3d1]">
            {contextNotice}
          </div>
        )}

        {/* Tab Switcher: Masuk / Daftar */}
        <div
          role="tablist"
          aria-label="Pilih mode autentikasi"
          className="mt-6 grid grid-cols-2 gap-1 rounded-lg bg-[#efece4] p-1 dark:bg-[#121816]"
        >
          <button
            type="button"
            role="tab"
            disabled={isSubmitting}
            aria-selected={tab === 'login'}
            onClick={() => {
              setTab('login');
              setErrorMsg(null);
              setInfoMsg(null);
            }}
            className={`rounded-md py-2 text-xs font-semibold transition-colors disabled:opacity-60 cursor-pointer ${
              tab === 'login'
                ? 'bg-white text-[#18221e] shadow-xs dark:bg-[#1e2824] dark:text-[#edf2ef]'
                : 'text-[#5c6660] hover:text-[#18221e] dark:text-[#9aa8a2] dark:hover:text-[#edf2ef]'
            }`}
          >
            Masuk
          </button>
          <button
            type="button"
            role="tab"
            disabled={isSubmitting}
            aria-selected={tab === 'register'}
            onClick={() => {
              setTab('register');
              setErrorMsg(null);
              setInfoMsg(null);
            }}
            className={`rounded-md py-2 text-xs font-semibold transition-colors disabled:opacity-60 cursor-pointer ${
              tab === 'register'
                ? 'bg-white text-[#18221e] shadow-xs dark:bg-[#1e2824] dark:text-[#edf2ef]'
                : 'text-[#5c6660] hover:text-[#18221e] dark:text-[#9aa8a2] dark:hover:text-[#edf2ef]'
            }`}
          >
            Daftar Akun
          </button>
        </div>

        {/* Google One-Click Auth */}
        <div className="mt-5">
          <button
            type="button"
            onClick={handleGoogleAuth}
            disabled={isSubmitting}
            className="inline-flex w-full items-center justify-center gap-2.5 rounded-lg border border-[#d6d2c7] bg-white px-4 py-2.5 text-sm font-semibold text-[#18221e] shadow-xs transition-colors hover:bg-[#f1eee6] disabled:opacity-60 cursor-pointer dark:border-[#2c3a34] dark:bg-[#121816] dark:text-[#edf2ef] dark:hover:bg-[#1c2622]"
          >
            {isSubmitting ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            ) : (
              <svg className="h-4 w-4" viewBox="0 0 24 24" aria-hidden="true">
                <path
                  fill="#4285F4"
                  d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
                />
                <path
                  fill="#34A853"
                  d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.37 24 12 24Z"
                />
                <path
                  fill="#FBBC05"
                  d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
                />
                <path
                  fill="#EA4335"
                  d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.37 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
                />
              </svg>
            )}
            <span>{tab === 'login' ? 'Masuk dengan Google' : 'Daftar dengan Google'}</span>
          </button>
        </div>

        <div className="my-5 flex items-center gap-3 text-xs text-[#6e7772] dark:text-[#86948e]">
          <div className="h-px flex-1 bg-[#e2dfd7] dark:bg-[#26322d]" />
          <span>atau gunakan email</span>
          <div className="h-px flex-1 bg-[#e2dfd7] dark:bg-[#26322d]" />
        </div>

        {/* Email & Password Form */}
        <form onSubmit={handleEmailAuth} className="flex flex-col gap-4">
          {tab === 'register' && (
            <div>
              <label
                htmlFor="auth-fullname"
                className="block text-xs font-semibold text-[#18221e] dark:text-[#edf2ef]"
              >
                Nama Lengkap (untuk pencantuman kontributor)
              </label>
              <input
                id="auth-fullname"
                type="text"
                required
                disabled={isSubmitting}
                minLength={2}
                maxLength={80}
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Mis. Andi Pratama"
                className="mt-1.5 w-full rounded-lg border border-[#d6d2c7] bg-white px-3.5 py-2.5 text-sm text-[#18221e] focus:border-[#1d5b4c] focus:outline-none disabled:opacity-60 dark:border-[#2c3a34] dark:bg-[#121816] dark:text-[#edf2ef] dark:focus:border-[#45c4a3]"
              />
            </div>
          )}

          <div>
            <label
              htmlFor="auth-email"
              className="block text-xs font-semibold text-[#18221e] dark:text-[#edf2ef]"
            >
              Alamat Email
            </label>
            <input
              id="auth-email"
              type="email"
              required
              disabled={isSubmitting}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="nama@contoh.com"
              className="mt-1.5 w-full rounded-lg border border-[#d6d2c7] bg-white px-3.5 py-2.5 text-sm text-[#18221e] focus:border-[#1d5b4c] focus:outline-none disabled:opacity-60 dark:border-[#2c3a34] dark:bg-[#121816] dark:text-[#edf2ef] dark:focus:border-[#45c4a3]"
            />
          </div>

          <div>
            <label
              htmlFor="auth-password"
              className="block text-xs font-semibold text-[#18221e] dark:text-[#edf2ef]"
            >
              Kata Sandi
            </label>
            <input
              id="auth-password"
              type="password"
              required
              disabled={isSubmitting}
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Minimal 6 karakter"
              className="mt-1.5 w-full rounded-lg border border-[#d6d2c7] bg-white px-3.5 py-2.5 text-sm text-[#18221e] focus:border-[#1d5b4c] focus:outline-none disabled:opacity-60 dark:border-[#2c3a34] dark:bg-[#121816] dark:text-[#edf2ef] dark:focus:border-[#45c4a3]"
            />
          </div>

          {isSubmitting && loadingLabel && (
            <div
              role="status"
              aria-live="polite"
              className="flex items-center gap-2 rounded-lg border border-[#cde6dd] bg-[#eef7f4] px-3.5 py-2.5 text-xs font-medium text-[#15483b] dark:border-[#235447] dark:bg-[#122b24] dark:text-[#a7e3d1]"
            >
              <Loader2 className="h-4 w-4 shrink-0 animate-spin" aria-hidden="true" />
              <span>{loadingLabel}</span>
            </div>
          )}

          {errorMsg && (
            <div
              role="alert"
              className="rounded-lg border border-[#fecaca] bg-[#fef2f2] px-3.5 py-2.5 text-xs font-medium text-[#991b1b] dark:border-[#7f1d1d] dark:bg-[#451a1a] dark:text-[#fca5a5]"
            >
              {errorMsg}
            </div>
          )}

          {infoMsg && (
            <div
              role="status"
              className="rounded-lg border border-[#a7f3d0] bg-[#ecfdf5] px-3.5 py-2.5 text-xs font-medium text-[#065f46] dark:border-[#065f46] dark:bg-[#064e3b]/50 dark:text-[#6ee7b7]"
            >
              {infoMsg}
            </div>
          )}

          <button
            type="submit"
            disabled={isSubmitting}
            className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#1d5b4c] px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#16473b] disabled:opacity-60 cursor-pointer dark:bg-[#237562] dark:hover:bg-[#1d5b4c]"
          >
            {isSubmitting ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            ) : (
              <Mail className="h-4 w-4" aria-hidden="true" />
            )}
            <span>
              {isSubmitting
                ? tab === 'login'
                  ? 'Memproses Masuk...'
                  : 'Mendaftarkan Akun...'
                : tab === 'login'
                  ? 'Masuk dengan Email'
                  : 'Daftar Sekarang'}
            </span>
          </button>
        </form>
      </section>

      {!canReturnBack && (
        <div className="text-center text-xs text-[#5c6660] dark:text-[#9aa8a2]">
          <span>Ingin langsung mencoba simulasi soal tanpa menyimpan akun? </span>
          <button
            type="button"
            disabled={isSubmitting}
            onClick={onSuccessBackHome}
            className="font-semibold text-[#1d5b4c] hover:underline disabled:opacity-50 cursor-pointer dark:text-[#45c4a3]"
          >
            Lanjut sebagai Tamu
          </button>
        </div>
      )}
    </main>
  );
}
