import { useEffect, useRef, useState } from 'react';
import { onAuthStateChanged, User } from 'firebase/auth';
import defaultQuestionsRaw from './data/questions.json';
import { AuthView } from './components/AuthView';
import { Header } from './components/Header';
import { HomeView } from './components/HomeView';
import { QuestionBankModal } from './components/QuestionBankModal';
import { QuizView } from './components/QuizView';
import { ResultsView } from './components/ResultsView';
import { auth } from './firebase';
import {
  clearUserScoreHistoryDocs,
  deleteVerifiedDriveReference,
  derivePublicContributorName,
  ensureUserProfileDoc,
  saveUserScoreHistoryEntry,
  saveVerifiedDriveReference,
  subscribeUserScoreHistory,
  subscribeVerifiedDriveReferences,
} from './services/firestoreService';
import {
  DriveReference,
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

  const [activeScreen, setActiveScreen] = useState<'home' | 'quiz' | 'results' | 'auth'>(() =>
    resolveInitialScreen(typeof window !== 'undefined' ? window.location.search : '')
  );
  const [openedAuthFromApp, setOpenedAuthFromApp] = useState(false);
  const hasAutoEnteredRef = useRef(false);
  const [authContextNotice, setAuthContextNotice] = useState<string | null>(null);
  const [activeSession, setActiveSession] = useState<ActiveQuizSession | null>(null);
  const [lastResult, setLastResult] = useState<QuizResult | null>(null);

  const [isBankModalOpen, setIsBankModalOpen] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);
  const [generationPhase, setGenerationPhase] = useState<string | null>(null);
  const [generationFeedback, setGenerationFeedback] = useState<{
    type: 'success' | 'error';
    message: string;
    detail?: string;
  } | null>(null);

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
    const unsubscribe = subscribeVerifiedDriveReferences(
      (refs) => setCommunityDrives(refs),
      () => {
        // Error already structured & logged by handleFirestoreError
      }
    );
    return () => unsubscribe();
  }, []);

  // Subscribe to Firebase Auth state and user's Firestore score history
  useEffect(() => {
    let unsubHistory: (() => void) | null = null;

    const unsubAuth = onAuthStateChanged(auth, (user) => {
      setCurrentUser(user);
      if (unsubHistory) {
        unsubHistory();
        unsubHistory = null;
      }

      if (user && user.emailVerified) {
        ensureUserProfileDoc(user).catch(() => {});
        unsubHistory = subscribeUserScoreHistory(user.uid, (entries) => {
          setScoreHistory(entries);
        });
        if (!hasAutoEnteredRef.current) {
          hasAutoEnteredRef.current = true;
          setActiveScreen((prev) => (prev === 'auth' ? 'home' : prev));
        }
      } else {
        setScoreHistory(loadScoreHistory());
      }
    });

    return () => {
      unsubAuth();
      if (unsubHistory) unsubHistory();
    };
  }, []);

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
    setIsGenerating(true);
    setGenerationPhase(
      triggerSourceLabel
        ? 'Mempelajari materi baru dari Drive...'
        : 'Memindai referensi Google Drive...'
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
      // Keeps every Netlify call safely <10s while minimizing Free Tier quota usage.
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
          // Retry once only on transient 502/503/504, never burn quota retrying 429
          if (st === 502 || st === 503 || st === 504) {
            return await postRegenerateJson(reqBody);
          }
          throw err;
        }
      };

      for (let round = 0; round < batchPlan.length; round++) {
        const pair = batchPlan[round];
        const catLabel = pair[0].category;
        setGenerationPhase(
          triggerSourceLabel
            ? `Mempelajari materi & menyusun ${catLabel} (${round + 1}/${batchPlan.length})...`
            : `Menyusun soal ${catLabel} (${round + 1}/${batchPlan.length})...`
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
            ? 'Saldo kredit OpenRouter tidak mencukupi dan model gratis sedang sibuk. Atur OPENROUTER_MODEL=openrouter/free atau isi kredit di openrouter.ai.'
            : rawMsg;
      setGenerationFeedback({
        type: 'error',
        message: 'Gagal men-generate soal baru. Bank soal cadangan Anda tetap aman dan siap digunakan.',
        detail: cleanDetail,
      });
    } finally {
      setIsGenerating(false);
      setGenerationPhase(null);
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

    // Automatically learn the newly verified Drive link and regenerate the 45-question bank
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
  };

  const handleRemoveCommunityDrive = async (id: string) => {
    await deleteVerifiedDriveReference(id);
  };

  const handleStartQuiz = (mode: QuizMode, count: number | null) => {
    const sessionQuestions = buildQuizSessionQuestions(
      questions,
      mode,
      count,
      settings.shuffleEnabled
    );
    if (sessionQuestions.length === 0) return;

    setActiveSession({
      mode,
      requestedCount: count,
      questions: sessionQuestions,
      initialSeconds: sessionQuestions.length * SECONDS_PER_QUESTION,
    });
    setActiveScreen('quiz');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleFinishSession = (answers: UserAnswer[], elapsedSeconds: number) => {
    if (!activeSession) return;
    const result = evaluateQuizSession(
      activeSession.mode,
      activeSession.questions,
      answers,
      elapsedSeconds
    );
    setLastResult(result);

    const entry = toScoreHistoryEntry(result);
    if (currentUser && currentUser.emailVerified) {
      saveUserScoreHistoryEntry(currentUser.uid, entry).catch(() => {});
    } else {
      const updatedHistory = [...scoreHistory, entry].slice(-20);
      setScoreHistory(updatedHistory);
      saveScoreHistory(updatedHistory);
    }

    setActiveScreen('results');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleRetryLastSession = () => {
    if (!activeSession) {
      setActiveScreen('home');
      return;
    }
    handleStartQuiz(activeSession.mode, activeSession.requestedCount);
  };

  const handleSaveBankQuestions = (nextQuestions: Question[]) => {
    setQuestions(nextQuestions);
    saveQuestionBank(nextQuestions);
  };

  const handleResetBankDefault = () => {
    clearCustomQuestionBank();
    setQuestions(DEFAULT_QUESTIONS);
  };

  const handleClearHistory = () => {
    if (currentUser && currentUser.emailVerified) {
      clearUserScoreHistoryDocs(currentUser.uid).catch(() => {});
    } else {
      setScoreHistory([]);
      saveScoreHistory([]);
    }
  };

  const handleRegenerateQuestions = async () => {
    await runRegenerateWithLinks([...DEFAULT_DRIVE_REFERENCES, ...communityDrives]);
  };

  return (
    <div className="min-h-screen bg-[#f6f4ef] text-[#18221e] transition-colors dark:bg-[#0f1412] dark:text-[#edf2ef]">
      <Header
        activeScreen={activeScreen}
        currentUser={currentUser}
        theme={theme}
        onToggleTheme={handleToggleTheme}
        onNavigateHome={() => {
          setAuthContextNotice(null);
          setOpenedAuthFromApp(false);
          setActiveScreen('home');
        }}
        onOpenAuth={() => {
          setAuthContextNotice(null);
          setOpenedAuthFromApp(true);
          setActiveScreen('auth');
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
      />

      {activeScreen === 'auth' && (
        <AuthView
          currentUser={currentUser}
          contextNotice={authContextNotice}
          canReturnBack={openedAuthFromApp}
          onSuccessBackHome={() => {
            setAuthContextNotice(null);
            setOpenedAuthFromApp(false);
            setActiveScreen('home');
          }}
        />
      )}

      {activeScreen === 'home' && (
        <HomeView
          theme={theme}
          onToggleTheme={handleToggleTheme}
          currentUser={currentUser}
          onRequireAuthForDrive={() => {
            setAuthContextNotice(
              'Masuk atau daftar akun agar tautan referensi Google Drive Anda dapat diverifikasi, dicantumkan nama pemberi referensi serta tanggalnya, dan dipelajari sistem.'
            );
            setOpenedAuthFromApp(true);
            setActiveScreen('auth');
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
          questions={questions}
          settings={settings}
          onUpdateSettings={handleUpdateSettings}
          defaultDrives={DEFAULT_DRIVE_REFERENCES}
          communityDrives={communityDrives}
          onVerifyAndAddDrive={handleVerifyAndAddDrive}
          onRemoveCommunityDrive={handleRemoveCommunityDrive}
          onStartQuiz={handleStartQuiz}
          onOpenBankModal={() => setIsBankModalOpen(true)}
          onRegenerateQuestions={handleRegenerateQuestions}
          isGenerating={isGenerating}
          generationPhase={generationPhase}
          generationFeedback={generationFeedback}
          scoreHistory={scoreHistory}
          onClearHistory={handleClearHistory}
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
          onBackHome={() => setActiveScreen('home')}
        />
      )}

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
