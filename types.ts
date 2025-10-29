export interface MCQ {
  id: number;
  question: string;
  options: string[];
  answer: string;
}

export interface ShortAnswer {
  id: number;
  question: string;
  answer: string;
}

export interface QuizData {
  title: string;
  mcqs: MCQ[];
  shortAnswers: ShortAnswer[];
}

export interface LeaderboardEntry {
    name: string;
    score: number;
    timestamp: number;
}
