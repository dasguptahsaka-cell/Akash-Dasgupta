import React, { useState, useCallback, useMemo, useEffect } from 'react';
import { generateQuiz, generateFeedback, generateHint } from './services/geminiService';
import type { QuizData, MCQ, ShortAnswer, LeaderboardEntry } from './types';

type QuizState = 'initial' | 'loading' | 'questioning' | 'feedback' | 'completed';
type UserAnswers = { [key: number]: string };
type Question = MCQ | ShortAnswer;

// --- Constants ---
const MCQ_POINTS = 2;
const SHORT_ANSWER_POINTS = 3;
const LEADERBOARD_KEY = 'f1QuizLeaderboard';
const MAX_LEADERBOARD_ENTRIES = 5;

// --- SVG Icons --- //
const CheckIcon = () => (<svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor"><path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" /></svg>);
const XIcon = () => (<svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor"><path fillRule="evenodd" d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z" clipRule="evenodd" /></svg>);
const LoadingSpinner = () => (<div className="flex flex-col items-center justify-center space-y-4"><svg className="animate-spin h-10 w-10 text-red-500" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path></svg><p className="text-lg text-gray-300">Generating your F1 challenge...</p></div>);
const TrophyIcon = () => (<svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 inline-block" viewBox="0 0 20 20" fill="currentColor"><path d="M11 3a1 1 0 100 2h2.586l-2.293 2.293a1 1 0 000 1.414L15 12.414V15a1 1 0 01-1 1H6a1 1 0 01-1-1v-2.586l3.707-3.707a1 1 0 000-1.414L6.414 5H9a1 1 0 100-2H5a1 1 0 00-1 1v4a1 1 0 102 0V6.414l3.293 3.293a1 1 0 001.414 0L14 6.414l-1.293-1.293A1 1 0 0012 5V4a1 1 0 00-1-1z" /><path d="M4 10a1 1 0 011-1h10a1 1 0 110 2H5a1 1 0 01-1-1zM3 15a1 1 0 011-1h12a1 1 0 110 2H4a1 1 0 01-1-1z" /></svg>);
const QuizmasterIcon = () => (<svg viewBox="0 0 36 36" fill="none" role="img" xmlns="http://www.w3.org/2000/svg" className="h-12 w-12 text-gray-300"><mask id="mask__beam" maskUnits="userSpaceOnUse" x="0" y="0" width="36" height="36"><rect width="36" height="36" rx="72" fill="#FFFFFF"></rect></mask><g mask="url(#mask__beam)"><rect width="36" height="36" fill="#f87171"></rect><rect x="0" y="0" width="36" height="36" transform="translate(6 6) rotate(324 18 18) scale(1.1)" fill="#111827" rx="6"></rect><g transform="translate(3 -3) rotate(4 18 18)"><path d="M15 20c2 1 4 1 6 0" stroke="#FFFFFF" fill="none" strokeLinecap="round"></path><rect x="13" y="14" width="1.5" height="2" rx="1" stroke="none" fill="#FFFFFF"></rect><rect x="21" y="14" width="1.5" height="2" rx="1" stroke="none" fill="#FFFFFF"></rect></g></g></svg>);


// --- Sub-Components --- //
const Leaderboard = ({ entries }: { entries: LeaderboardEntry[] }) => (
    <div className="w-full max-w-md mx-auto bg-gray-800 rounded-lg p-4 mt-6">
        <h3 className="text-xl font-bold text-center mb-4 text-red-400 flex items-center justify-center gap-2"><TrophyIcon /> Leaderboard</h3>
        {entries.length > 0 ? (
            <ol className="space-y-2 text-gray-300">
                {entries.map((entry, index) => (
                    <li key={entry.timestamp} className="flex justify-between items-center bg-gray-700 p-2 rounded-md">
                        <span className="font-bold">{index + 1}. {entry.name}</span>
                        <span className="font-mono bg-red-500/20 text-red-300 px-2 py-1 rounded-md">{entry.score} pts</span>
                    </li>
                ))}
            </ol>
        ) : (
            <p className="text-center text-gray-400">Be the first to set a score!</p>
        )}
    </div>
);

// FIX: Made the `children` prop optional to resolve TypeScript errors where it was incorrectly flagged as missing.
const QuizmasterMessage = ({ children, isLoading = false }: { children?: React.ReactNode, isLoading?: boolean }) => (
  <div className="flex items-start gap-4 mb-6 animate-fade-in">
    <QuizmasterIcon />
    <div className="bg-gray-800 rounded-lg p-4 flex-1 text-gray-200 relative">
        {isLoading ? (
             <div className="flex items-center space-x-2">
                <span className="w-2 h-2 bg-red-400 rounded-full animate-pulse delay-0"></span>
                <span className="w-2 h-2 bg-red-400 rounded-full animate-pulse delay-150"></span>
                <span className="w-2 h-2 bg-red-400 rounded-full animate-pulse delay-300"></span>
            </div>
        ) : children }
    </div>
  </div>
);


// --- Main App Component --- //
export default function App() {
  const [quizState, setQuizState] = useState<QuizState>('initial');
  const [quizData, setQuizData] = useState<QuizData | null>(null);
  const [userAnswers, setUserAnswers] = useState<UserAnswers>({});
  const [currentAnswer, setCurrentAnswer] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);
  const [feedback, setFeedback] = useState<{ message: string; isCorrect: boolean } | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [hint, setHint] = useState<string | null>(null);
  const [isHintLoading, setIsHintLoading] = useState(false);
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([]);
  const [userName, setUserName] = useState('');
  const [score, setScore] = useState(0);

  const allQuestions = useMemo(() => {
    if (!quizData) return [];
    return [...quizData.mcqs, ...quizData.shortAnswers].sort((a, b) => a.id - b.id);
  }, [quizData]);

  const currentQuestion: Question | undefined = useMemo(() => allQuestions[currentQuestionIndex], [allQuestions, currentQuestionIndex]);

  useEffect(() => {
    try {
      const stored = localStorage.getItem(LEADERBOARD_KEY);
      if (stored) setLeaderboard(JSON.parse(stored));
    } catch (e) {
      console.error("Failed to load leaderboard", e);
    }
  }, []);

  const handleStartQuiz = useCallback(async () => {
    setQuizState('loading');
    setError(null);
    setUserAnswers({});
    setCurrentAnswer('');
    setCurrentQuestionIndex(0);
    setScore(0);
    setHint(null);
    setFeedback(null);
    try {
      const data = await generateQuiz();
      setQuizData(data);
      setQuizState('questioning');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'An unknown error occurred.');
      setQuizState('initial');
    }
  }, []);

  const handleAnswerSubmit = useCallback(async () => {
    if (!currentQuestion) return;
    setIsSubmitting(true);
    
    const isCorrect = currentAnswer.trim().toLowerCase() === currentQuestion.answer.trim().toLowerCase();
    
    setUserAnswers(prev => ({...prev, [currentQuestion.id]: currentAnswer }));
    
    const points = isCorrect ? ('options' in currentQuestion ? MCQ_POINTS : SHORT_ANSWER_POINTS) : 0;
    setScore(prev => prev + points);

    const feedbackMessage = await generateFeedback(isCorrect);
    setFeedback({ message: feedbackMessage, isCorrect });
    
    setQuizState('feedback');
    setIsSubmitting(false);
  }, [currentAnswer, currentQuestion]);

  const handleNext = useCallback(() => {
    setFeedback(null);
    setCurrentAnswer('');
    setHint(null);
    if (currentQuestionIndex < allQuestions.length - 1) {
      setCurrentQuestionIndex(prev => prev + 1);
      setQuizState('questioning');
    } else {
      setQuizState('completed');
    }
  }, [currentQuestionIndex, allQuestions.length]);
  
  const handleRequestHint = useCallback(async () => {
    if (!currentQuestion || 'options' in currentQuestion) return;
    setIsHintLoading(true);
    setHint(null);
    const generatedHint = await generateHint(currentQuestion.question);
    setHint(generatedHint);
    setIsHintLoading(false);
  }, [currentQuestion]);
  
  const handleAddToLeaderboard = useCallback((e: React.FormEvent) => {
    e.preventDefault();
    if (!userName.trim()) return;

    const newEntry: LeaderboardEntry = { name: userName.trim(), score, timestamp: Date.now() };
    const updatedLeaderboard = [...leaderboard, newEntry]
      .sort((a, b) => b.score - a.score)
      .slice(0, MAX_LEADERBOARD_ENTRIES);
      
    setLeaderboard(updatedLeaderboard);
    localStorage.setItem(LEADERBOARD_KEY, JSON.stringify(updatedLeaderboard));
    setUserName('');
  }, [userName, score, leaderboard]);

  const handleTryAgain = () => {
    setQuizState('initial');
    setQuizData(null);
  };
  
  const renderContent = () => {
    switch (quizState) {
      case 'loading': return <LoadingSpinner />;

      case 'questioning':
        if (!currentQuestion) return null;
        const isShortAnswer = !('options' in currentQuestion);
        return (
          <div className="animate-fade-in w-full">
            <QuizmasterMessage>
                <p>Alright, lights out and away we go for question {currentQuestionIndex + 1} of {allQuestions.length}!</p>
            </QuizmasterMessage>
            <div className="bg-gray-800 p-6 rounded-lg shadow-lg">
              <p className="text-lg font-semibold mb-4">{currentQuestion.id}. {currentQuestion.question}</p>
              {isShortAnswer ? (
                <>
                  <input type="text" onChange={(e) => setCurrentAnswer(e.target.value)} value={currentAnswer} placeholder="Your answer..." className="w-full bg-gray-700 text-white p-3 rounded-md border-2 border-transparent focus:border-red-500 focus:ring-0 transition" />
                  {!hint && (
                    <button onClick={handleRequestHint} disabled={isHintLoading} className="text-sm text-red-400 hover:text-red-300 mt-3 disabled:opacity-50">
                      {isHintLoading ? 'Checking with race control...' : 'Need a hint?'}
                    </button>
                  )}
                  {hint && <p className="text-sm mt-3 p-2 bg-gray-700/50 rounded-md text-gray-300 animate-fade-in"><b>Hint:</b> {hint}</p>}
                </>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {(currentQuestion as MCQ).options.map(option => (
                    <label key={option} className={`flex items-center space-x-3 p-3 rounded-md cursor-pointer transition-all duration-200 ${currentAnswer === option ? 'bg-red-600 ring-2 ring-red-400' : 'bg-gray-700 hover:bg-gray-600'}`}>
                      <input type="radio" name={`question-${currentQuestion.id}`} value={option} checked={currentAnswer === option} onChange={() => setCurrentAnswer(option)} className="hidden" />
                      <span className={`w-5 h-5 rounded-full border-2 border-gray-400 flex items-center justify-center ${currentAnswer === option ? 'bg-red-600 border-red-400' : ''}`}>{currentAnswer === option && <span className="w-2.5 h-2.5 rounded-full bg-white"></span>}</span>
                      <span>{option}</span>
                    </label>
                  ))}
                </div>
              )}
            </div>
            <div className="mt-8 text-center">
              <button onClick={handleAnswerSubmit} disabled={!currentAnswer || isSubmitting} className="bg-red-600 text-white font-bold py-3 px-12 rounded-lg hover:bg-red-700 transition-transform transform hover:scale-105 disabled:bg-gray-600 disabled:cursor-not-allowed disabled:scale-100">
                {isSubmitting ? 'Checking...' : 'Submit Answer'}
              </button>
            </div>
          </div>
        );

      case 'feedback':
        if (!feedback || !currentQuestion) return null;
        return (
            <div className="animate-fade-in w-full">
                <QuizmasterMessage isLoading={!feedback.message}>
                    {feedback.message}
                </QuizmasterMessage>
                <div className={`p-4 rounded-lg shadow-md ${feedback.isCorrect ? 'bg-green-900/50 border-l-4 border-green-500' : 'bg-red-900/50 border-l-4 border-red-500'}`}>
                    <p className="font-semibold mb-2">{currentQuestion.question}</p>
                    <div className="flex items-center space-x-3 text-sm">
                        {feedback.isCorrect ? <CheckIcon /> : <XIcon />}
                        <p>Your answer: <span className={`font-mono p-1 rounded ${feedback.isCorrect ? 'bg-green-500/20' : 'bg-red-500/20'}`}>{userAnswers[currentQuestion.id]}</span></p>
                    </div>
                    {!feedback.isCorrect && <p className="text-sm mt-1 ml-8">Correct answer: <span className="font-mono p-1 rounded bg-gray-600">{currentQuestion.answer}</span></p>}
                </div>
                <div className="mt-8 text-center">
                    <button onClick={handleNext} className="bg-gray-700 text-white font-bold py-3 px-12 rounded-lg hover:bg-gray-600 transition-transform transform hover:scale-105">
                        {currentQuestionIndex < allQuestions.length - 1 ? 'Next Question' : 'Finish Quiz'}
                    </button>
                </div>
            </div>
        );
        
      case 'completed':
        const maxScore = allQuestions.reduce((acc, q) => acc + ('options' in q ? MCQ_POINTS : SHORT_ANSWER_POINTS), 0);
        return (
            <div className="animate-fade-in w-full">
                <QuizmasterMessage>
                  <p>Checkered flag! You've finished the race. You scored <strong className="text-green-400">{score}</strong> out of a possible {maxScore} points. Let's head to the Winner's Circle!</p>
                </QuizmasterMessage>

                <div className="bg-gray-800 p-6 rounded-lg mb-8">
                  <h2 className="text-2xl font-bold text-center text-red-400 mb-4">Final Results</h2>
                   {allQuestions.map(q => {
                        const isCorrect = userAnswers[q.id]?.trim().toLowerCase() === q.answer.trim().toLowerCase();
                        return (<div key={q.id} className={`p-2 my-1 rounded ${isCorrect ? 'bg-green-900/30' : 'bg-red-900/30'}`}>
                            <p className="font-semibold text-sm">{q.id}. {q.question} {isCorrect ? '✅' : '❌'}</p>
                            {!isCorrect && <p className="text-xs ml-4">Correct: <span className="font-mono">{q.answer}</span></p>}
                        </div>);
                   })}
                </div>
                
                <div className="bg-gray-800 p-6 rounded-lg mb-8">
                   <h2 className="text-2xl font-bold text-center mb-4">Join the Podium</h2>
                    <form onSubmit={handleAddToLeaderboard} className="flex flex-col sm:flex-row items-center justify-center gap-4">
                        <input type="text" value={userName} onChange={e => setUserName(e.target.value)} placeholder="Enter your name" className="flex-grow w-full sm:w-auto bg-gray-700 text-white p-3 rounded-md border-2 border-transparent focus:border-red-500 focus:ring-0 transition" />
                        <button type="submit" className="bg-green-600 text-white font-bold py-3 px-8 rounded-lg hover:bg-green-700 transition-transform transform hover:scale-105 w-full sm:w-auto">Save Score</button>
                    </form>
                </div>

                <Leaderboard entries={leaderboard} />

                <div className="mt-8 text-center">
                    <button onClick={handleTryAgain} className="bg-gray-700 text-white font-bold py-3 px-12 rounded-lg hover:bg-gray-600 transition-transform transform hover:scale-105">Take Another Quiz</button>
                </div>
            </div>
        );

      case 'initial':
      default:
        return (
          <div className="text-center animate-fade-in">
            <div className="mb-4"><span className="text-7xl" role="img" aria-label="racing flag">🏁</span></div>
            <h1 className="text-4xl md:text-5xl font-extrabold mb-4">F1 Ultimate Fan Quiz</h1>
            <p className="text-lg text-gray-300 mb-8 max-w-2xl mx-auto">Welcome, F1 fanatic! Think you know F1 inside and out? Prove it with a unique challenge designed to test even the most dedicated fans. Good luck, champion.</p>
            {error && <p className="bg-red-900/50 text-red-400 p-3 rounded-md mb-6 max-w-md mx-auto">{error}</p>}
            <button onClick={handleStartQuiz} className="bg-red-600 text-white font-bold text-xl py-4 px-12 rounded-lg hover:bg-red-700 transition-transform transform hover:scale-105 shadow-lg shadow-red-500/20">Start Your Engines</button>
            <Leaderboard entries={leaderboard} />
          </div>
        );
    }
  };

  return (
    <div className="min-h-screen bg-gray-900 flex flex-col items-center justify-center p-4 sm:p-6">
      <main className="w-full max-w-3xl mx-auto my-12">
        {renderContent()}
      </main>
    </div>
  );
}