import { User } from 'firebase/auth';
import { LogIn, Moon, Sun, UserCheck } from 'lucide-react';

interface HeaderProps {
  activeScreen: 'home' | 'quiz' | 'results' | 'auth';
  currentUser: User | null;
  theme: 'paper' | 'dark';
  onToggleTheme: () => void;
  onNavigateHome: () => void;
  onOpenAuth: () => void;
}

export function Header({
  activeScreen,
  currentUser,
  theme,
  onToggleTheme,
  onNavigateHome,
  onOpenAuth,
}: HeaderProps) {
  const shortName = currentUser
    ? (currentUser.displayName || currentUser.email || 'Akun').split(' ')[0].slice(0, 14)
    : '';

  return (
    <header className="sticky top-0 z-30 border-b border-[#e2dfd7] bg-[#f6f4ef]/95 backdrop-blur-sm dark:border-[#26322d] dark:bg-[#0f1412]/95">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 sm:gap-8 px-4 py-3.5 sm:px-6">
        {/* Zone 1: Single-line Wordmark */}
        <a
          href="#top"
          onClick={(e) => {
            if (activeScreen === 'auth' && !currentUser) {
              e.preventDefault();
              return;
            }
            if (activeScreen !== 'home') {
              e.preventDefault();
              onNavigateHome();
            }
          }}
          className="font-display text-xl font-bold tracking-tight text-[#1d5b4c] whitespace-nowrap shrink-0 dark:text-[#45c4a3]"
        >
          SiapCPNS
        </a>

        {/* Zone 2: Concise Single-Line Navigation Links */}
        {activeScreen === 'home' ? (
          <nav
            aria-label="Navigasi utama"
            className="hidden md:flex items-center gap-6 text-sm font-medium text-[#4a5550] dark:text-[#a8b5af]"
          >
            <a
              href="#tryout-skd"
              className="hover:text-[#1d5b4c] dark:hover:text-[#45c4a3] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Try Out SKD
            </a>
            <a
              href="#subtes-mandiri"
              className="hover:text-[#1d5b4c] dark:hover:text-[#45c4a3] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Latihan Subtes
            </a>
            <a
              href="#referensi-drive"
              className="hover:text-[#1d5b4c] dark:hover:text-[#45c4a3] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Referensi Drive
            </a>
            <a
              href="#perkembangan-skor"
              className="hover:text-[#1d5b4c] dark:hover:text-[#45c4a3] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Grafik Skor
            </a>
            <a
              href="#teman-ranking"
              className="hover:text-[#1d5b4c] dark:hover:text-[#45c4a3] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Teman
            </a>
          </nav>
        ) : activeScreen === 'auth' && !currentUser ? (
          <p className="hidden sm:block text-xs font-medium text-[#5c6660] dark:text-[#9aa8a2] whitespace-nowrap">
            Sistem Simulasi SKD CAT BKN
          </p>
        ) : (
          <nav aria-label="Navigasi sesi" className="flex items-center gap-4 text-xs sm:text-sm font-medium">
            <button
              type="button"
              onClick={onNavigateHome}
              className="text-[#4a5550] hover:text-[#1d5b4c] dark:text-[#a8b5af] dark:hover:text-[#45c4a3] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span className="sm:hidden">Beranda</span>
              <span className="hidden sm:inline">Kembali ke Beranda</span>
            </button>
          </nav>
        )}

        {/* Zone 3: Single Primary Header Action */}
        <div className="flex items-center shrink-0">
          {activeScreen === 'auth' ? (
            <button
              type="button"
              onClick={onToggleTheme}
              aria-label={theme === 'paper' ? 'Aktifkan Mode Gelap' : 'Aktifkan Mode Kertas'}
              className="inline-flex items-center gap-2 rounded-lg border border-[#d6d2c7] bg-white px-3.5 py-2 text-xs font-semibold text-[#18221e] shadow-xs transition-colors hover:bg-[#efece4] whitespace-nowrap shrink-0 cursor-pointer dark:border-[#2e3d37] dark:bg-[#171f1c] dark:text-[#edf2ef] dark:hover:bg-[#202b27]"
            >
              {theme === 'paper' ? (
                <>
                  <Moon className="h-3.5 w-3.5 text-[#1d5b4c]" aria-hidden="true" />
                  <span>Mode Gelap</span>
                </>
              ) : (
                <>
                  <Sun className="h-3.5 w-3.5 text-[#45c4a3]" aria-hidden="true" />
                  <span>Mode Kertas</span>
                </>
              )}
            </button>
          ) : (
            <button
              type="button"
              onClick={onOpenAuth}
              className="inline-flex items-center gap-2 rounded-lg border border-[#d6d2c7] bg-white px-3.5 py-2 text-xs font-semibold text-[#18221e] shadow-xs transition-colors hover:bg-[#efece4] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1d5b4c] whitespace-nowrap shrink-0 cursor-pointer dark:border-[#2e3d37] dark:bg-[#171f1c] dark:text-[#edf2ef] dark:hover:bg-[#202b27]"
            >
              {currentUser ? (
                <>
                  <UserCheck className="h-3.5 w-3.5 text-[#1d5b4c] dark:text-[#45c4a3]" aria-hidden="true" />
                  <span>Akun · {shortName}</span>
                </>
              ) : (
                <>
                  <LogIn className="h-3.5 w-3.5 text-[#1d5b4c] dark:text-[#45c4a3]" aria-hidden="true" />
                  <span>Masuk / Daftar</span>
                </>
              )}
            </button>
          )}
        </div>
      </div>
    </header>
  );
}
