import { User } from 'firebase/auth';
import { Menu, Moon, Sun, X } from 'lucide-react';

interface HeaderProps {
  activeScreen: 'home' | 'references' | 'quiz' | 'results' | 'auth';
  currentUser: User | null;
  theme: 'paper' | 'dark';
  isBurgerMenuOpen: boolean;
  showBurgerMenuButton: boolean;
  onToggleTheme: () => void;
  onToggleBurgerMenu: () => void;
  onNavigateHome: () => void;
  onNavigateReferences: () => void;
}

export function Header({
  activeScreen,
  currentUser,
  theme,
  isBurgerMenuOpen,
  showBurgerMenuButton,
  onToggleTheme,
  onToggleBurgerMenu,
  onNavigateHome,
  onNavigateReferences,
}: HeaderProps) {
  const showPrimaryNav = activeScreen === 'home' || activeScreen === 'references';

  return (
    <header className="sticky top-0 z-30 border-b border-[#e2dfd7] bg-[#f6f4ef]/95 backdrop-blur-sm dark:border-[#26322d] dark:bg-[#0f1412]/95">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-2.5 px-4 py-3 sm:px-6 md:gap-4 lg:gap-6">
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
        {showPrimaryNav ? (
          <nav
            aria-label="Navigasi utama"
            className="hidden md:flex items-center gap-3.5 lg:gap-6 text-xs lg:text-sm font-medium text-[#4a5550] dark:text-[#a8b5af]"
          >
            <button
              type="button"
              onClick={onNavigateHome}
              className={`hover:text-[#1d5b4c] dark:hover:text-[#45c4a3] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeScreen === 'home'
                  ? 'font-semibold text-[#1d5b4c] dark:text-[#45c4a3]'
                  : ''
              }`}
            >
              Beranda
            </button>
            <a
              href="#tryout-skd"
              onClick={(e) => {
                if (activeScreen !== 'home') {
                  e.preventDefault();
                  onNavigateHome();
                }
              }}
              className="hover:text-[#1d5b4c] dark:hover:text-[#45c4a3] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Try Out SKD
            </a>
            <a
              href="#subtes-mandiri"
              onClick={(e) => {
                if (activeScreen !== 'home') {
                  e.preventDefault();
                  onNavigateHome();
                }
              }}
              className="hover:text-[#1d5b4c] dark:hover:text-[#45c4a3] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Latihan Subtes
            </a>
            <button
              type="button"
              onClick={onNavigateReferences}
              className={`hover:text-[#1d5b4c] dark:hover:text-[#45c4a3] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeScreen === 'references'
                  ? 'font-semibold text-[#1d5b4c] dark:text-[#45c4a3]'
                  : ''
              }`}
            >
              Referensi Drive
            </button>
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

        {/* Zone 3: Light / Dark Toggle in Navbar + Burger Menu Button */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onToggleTheme}
            aria-label={theme === 'paper' ? 'Aktifkan Mode Gelap' : 'Aktifkan Mode Kertas'}
            className="inline-flex h-10 items-center justify-center gap-2 rounded-lg border border-[#d6d2c7] bg-white px-3 sm:px-3.5 text-xs font-semibold text-[#18221e] shadow-xs transition-colors hover:bg-[#efece4] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1d5b4c] whitespace-nowrap shrink-0 cursor-pointer dark:border-[#2e3d37] dark:bg-[#171f1c] dark:text-[#edf2ef] dark:hover:bg-[#202b27]"
          >
            {theme === 'paper' ? (
              <>
                <Moon className="h-4 w-4 text-[#1d5b4c]" aria-hidden="true" />
                <span className="hidden sm:inline">Mode Gelap</span>
              </>
            ) : (
              <>
                <Sun className="h-4 w-4 text-[#45c4a3]" aria-hidden="true" />
                <span className="hidden sm:inline">Mode Kertas</span>
              </>
            )}
          </button>

          {showBurgerMenuButton && (
            <button
              type="button"
              onClick={onToggleBurgerMenu}
              aria-expanded={isBurgerMenuOpen}
              aria-controls="siapcpns-burger-menu"
              aria-label={isBurgerMenuOpen ? 'Tutup menu utama' : 'Buka menu utama'}
              className="inline-flex h-10 items-center justify-center gap-2 rounded-lg border border-[#d6d2c7] bg-white px-3 sm:px-3.5 text-xs font-semibold text-[#18221e] shadow-xs transition-colors hover:bg-[#efece4] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1d5b4c] whitespace-nowrap shrink-0 cursor-pointer dark:border-[#2e3d37] dark:bg-[#171f1c] dark:text-[#edf2ef] dark:hover:bg-[#202b27]"
            >
              {isBurgerMenuOpen ? (
                <X className="h-4 w-4 text-[#1d5b4c] dark:text-[#45c4a3]" aria-hidden="true" />
              ) : (
                <Menu className="h-4 w-4 text-[#1d5b4c] dark:text-[#45c4a3]" aria-hidden="true" />
              )}
              <span>Menu</span>
            </button>
          )}
        </div>
      </div>
    </header>
  );
}
