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

export type AnswerStatus = 'unanswered' | 'skipped' | 'answered' | 'correct' | 'wrong';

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
  /** Soal yang perlu dievaluasi (salah, dilewati, belum dijawab, atau TKP < 5) */
  evaluations: QuizEvaluationItem[];
  /** Seluruh soal dalam sesi ujian untuk panel pembahasan dropdown pasca-ujian */
  reviews: QuizEvaluationItem[];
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

export interface LearnerStats {
  uid: string;
  displayName: string;
  friendCode: string;
  sessionsCount: number;
  bestPercentage: number;
  averagePercentage: number;
  latestPercentage: number;
  latestScore: number;
  latestMaxScore: number;
  latestMode: QuizMode | 'BARU';
  latestTiuPercent: number | null;
  latestTwkPercent: number | null;
  latestTkpPercent: number | null;
  latestStudyIso: string;
}

export interface FriendEntry {
  friendUid: string;
  displayName: string;
  friendCode: string;
  addedAt: string;
}

export interface FriendRankingRow extends LearnerStats {
  rank: number;
  isSelf: boolean;
  addedAt?: string;
}
