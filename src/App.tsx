import { useEffect, useRef, useState } from 'react';
import { onAuthStateChanged, User } from 'firebase/auth';
import defaultQuestionsRaw from './data/questions.json';
import { AuthView } from './components/AuthView';
import { BurgerMenu } from './components/BurgerMenu';
import { FriendsSection } from './components/FriendsSection';
import { Header } from './components/Header';
import { HomeView } from './components/HomeView';
import {
  BootScreenLoader,
  TopLoadingBar,
  TransitionOverlay,
} from './components/LoadingIndicator';
import { QuestionBankModal } from './components/QuestionBankModal';
import { QuizView } from './components/QuizView';
import { ReferencesView } from './components/ReferencesView';
import { ResultsView } from './components/ResultsView';
import { auth } from './firebase';
import {
  clearUserScoreHistoryDocs,
  deleteVerifiedDriveReference,
  derivePublicContributorName,
  ensureUserProfileDoc,
  fetchFriendsLearnerStats,
  findAndAddFriend,
  removeFriendConnection,
  saveUserScoreHistoryEntry,
  saveVerifiedDriveReference,
  subscribeUserFriends,
  subscribeUserScoreHistory,
  subscribeVerifiedDriveReferences,
  syncUserLearnerStatsAndLookups,
} from './services/firestoreService';
import {
  DriveReference,
  FriendEntry,
  LearnerStats,
  Question,
  QuizMode,
  QuizResult,
  QuizSettings,
  ScoreHistoryEntry,
  SessionQuestion,
  UserAnswer,
} from './types/cpns';
import { DEFAULT_DRIVE_REFERENCES } from './utils/driveUrls';
import {
  buildFriendLeaderboard,
  buildLearnerStatsSummary,
  deriveFriendCode,
} from './utils/friendLogic';
import {
  computeLiveDrawerTranslatePx,
  evaluateRightSidebarSwipe,
  isMobileOrTabletViewport,
} from './utils/gestureLogic';
import {
  computeGenerationProgress,
  GenerationProgressState,
  getTransitionMeta,
  shouldShowBootLoader,
  TransitionKind,
  TransitionMeta,
} from './utils/loadingLogic';
import {
  buildQuizSessionQuestions,
  evaluateQuizSession,
  resolveInitialScreen,
  SECONDS_PER_QUESTION,
  toScoreHistoryEntry,
  validateQuestionBankPayload,
} from './utils/quizLogic';
import {
  clearCustomQuestionBank,
  loadQuestionBank,
  loadScoreHistory,
  loadSettings,
  loadTheme,
  saveQuestionBank,
  saveScoreHistory,
  saveSettings,
  saveTheme,
} from './utils/storage';

const DEFAULT_QUESTIONS = defaultQuestionsRaw as Question[];

interface ActiveQuizSession {
  mode: QuizMode;
  requestedCount: number | null;
  questions: SessionQuestion[];
  initialSeconds: number;
}

