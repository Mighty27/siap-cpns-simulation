export type Category = 'TIU' | 'TWK' | 'TKP';

export type QuizMode = 'TIU' | 'TWK' | 'TKP' | 'SKD';

export interface QuestionOption {
  text: string;
  score: number;
  reason?: string;
}

export interface Question {
  id: string;
  category: Category;
  topic: string;
  question: string;
  options: QuestionOption[];
  correctIndex: number;
  explanation: string;
}

export interface DriveReference {
  id: string;
  label: string;
  url: string;
  isDefault: boolean;
  contributorName: string;
  contributorUid?: string;
  addedAt: string;
  detectedTopics?: string[];
  verificationNote?: string;
}

export interface QuizSettings {
  timerEnabled: boolean;
  shuffleEnabled: boolean;
}

export type AnswerStatus = 'unanswered' | 'skipped' | 'correct' | 'wrong';

export interface SessionQuestion extends Question {
  /** Tracks original option indices after optional shuffling */
  optionOrder: number[];
}

export interface UserAnswer {
  questionId: string;
  selectedOptionIdx: number | null; // index within SessionQuestion.options
  status: AnswerStatus;
  earnedScore: number;
}

export interface CategoryScoreSummary {
  category: Category;
  totalQuestions: number;
  answeredCount: number;
  correctOrMaxCount: number;
  score: number;
  maxScore: number;
  passingThreshold: number;
  passed: boolean;
  percentage: number;
}

export interface QuizEvaluationItem {
  questionNumber: number;
  question: SessionQuestion;
  answer: UserAnswer;
  bestOptionIndex: number;
}

export interface QuizResult {
  id: string;
  mode: QuizMode;
  completedAt: string;
  durationSeconds: number;
  totalQuestions: number;
  answeredCount: number;
  skippedCount: number;
  unansweredCount: number;
  totalScore: number;
  maxTotalScore: number;
  completionPercentage: number;
  overallPassed: boolean;
  categories: Record<Category, CategoryScoreSummary>;
  evaluations: QuizEvaluationItem[];
}

export interface ScoreHistoryEntry {
  id: string;
  dateIso: string;
  label: string;
  mode: QuizMode;
  tiuPercent: number | null;
  twkPercent: number | null;
  tkpPercent: number | null;
  totalScore: number;
  maxScore: number;
}
