import { DriveReference, Question, QuizSettings, ScoreHistoryEntry } from '../types/cpns';
import { DEFAULT_DRIVE_REFERENCES } from './driveUrls';
import { validateQuestionBankPayload } from './quizLogic';

const STORAGE_KEYS = {
  THEME: 'siapcpns_theme_v1',
  SETTINGS: 'siapcpns_settings_v1',
  CUSTOM_DRIVES: 'siapcpns_custom_drives_v1',
  QUESTION_BANK: 'siapcpns_question_bank_v1',
  SCORE_HISTORY: 'siapcpns_score_history_v1',
};

export function loadTheme(): 'paper' | 'dark' {
  try {
    const val = localStorage.getItem(STORAGE_KEYS.THEME);
    return val === 'dark' ? 'dark' : 'paper';
  } catch {
    return 'paper';
  }
}

export function saveTheme(theme: 'paper' | 'dark'): void {
  try {
    localStorage.setItem(STORAGE_KEYS.THEME, theme);
  } catch {
    // ignore storage quota errors
  }
}

export function loadSettings(): QuizSettings {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.SETTINGS);
    if (!raw) return { timerEnabled: true, shuffleEnabled: true };
    const parsed = JSON.parse(raw) as Partial<QuizSettings>;
    return {
      timerEnabled: typeof parsed.timerEnabled === 'boolean' ? parsed.timerEnabled : true,
      shuffleEnabled: typeof parsed.shuffleEnabled === 'boolean' ? parsed.shuffleEnabled : true,
    };
  } catch {
    return { timerEnabled: true, shuffleEnabled: true };
  }
}

export function saveSettings(settings: QuizSettings): void {
  try {
    localStorage.setItem(STORAGE_KEYS.SETTINGS, JSON.stringify(settings));
  } catch {
    // ignore
  }
}

export function loadCustomDriveReferences(): DriveReference[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.CUSTOM_DRIVES);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is DriveReference =>
        Boolean(item && typeof item.id === 'string' && typeof item.url === 'string' && typeof item.label === 'string')
    );
  } catch {
    return [];
  }
}

export function saveCustomDriveReferences(refs: DriveReference[]): void {
  try {
    localStorage.setItem(STORAGE_KEYS.CUSTOM_DRIVES, JSON.stringify(refs));
  } catch {
    // ignore
  }
}

export function getAllDriveReferences(customRefs: DriveReference[]): DriveReference[] {
  return [...DEFAULT_DRIVE_REFERENCES, ...customRefs];
}

export function loadQuestionBank(fallbackBank: Question[]): Question[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.QUESTION_BANK);
    if (!raw) return fallbackBank;
    const parsed = JSON.parse(raw);
    const check = validateQuestionBankPayload(parsed);
    return check.valid && check.questions ? check.questions : fallbackBank;
  } catch {
    return fallbackBank;
  }
}

export function saveQuestionBank(questions: Question[]): void {
  try {
    localStorage.setItem(STORAGE_KEYS.QUESTION_BANK, JSON.stringify(questions));
  } catch {
    // ignore
  }
}

export function clearCustomQuestionBank(): void {
  try {
    localStorage.removeItem(STORAGE_KEYS.QUESTION_BANK);
  } catch {
    // ignore
  }
}

export function loadScoreHistory(): ScoreHistoryEntry[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.SCORE_HISTORY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed;
  } catch {
    return [];
  }
}

export function saveScoreHistory(entries: ScoreHistoryEntry[]): void {
  try {
    localStorage.setItem(STORAGE_KEYS.SCORE_HISTORY, JSON.stringify(entries.slice(-20)));
  } catch {
    // ignore
  }
}