export default function App() {
  const [theme, setTheme] = useState<'paper' | 'dark'>(() => loadTheme());
  const [settings, setSettings] = useState<QuizSettings>(() => loadSettings());
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [communityDrives, setCommunityDrives] = useState<DriveReference[]>([]);
  const [questions, setQuestions] = useState<Question[]>(() =>
    loadQuestionBank(DEFAULT_QUESTIONS)
  );
  const [scoreHistory, setScoreHistory] = useState<ScoreHistoryEntry[]>(() =>
    loadScoreHistory()
  );

  const [activeScreen, setActiveScreen] = useState<'home' | 'references' | 'quiz' | 'results' | 'auth'>(() =>
    resolveInitialScreen(typeof window !== 'undefined' ? window.location.search : '')
  );
  const [openedAuthFromApp, setOpenedAuthFromApp] = useState(false);
  const [isBurgerMenuOpen, setIsBurgerMenuOpen] = useState(false);
  const [isFriendsDrawerOpen, setIsFriendsDrawerOpen] = useState(false);
  const [drawerDragDeltaX, setDrawerDragDeltaX] = useState<number | null>(null);
  const hasAutoEnteredRef = useRef(false);
  const [authContextNotice, setAuthContextNotice] = useState<string | null>(null);
  const [activeSession, setActiveSession] = useState<ActiveQuizSession | null>(null);
  const [lastResult, setLastResult] = useState<QuizResult | null>(null);

  const [isAuthReady, setIsAuthReady] = useState(false);
  const [isDrivesLoading, setIsDrivesLoading] = useState(true);
  const [isAuthBusy, setIsAuthBusy] = useState(false);
  const [transitionState, setTransitionState] = useState<TransitionMeta | null>(null);
  const transitionTimerRef = useRef<number | null>(null);

  const [isBankModalOpen, setIsBankModalOpen] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);
  const [generationPhase, setGenerationPhase] = useState<string | null>(null);
  const [generationProgress, setGenerationProgress] = useState<GenerationProgressState | null>(null);
  const [driveVerificationStage, setDriveVerificationStage] = useState<string | null>(null);
  const [deletingDriveId, setDeletingDriveId] = useState<string | null>(null);
  const [isClearingHistory, setIsClearingHistory] = useState(false);
  const [friends, setFriends] = useState<FriendEntry[]>([]);
  const [friendStatsByUid, setFriendStatsByUid] = useState<Record<string, LearnerStats>>({});
  const [isLoadingFriends, setIsLoadingFriends] = useState(false);
  const [removingFriendUid, setRemovingFriendUid] = useState<string | null>(null);
  const [friendSyncError, setFriendSyncError] = useState<string | null>(null);
  const [generationFeedback, setGenerationFeedback] = useState<{
    type: 'success' | 'error';
    message: string;
    detail?: string;
  } | null>(null);

  useEffect(() => {
    return () => {
      if (transitionTimerRef.current !== null) {
        window.clearTimeout(transitionTimerRef.current);
      }
    };
  }, []);

  // Swipe dari kanan ke kiri pada mobile/tablet untuk membuka Sidebar Pertemanan (dan geser kiri ke kanan untuk menutup)
  useEffect(() => {
    if (typeof window === 'undefined') return;

    let startX = 0;
    let startY = 0;
    let isTracking = false;
    let lockedHorizontal = false;
    let startedInInput = false;

    const handleTouchStart = (e: TouchEvent) => {
      if (e.touches.length !== 1) {
        isTracking = false;
        return;
      }
      if (!isMobileOrTabletViewport(window.innerWidth)) {
        isTracking = false;
        return;
      }
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName ?? '';
      startedInInput = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';
      if (!isFriendsDrawerOpen) {
        if (
          isBurgerMenuOpen ||
          startedInInput ||
          (activeScreen !== 'home' && activeScreen !== 'references')
        ) {
          isTracking = false;
          return;
        }
      }
      startX = e.touches[0].clientX;
      startY = e.touches[0].clientY;
      isTracking = true;
      lockedHorizontal = false;
    };

    const handleTouchMove = (e: TouchEvent) => {
      if (!isTracking || e.touches.length !== 1) return;
      const dx = e.touches[0].clientX - startX;
      const dy = e.touches[0].clientY - startY;

      if (!lockedHorizontal) {
        if (Math.abs(dy) > 16 && Math.abs(dy) >= Math.abs(dx)) {
          isTracking = false;
          setDrawerDragDeltaX(null);
          return;
        }
        if (Math.abs(dx) > 14 && Math.abs(dx) > Math.abs(dy) * 1.25) {
          if (!isFriendsDrawerOpen && dx > 0) {
            isTracking = false;
            return;
          }
          if (isFriendsDrawerOpen && dx < 0) {
            isTracking = false;
            return;
          }
          lockedHorizontal = true;
        }
      }

      if (lockedHorizontal) {
        setDrawerDragDeltaX(dx);
      }
    };

    const finishSwipe = (endX?: number, endY?: number) => {
      if (!isTracking) {
        setDrawerDragDeltaX(null);
        return;
      }
      isTracking = false;
      setDrawerDragDeltaX(null);

      if (typeof endX !== 'number' || typeof endY !== 'number') return;
      const action = evaluateRightSidebarSwipe({
        isOpen: isFriendsDrawerOpen,
        viewportWidth: window.innerWidth,
        deltaX: endX - startX,
        deltaY: endY - startY,
        activeScreen,
        startedInInteractiveControl: startedInInput,
        isBlockedByOverlay: isBurgerMenuOpen,
      });

      if (action === 'open') {
        setIsFriendsDrawerOpen(true);
      } else if (action === 'close') {
        setIsFriendsDrawerOpen(false);
      }
    };

    const handleTouchEnd = (e: TouchEvent) => {
      const changed = e.changedTouches[0];
      finishSwipe(changed?.clientX, changed?.clientY);
    };

    const handleTouchCancel = () => {
      finishSwipe();
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (isBurgerMenuOpen) {
          setIsBurgerMenuOpen(false);
        } else if (isFriendsDrawerOpen) {
          setIsFriendsDrawerOpen(false);
        }
      }
    };

    window.addEventListener('touchstart', handleTouchStart, { passive: true });
    window.addEventListener('touchmove', handleTouchMove, { passive: true });
    window.addEventListener('touchend', handleTouchEnd, { passive: true });
    window.addEventListener('touchcancel', handleTouchCancel, { passive: true });
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      window.removeEventListener('touchstart', handleTouchStart);
      window.removeEventListener('touchmove', handleTouchMove);
      window.removeEventListener('touchend', handleTouchEnd);
      window.removeEventListener('touchcancel', handleTouchCancel);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [activeScreen, isBurgerMenuOpen, isFriendsDrawerOpen]);

  const runWithTransition = (
    kind: TransitionKind,
    detail: string | undefined,
    action: () => void,
    delayMs = 260
  ) => {
    if (transitionTimerRef.current !== null) {
      window.clearTimeout(transitionTimerRef.current);
    }
    const reducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    if (reducedMotion || delayMs <= 0) {
      action();
      return;
    }

    setTransitionState(getTransitionMeta(kind, detail));
    transitionTimerRef.current = window.setTimeout(() => {
      action();
      setTransitionState(null);
      transitionTimerRef.current = null;
    }, delayMs);
  };

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    saveTheme(theme);
  }, [theme]);

  // Subscribe to public verified CPNS Drive references from Firestore
  useEffect(() => {
    const fallbackTimer = window.setTimeout(() => setIsDrivesLoading(false), 3000);
    const unsubscribe = subscribeVerifiedDriveReferences(
      (refs) => {
        window.clearTimeout(fallbackTimer);
        setCommunityDrives(refs);
        setIsDrivesLoading(false);
      },
      () => {
        window.clearTimeout(fallbackTimer);
        setIsDrivesLoading(false);
      }
    );
    return () => {
      window.clearTimeout(fallbackTimer);
      unsubscribe();
    };
  }, []);

  // Subscribe to Firebase Auth state, user's score history, and friend list
  useEffect(() => {
    let unsubHistory: (() => void) | null = null;
    let unsubFriends: (() => void) | null = null;
    const bootFallbackTimer = window.setTimeout(() => setIsAuthReady(true), 2500);

    const unsubAuth = onAuthStateChanged(auth, (user) => {
      window.clearTimeout(bootFallbackTimer);
      setIsAuthReady(true);
      setCurrentUser(user);
      if (unsubHistory) {
        unsubHistory();
        unsubHistory = null;
      }
      if (unsubFriends) {
        unsubFriends();
        unsubFriends = null;
      }

      if (user && user.emailVerified) {
        setFriendSyncError(null);
        setIsLoadingFriends(true);
        ensureUserProfileDoc(user).catch(() => {});
        unsubHistory = subscribeUserScoreHistory(user.uid, (entries) => {
          setScoreHistory(entries);
        });
        unsubFriends = subscribeUserFriends(
          user.uid,
          (friendItems) => {
            setFriends(friendItems);
            setIsLoadingFriends(false);
          },
          () => {
            setIsLoadingFriends(false);
            setFriendSyncError(
              'Daftar teman belum dapat disinkronkan. Pastikan Firestore Security Rules terbaru sudah dipublikasikan di Firebase Console.'
            );
          }
        );
        if (!hasAutoEnteredRef.current) {
          hasAutoEnteredRef.current = true;
          setActiveScreen((prev) => (prev === 'auth' ? 'home' : prev));
        }
      } else {
        setFriends([]);
        setFriendStatsByUid({});
        setIsLoadingFriends(false);
        setFriendSyncError(null);
        setScoreHistory(loadScoreHistory());
      }
    });

    return () => {
      window.clearTimeout(bootFallbackTimer);
      unsubAuth();
      if (unsubHistory) unsubHistory();
      if (unsubFriends) unsubFriends();
    };
  }, []);

  // Sync user's study summary & friend lookup keys to Firestore when verified user or history changes
  useEffect(() => {
    if (!currentUser || !currentUser.emailVerified) return;
    let cancelled = false;
    syncUserLearnerStatsAndLookups(currentUser, scoreHistory)
      .then(() => {
        if (!cancelled) setFriendSyncError(null);
      })
      .catch(() => {
        if (!cancelled) {
          setFriendSyncError(
            'Sinkronisasi profil belajar ke Firestore gagal. Pastikan Firestore Rules terbaru untuk learnerStats & friendLookups sudah dipublikasikan di Firebase Console.'
          );
        }
      });
    return () => {
      cancelled = true;
    };
  }, [currentUser, scoreHistory]);

  // Fetch latest study stats for added friends
  useEffect(() => {
    if (!currentUser || !currentUser.emailVerified || friends.length === 0) {
      setFriendStatsByUid({});
      return;
    }
    let cancelled = false;
    fetchFriendsLearnerStats(friends.map((f) => f.friendUid))
      .then((map) => {
        if (!cancelled) setFriendStatsByUid(map);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [currentUser, friends]);

  const handleToggleTheme = () => {
    setTheme((prev) => (prev === 'paper' ? 'dark' : 'paper'));
  };

  const handleUpdateSettings = (next: QuizSettings) => {
    setSettings(next);
    saveSettings(next);
  };

  const postRegenerateJson = async (body: Record<string, unknown>) => {
    const response = await fetch('/api/regenerate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });

    const payload = await response.json().catch(() => ({}));
    if (!response.ok) {
      const serverErr =
        typeof payload?.error === 'string'
          ? payload.error
          : `Gagal menghubungi server (${response.status}).`;
      const err = new Error(serverErr) as Error & { status?: number };
      err.status = response.status;
      throw err;
    }
    return payload;
  };

  const runRegenerateWithLinks = async (
    refsToUse: DriveReference[],
    triggerSourceLabel?: string
  ) => {
    const totalStages = 6;
    const initialLabel = triggerSourceLabel
      ? `Mempelajari materi baru "${triggerSourceLabel}"...`
      : 'Memindai referensi Google Drive...';
    setIsGenerating(true);
    setGenerationPhase(initialLabel);
    setGenerationProgress(
      computeGenerationProgress(
        1,
        totalStages,
        initialLabel,
        `Menyiapkan ringkasan dari ${refsToUse.length} sumber Google Drive`
      )
    );
    setGenerationFeedback(null);

    try {
      const driveLinks = refsToUse.map((r) => ({
        label: r.label,
        url: r.url,
      }));

      // Step 1: Scrape & digest Drive references once (~1-3s)
      const digestPayload = await postRegenerateJson({
        action: 'digest',
        driveLinks,
      });
      const contextSummary =
        typeof digestPayload?.contextSummary === 'string' ? digestPayload.contextSummary : '';
      const sourcesList = Array.isArray(digestPayload?.sources) ? digestPayload.sources : [];

      // Step 2: Generate 45 questions in 7 fast batches:
      // TIU (8+7), TWK (8+7), TKP (5+5+5 because TKP includes 5 option reasons per question).
      // Keeps every Netlify call safely <10s while minimizing quota usage.
      const batchPlan: Array<Array<{ category: 'TIU' | 'TWK' | 'TKP'; count: number; batchIndex: number }>> = [
        [
          { category: 'TIU', count: 8, batchIndex: 1 },
          { category: 'TIU', count: 7, batchIndex: 2 },
        ],
        [
          { category: 'TWK', count: 8, batchIndex: 1 },
          { category: 'TWK', count: 7, batchIndex: 2 },
        ],
        [
          { category: 'TKP', count: 5, batchIndex: 1 },
          { category: 'TKP', count: 5, batchIndex: 2 },
        ],
        [
          { category: 'TKP', count: 5, batchIndex: 3 },
        ],
      ];
      const collectedQuestions: Question[] = [];

      const fetchSingleBatch = async (cat: 'TIU' | 'TWK' | 'TKP', count: number, batchIndex: number) => {
        const reqBody = {
          driveLinks,
          category: cat,
          count,
          batchIndex,
          contextSummary,
        };
        try {
          return await postRegenerateJson(reqBody);
        } catch (err: any) {
          const st = Number(err?.status ?? 0);
          if (st === 502 || st === 503 || st === 504) {
            return await postRegenerateJson(reqBody);
          }
          throw err;
        }
      };

      for (let round = 0; round < batchPlan.length; round++) {
        const pair = batchPlan[round];
        const catLabel = pair[0].category;
        const roundStep = round + 2;
        const phaseMsg = triggerSourceLabel
          ? `Mempelajari materi & menyusun ${catLabel} (${round + 1}/${batchPlan.length})...`
          : `Menyusun soal ${catLabel} (${round + 1}/${batchPlan.length})...`;
        setGenerationPhase(phaseMsg);
        setGenerationProgress(
          computeGenerationProgress(
            roundStep,
            totalStages,
            phaseMsg,
            `${collectedQuestions.length} / 45 soal telah terkumpul`
          )
        );
        const pairResults = await Promise.all(
          pair.map((job) => fetchSingleBatch(job.category, job.count, job.batchIndex))
        );
        for (const res of pairResults) {
          if (Array.isArray(res?.questions)) {
            collectedQuestions.push(...res.questions);
          }
        }
      }

      setGenerationPhase('Memvalidasi 45 soal baru...');
      setGenerationProgress(
        computeGenerationProgress(
          totalStages,
          totalStages,
          'Memvalidasi & menyimpan 45 butir soal baru...',
          'Memastikan kelengkapan 15 TIU, 15 TWK, dan 15 TKP'
        )
      );

      const check = validateQuestionBankPayload(collectedQuestions);
      if (!check.valid || !check.questions || check.questions.length < 45) {
        throw new Error(check.error || 'Jumlah soal yang dihasilkan kurang dari 45 butir.');
      }

      const finalBank = check.questions.slice(0, 45);
      setQuestions(finalBank);
      saveQuestionBank(finalBank);

      const fetchedSources = sourcesList.filter((s: { status?: string }) => s.status === 'fetched').length;

      setGenerationFeedback({
        type: 'success',
        message: triggerSourceLabel
          ? `Materi "${triggerSourceLabel}" telah dipelajari! 45 soal baru (15 TIU, 15 TWK, 15 TKP) berhasil diperbarui otomatis.`
          : `Berhasil menyusun ${finalBank.length} soal baru (15 TIU, 15 TWK, 15 TKP) dari referensi Google Drive.`,
        detail: `${fetchedSources || driveLinks.length} dari ${driveLinks.length} sumber Drive dipindai menggunakan OpenRouter API.`,
      });
    } catch (err) {
      const rawMsg =
        err instanceof Error
          ? err.message
          : 'Tidak dapat terhubung ke layanan generasi soal.';
      const cleanDetail =
        rawMsg.includes('429') || rawMsg.toLowerCase().includes('rate limit')
          ? 'Batas permintaan sementara OpenRouter API (429) tercapai. Tunggu beberapa saat lalu coba klik Generate Soal lagi, atau atur OPENROUTER_MODEL di environment server.'
          : rawMsg.includes('402') || rawMsg.toLowerCase().includes('insufficient credits')
            ? `Saldo kredit OpenRouter tidak mencukupi dan model gratis sedang sibuk. Atur OPENROUTER_MODEL=${['openrouter', 'free'].join('/')} atau isi kredit di openrouter.ai.`
            : rawMsg;
      setGenerationFeedback({
        type: 'error',
        message: 'Gagal men-generate soal baru. Bank soal cadangan Anda tetap aman dan siap digunakan.',
        detail: cleanDetail,
      });
    } finally {
      setIsGenerating(false);
      setGenerationPhase(null);
      setGenerationProgress(null);
    }
  };

  const handleVerifyAndAddDrive = async (
    labelInput: string,
    url: string
  ): Promise<{ accepted: boolean; message: string }> => {
    if (!currentUser || !currentUser.emailVerified) {
      return {
        accepted: false,
        message: 'Silakan masuk dengan akun terverifikasi sebelum menambahkan referensi materi.',
      };
    }

    setDriveVerificationStage('Memindai tautan & menganalisis relevansi materi CPNS...');
    try {
      const response = await fetch('/api/verify-drive', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ label: labelInput || undefined, url }),
      });

      const data = await response.json().catch(() => ({}));

      if (!response.ok || !data?.accepted) {
        return {
          accepted: false,
          message:
            typeof data?.reason === 'string' && data.reason
              ? data.reason
              : 'Tautan ditolak: isi tautan tidak terdeteksi sebagai materi CPNS.',
        };
      }

      const finalLabel = labelInput || data.suggestedLabel || 'Referensi Materi CPNS';
      const topics: string[] = Array.isArray(data.detectedTopics) ? data.detectedTopics : ['Materi SKD CPNS'];
      const verificationNote: string = data.reason || 'Terverifikasi berisi materi belajar CPNS.';

      setDriveVerificationStage('Menyimpan referensi terverifikasi ke database...');
      const refId = await saveVerifiedDriveReference({
        user: currentUser,
        label: finalLabel,
        url: data.normalizedUrl || url,
        detectedTopics: topics,
        verificationNote,
      });

      const contributorName = derivePublicContributorName(currentUser);
      const optimisticNewRef: DriveReference = {
        id: refId,
        label: finalLabel,
        url: data.normalizedUrl || url,
        isDefault: false,
        contributorUid: currentUser.uid,
        contributorName,
        addedAt: new Date().toISOString(),
        detectedTopics: topics,
        verificationNote,
      };

      setDriveVerificationStage('Referensi tersimpan! Mempelajari materi & memperbarui 45 soal...');
      const combinedLinks = [
        ...DEFAULT_DRIVE_REFERENCES,
        optimisticNewRef,
        ...communityDrives.filter((d) => d.id !== refId),
      ];
      await runRegenerateWithLinks(combinedLinks, finalLabel);

      return {
        accepted: true,
        message: `Tautan diterima (${topics.join(', ')}) atas nama ${contributorName}. Sistem otomatis mempelajari materi dan memperbarui 45 soal latihan.`,
      };
    } finally {
      setDriveVerificationStage(null);
    }
  };

  const handleRemoveCommunityDrive = async (id: string) => {
    setDeletingDriveId(id);
    try {
      await deleteVerifiedDriveReference(id);
    } finally {
      setDeletingDriveId(null);
    }
  };

  const handleStartQuiz = (mode: QuizMode, count: number | null, isRetry = false) => {
    const sessionQuestions = buildQuizSessionQuestions(
      questions,
      mode,
      count,
      settings.shuffleEnabled
    );
    if (sessionQuestions.length === 0) return;

    const detail =
      mode === 'SKD'
        ? `Try Out SKD Gabungan · ${sessionQuestions.length} Soal`
        : `Latihan Subtes ${mode} · ${sessionQuestions.length} Soal`;

    runWithTransition(isRetry ? 'retry-quiz' : 'start-quiz', detail, () => {
      setActiveSession({
        mode,
        requestedCount: count,
        questions: sessionQuestions,
        initialSeconds: sessionQuestions.length * SECONDS_PER_QUESTION,
      });
      setActiveScreen('quiz');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });
  };

  const handleFinishSession = (answers: UserAnswer[], elapsedSeconds: number) => {
    if (!activeSession) return;
    const result = evaluateQuizSession(
      activeSession.mode,
      activeSession.questions,
      answers,
      elapsedSeconds
    );

    const entry = toScoreHistoryEntry(result);
    if (currentUser && currentUser.emailVerified) {
      saveUserScoreHistoryEntry(currentUser.uid, entry).catch(() => {});
    } else {
      const updatedHistory = [...scoreHistory, entry].slice(-20);
      setScoreHistory(updatedHistory);
      saveScoreHistory(updatedHistory);
    }

    runWithTransition(
      'finish-quiz',
      'Merekap skor ambang batas BKN & menyusun pembahasan lengkap...',
      () => {
        setLastResult(result);
        setActiveScreen('results');
        window.scrollTo({ top: 0, behavior: 'smooth' });
      },
      280
    );
  };

  const handleRetryLastSession = () => {
    if (!activeSession) {
      runWithTransition('enter-home', undefined, () => setActiveScreen('home'));
      return;
    }
    handleStartQuiz(activeSession.mode, activeSession.requestedCount, true);
  };

  const handleSaveBankQuestions = (nextQuestions: Question[]) => {
    setQuestions(nextQuestions);
    saveQuestionBank(nextQuestions);
  };

  const handleResetBankDefault = () => {
    clearCustomQuestionBank();
    setQuestions(DEFAULT_QUESTIONS);
  };

  const handleClearHistory = async () => {
    setIsClearingHistory(true);
    try {
      if (currentUser && currentUser.emailVerified) {
        await clearUserScoreHistoryDocs(currentUser.uid).catch(() => {});
      } else {
        setScoreHistory([]);
        saveScoreHistory([]);
      }
    } finally {
      setIsClearingHistory(false);
    }
  };

  const handleRegenerateQuestions = async () => {
    await runRegenerateWithLinks([...DEFAULT_DRIVE_REFERENCES, ...communityDrives]);
  };

  const handleAddFriend = async (
    identifier: string
  ): Promise<{ added: boolean; message: string }> => {
    if (!currentUser || !currentUser.emailVerified) {
      return {
        added: false,
        message: 'Masuk dengan akun terverifikasi terlebih dahulu untuk menambahkan teman.',
      };
    }
    try {
      const outcome = await findAndAddFriend({
        currentUser,
        identifierInput: identifier,
        existingFriendUids: friends.map((f) => f.friendUid),
      });
      if (outcome.added && outcome.friend) {
        const freshMap = await fetchFriendsLearnerStats([outcome.friend.friendUid]).catch(
          () => ({})
        );
        setFriendStatsByUid((prev) => ({ ...prev, ...freshMap }));
      }
      return { added: outcome.added, message: outcome.message };
    } catch {
      return {
        added: false,
        message:
          'Gagal mengakses data teman di Firestore. Pastikan Firestore Rules terbaru sudah dipublikasikan di Firebase Console.',
      };
    }
  };

  const handleRemoveFriend = async (friendUid: string) => {
    if (!currentUser || !currentUser.emailVerified) return;
    setRemovingFriendUid(friendUid);
    try {
      await removeFriendConnection(currentUser.uid, friendUid);
    } catch {
      setFriendSyncError('Gagal menghapus teman dari daftar.');
    } finally {
      setRemovingFriendUid(null);
    }
  };

  const handleRefreshFriendsStats = async () => {
    if (!currentUser || !currentUser.emailVerified || friends.length === 0) return;
    try {
      const freshMap = await fetchFriendsLearnerStats(friends.map((f) => f.friendUid));
      setFriendStatsByUid(freshMap);
      setFriendSyncError(null);
    } catch {
      setFriendSyncError('Gagal menyegarkan statistik belajar teman.');
    }
  };

  const ownFriendCode =
    currentUser && currentUser.emailVerified ? deriveFriendCode(currentUser.uid) : null;

  const selfLearnerStats =
    currentUser && currentUser.emailVerified
      ? buildLearnerStatsSummary({
          uid: currentUser.uid,
          displayName: derivePublicContributorName(currentUser),
          history: scoreHistory,
        })
      : scoreHistory.length > 0
        ? buildLearnerStatsSummary({
            uid: 'guest-local',
            displayName: 'Anda (Mode Tamu)',
            history: scoreHistory,
          })
        : null;

  const leaderboardRows = buildFriendLeaderboard({
    selfStats: selfLearnerStats,
    friends,
    friendStatsByUid,
  });

  const showBootLoader = shouldShowBootLoader(
    isAuthReady,
    typeof window !== 'undefined' ? window.location.search : ''
  );

  const isAnyLoading = Boolean(
    showBootLoader ||
      transitionState ||
      isGenerating ||
      driveVerificationStage ||
      deletingDriveId ||
      isClearingHistory ||
      isAuthBusy
  );

  return (
    <div className="min-h-screen bg-[#f6f4ef] text-[#18221e] transition-colors dark:bg-[#0f1412] dark:text-[#edf2ef]">
      <TopLoadingBar active={isAnyLoading} percent={generationProgress?.percent ?? null} />

      <Header
        activeScreen={activeScreen}
        currentUser={currentUser}
        theme={theme}
        isBurgerMenuOpen={isBurgerMenuOpen}
        showBurgerMenuButton={activeScreen !== 'quiz' && !(activeScreen === 'auth' && !currentUser)}
        onToggleTheme={handleToggleTheme}
        onToggleBurgerMenu={() => {
          setIsFriendsDrawerOpen(false);
          setIsBurgerMenuOpen((prev) => !prev);
        }}
        onNavigateHome={() => {
          setIsBurgerMenuOpen(false);
          setIsFriendsDrawerOpen(false);
          runWithTransition('enter-home', undefined, () => {
            setAuthContextNotice(null);
            setOpenedAuthFromApp(false);
            setActiveScreen('home');
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }, 200);
        }}
        onNavigateReferences={() => {
          setIsBurgerMenuOpen(false);
          setIsFriendsDrawerOpen(false);
          runWithTransition('open-references', undefined, () => {
            setAuthContextNotice(null);
            setActiveScreen('references');
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }, 200);
        }}
      />

      {showBootLoader ? (
        <BootScreenLoader />
      ) : (
        <div key={activeScreen} className="siapcpns-screen-enter">
          {activeScreen === 'auth' && (
            <AuthView
              currentUser={currentUser}
              contextNotice={authContextNotice}
              canReturnBack={openedAuthFromApp}
              onAuthBusyChange={setIsAuthBusy}
              onSuccessBackHome={() => {
                runWithTransition('enter-home', undefined, () => {
                  setAuthContextNotice(null);
                  setOpenedAuthFromApp(false);
                  setActiveScreen('home');
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                });
              }}
            />
          )}

          {activeScreen === 'home' && (
            <HomeView
              currentUser={currentUser}
              onRequireAuthForFriends={() => {
                setIsBurgerMenuOpen(false);
                setIsFriendsDrawerOpen(false);
                runWithTransition(
                  'open-auth',
                  'Masuk terlebih dahulu untuk mengelola daftar teman dan peringkat belajar.',
                  () => {
                    setAuthContextNotice(
                      'Masuk atau daftar akun SiapCPNS untuk mendapatkan Kode Teman, menambahkan teman, dan memantau Friend Ranking.'
                    );
                    setOpenedAuthFromApp(true);
                    setActiveScreen('auth');
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  },
                  200
                );
              }}
              questions={questions}
              settings={settings}
              onStartQuiz={(mode, count) => {
                setIsBurgerMenuOpen(false);
                handleStartQuiz(mode, count);
              }}
              isGenerating={isGenerating}
              generationProgress={generationProgress}
              generationFeedback={generationFeedback}
              scoreHistory={scoreHistory}
              isClearingHistory={isClearingHistory}
              onClearHistory={handleClearHistory}
              ownFriendCode={ownFriendCode}
              leaderboardRows={leaderboardRows}
              friendsCount={friends.length}
              isLoadingFriends={isLoadingFriends}
              removingFriendUid={removingFriendUid}
              friendSyncError={friendSyncError}
              onAddFriend={handleAddFriend}
              onRemoveFriend={handleRemoveFriend}
              onRefreshFriendsStats={handleRefreshFriendsStats}
            />
          )}

          {activeScreen === 'references' && (
            <ReferencesView
              currentUser={currentUser}
              onRequireAuthForDrive={() => {
                runWithTransition(
                  'open-auth',
                  'Masuk terlebih dahulu untuk menyumbangkan referensi materi Drive.',
                  () => {
                    setAuthContextNotice(
                      'Masuk atau daftar akun agar tautan referensi Google Drive Anda dapat diverifikasi, dicantumkan nama pemberi referensi serta tanggalnya, dan dipelajari sistem.'
                    );
                    setOpenedAuthFromApp(true);
                    setActiveScreen('auth');
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  },
                  200
                );
              }}
              defaultDrives={DEFAULT_DRIVE_REFERENCES}
              communityDrives={communityDrives}
              isDrivesLoading={isDrivesLoading}
              driveVerificationStage={driveVerificationStage}
              deletingDriveId={deletingDriveId}
              isGenerating={isGenerating}
              generationPhase={generationPhase}
              generationProgress={generationProgress}
              generationFeedback={generationFeedback}
              onVerifyAndAddDrive={handleVerifyAndAddDrive}
              onRemoveCommunityDrive={handleRemoveCommunityDrive}
              onRegenerateQuestions={handleRegenerateQuestions}
              onBackHome={() =>
                runWithTransition('enter-home', undefined, () => {
                  setActiveScreen('home');
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }, 200)
              }
            />
          )}

          {activeScreen === 'quiz' && activeSession && (
            <QuizView
              key={`${activeSession.mode}-${activeSession.questions[0]?.id}-${activeSession.questions.length}`}
              mode={activeSession.mode}
              questions={activeSession.questions}
              timerEnabled={settings.timerEnabled}
              initialSeconds={activeSession.initialSeconds}
              onFinishSession={handleFinishSession}
            />
          )}

          {activeScreen === 'results' && lastResult && (
            <ResultsView
              result={lastResult}
              onRetry={handleRetryLastSession}
              onBackHome={() =>
                runWithTransition('enter-home', undefined, () => {
                  setActiveScreen('home');
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }, 200)
              }
            />
          )}
        </div>
      )}

      {transitionState && (
        <TransitionOverlay title={transitionState.title} subtitle={transitionState.subtitle} />
      )}

      <div
        className={`fixed inset-0 z-40 flex justify-end overflow-hidden bg-black/45 backdrop-blur-xs transition-[opacity,visibility] duration-300 ${
          isFriendsDrawerOpen || drawerDragDeltaX !== null
            ? 'visible opacity-100 pointer-events-auto'
            : 'invisible opacity-0 pointer-events-none'
        }`}
        role="dialog"
        aria-modal="true"
        aria-hidden={!isFriendsDrawerOpen}
        aria-label="Sidebar Pertemanan dan Peringkat Belajar"
        onClick={(e) => {
          if (e.target === e.currentTarget) {
            setIsFriendsDrawerOpen(false);
          }
        }}
      >
        <aside
          style={
            drawerDragDeltaX !== null && typeof window !== 'undefined'
              ? {
                  transform: `translateX(${computeLiveDrawerTranslatePx({
                    isOpen: isFriendsDrawerOpen,
                    drawerWidth: Math.min(390, window.innerWidth),
                    dragDeltaX: drawerDragDeltaX,
                  })}px)`,
                }
              : undefined
          }
          className={`h-full w-full max-w-[390px] overflow-y-auto border-l border-[#d6d2c7] bg-[#fbfaf7] shadow-2xl dark:border-[#26322d] dark:bg-[#171f1c] ${
            drawerDragDeltaX === null ? 'transition-transform duration-300 ease-out' : ''
          } ${
            isFriendsDrawerOpen ? 'translate-x-0' : 'translate-x-full'
          }`}
        >
          <FriendsSection
            variant="drawer"
            currentUser={currentUser}
            ownFriendCode={ownFriendCode}
            leaderboardRows={leaderboardRows}
            friendsCount={friends.length}
            isLoadingFriends={isLoadingFriends}
            removingFriendUid={removingFriendUid}
            syncError={friendSyncError}
            onAddFriend={handleAddFriend}
            onRemoveFriend={handleRemoveFriend}
            onRefreshFriendsStats={handleRefreshFriendsStats}
            onCloseDrawer={() => setIsFriendsDrawerOpen(false)}
            onRequireAuth={() => {
              setIsFriendsDrawerOpen(false);
              runWithTransition(
                'open-auth',
                'Masuk terlebih dahulu untuk mengelola daftar teman dan peringkat belajar.',
                () => {
                  setAuthContextNotice(
                    'Masuk atau daftar akun SiapCPNS untuk mendapatkan Kode Teman, menambahkan teman, dan memantau Friend Ranking.'
                  );
                  setOpenedAuthFromApp(true);
                  setActiveScreen('auth');
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                },
                200
              );
            }}
          />
        </aside>
      </div>

      <BurgerMenu
        isOpen={isBurgerMenuOpen}
        currentUser={currentUser}
        settings={settings}
        totalDriveSources={DEFAULT_DRIVE_REFERENCES.length + communityDrives.length}
        isGenerating={isGenerating}
        generationPhase={generationPhase}
        generationProgress={generationProgress}
        generationFeedback={generationFeedback}
        onClose={() => setIsBurgerMenuOpen(false)}
        onUpdateSettings={handleUpdateSettings}
        onOpenAuth={() => {
          setIsFriendsDrawerOpen(false);
          runWithTransition('open-auth', undefined, () => {
            setAuthContextNotice(null);
            setOpenedAuthFromApp(true);
            setActiveScreen('auth');
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }, 200);
        }}
        onOpenReferencesPage={() => {
          setIsFriendsDrawerOpen(false);
          runWithTransition('open-references', undefined, () => {
            setAuthContextNotice(null);
            setActiveScreen('references');
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }, 200);
        }}
        onOpenBankModal={() => setIsBankModalOpen(true)}
        onRegenerateQuestions={handleRegenerateQuestions}
      />

      <QuestionBankModal
        isOpen={isBankModalOpen}
        questions={questions}
        onClose={() => setIsBankModalOpen(false)}
        onSaveQuestions={handleSaveBankQuestions}
        onResetDefault={handleResetBankDefault}
      />
    </div>
  );
}
