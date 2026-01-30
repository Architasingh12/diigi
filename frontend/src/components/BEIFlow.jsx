import React, { useEffect, useState, useRef } from 'react';
import {
  Timer as TimerIcon,
  Calendar,
  ChevronRight,
  Loader2,
  MessageCircle,
  Mic
} from 'lucide-react';
import {
  getBEIQuestions,
  getNextBEIQuestion,
  getTimeLeft,
  submitAssessment
} from '../services/api';
import { motion, AnimatePresence } from 'framer-motion';

const BEIFlow = ({ sessionId, userId, onSubmit }) => {
  // Store all questions from initial fetch
  const [allQuestions, setAllQuestions] = useState([]);
  // Track current question index
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);
  // Track shown question TEXTS to prevent duplicates (using text since API may not provide unique IDs)
  const shownQuestionTexts = useRef(new Set());
  // Flag to ensure questions are only fetched once
  const hasFetched = useRef(false);

  const [currentQuestion, setCurrentQuestion] = useState(null);
  const [answer, setAnswer] = useState('');
  const [allAnswers, setAllAnswers] = useState([]);

  const [timeLeft, setTimeLeft] = useState(null);
  const [endTime, setEndTime] = useState(null);

  const [loading, setLoading] = useState(true);
  const [fetchingNext, setFetchingNext] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  /* 🎤 SPEECH STATES */
  const [isRecording, setIsRecording] = useState(false);
  const [recognition, setRecognition] = useState(null);

  // Helper to normalize question text for comparison
  const normalizeText = (text) => (text || '').trim().toLowerCase();

  /* ================= INIT (FETCH ALL QUESTIONS + TIME ONCE) ================= */
  useEffect(() => {
    // Prevent duplicate fetches
    if (hasFetched.current) return;
    hasFetched.current = true;

    const init = async () => {
      try {
        const qRes = await getBEIQuestions(sessionId);

        // Handle response - could be single question or array of questions
        let questions = [];
        if (Array.isArray(qRes?.questions)) {
          // If API returns array of questions
          questions = qRes.questions.map((q, idx) => ({
            id: q.id || `bei_q_${idx}`,
            text: q.question || q.text,
            competencies: q.suggested_competencies || q.competencies || []
          }));
        } else if (qRes?.question) {
          // If API returns single question, use it as first question
          // We'll fetch next questions dynamically but track texts
          questions = [{
            id: qRes.id || 'bei_q_0',
            text: qRes.question,
            competencies: qRes.suggested_competencies || []
          }];
        }

        setAllQuestions(questions);

        if (questions.length > 0) {
          const firstQuestion = questions[0];
          shownQuestionTexts.current.add(normalizeText(firstQuestion.text));
          setCurrentQuestion(firstQuestion);
          setCurrentQuestionIndex(0);
        }

        const tRes = await getTimeLeft(sessionId);
        const remaining = tRes?.remaining_seconds ?? 0;
        setTimeLeft(remaining);
        setEndTime(Date.now() + remaining * 1000);
      } catch (err) {
        console.error('BEI init failed', err);
      } finally {
        setLoading(false);
      }
    };
    init();
  }, [sessionId]);

  /* ================= TIMER (SMOOTH) ================= */
  useEffect(() => {
    if (!endTime) return;

    const interval = setInterval(() => {
      const diff = Math.max(
        0,
        Math.round((endTime - Date.now()) / 1000)
      );
      setTimeLeft(diff);
      if (diff === 0) clearInterval(interval);
    }, 1000);

    return () => clearInterval(interval);
  }, [endTime]);

  /* ================= AUTO SUBMIT ================= */
  useEffect(() => {
    if (timeLeft === 0 && allAnswers.length > 0 && !submitting) {
      finalSubmit(allAnswers);
    }
  }, [timeLeft]);

  // Keep the question index in-bounds as questions load/append asynchronously
  useEffect(() => {
    if (allQuestions.length === 0) return;
    setCurrentQuestionIndex((idx) => Math.min(idx, allQuestions.length - 1));
  }, [allQuestions.length]);

  const formatTime = (sec = 0) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${m}:${s.toString().padStart(2, '0')}`;
  };

  /* ================= 🎤 SPEECH SETUP ================= */
  useEffect(() => {
    const SpeechRecognition =
      window.SpeechRecognition || window.webkitSpeechRecognition;

    if (!SpeechRecognition) {
      console.warn('Speech recognition not supported');
      return;
    }

    const recog = new SpeechRecognition();
    recog.continuous = true;
    recog.interimResults = true;
    recog.lang = 'en-US'; 

    recog.onresult = (event) => {
      let finalTranscript = '';
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const result = event.results[i];
        if (result.isFinal) {
          finalTranscript += result[0].transcript + ' ';
        }
      }
      if (finalTranscript) {
        setAnswer(prev => prev + finalTranscript);
      }
    };

    recog.onend = () => setIsRecording(false);

    setRecognition(recog);

    return () => recog.stop();
  }, []);

  const toggleRecording = () => {
    if (!recognition) return;

    if (!isRecording) {
      recognition.start();
      setIsRecording(true);
    } else {
      recognition.stop();
      setIsRecording(false);
    }
  };

  /* ================= NEXT QUESTION ================= */
  const handleNext = async () => {
    if (!answer.trim()) return;

    if (isRecording) toggleRecording(); // stop mic

    const updatedAnswers = [
      ...allAnswers,
      { question: currentQuestion.text, answer }
    ];

    setAllAnswers(updatedAnswers);
    setFetchingNext(true);

    try {
      const nextIndex = currentQuestionIndex + 1;

      // Check if we have pre-fetched questions available
      if (nextIndex < allQuestions.length) {
        // Use next question from allQuestions array
        const nextQuestion = allQuestions[nextIndex];
        const nextQuestionTextNorm = normalizeText(nextQuestion.text);

        // Skip if question was already shown (shouldn't happen but safety check)
        if (shownQuestionTexts.current.has(nextQuestionTextNorm)) {
          // Try to find next unshown question
          let foundNext = false;
          for (let i = nextIndex; i < allQuestions.length; i++) {
            const qTextNorm = normalizeText(allQuestions[i].text);
            if (!shownQuestionTexts.current.has(qTextNorm)) {
              shownQuestionTexts.current.add(qTextNorm);
              setCurrentQuestion(allQuestions[i]);
              setCurrentQuestionIndex(i);
              setAnswer('');
              foundNext = true;
              break;
            }
          }
          if (!foundNext) {
            await finalSubmit(updatedAnswers);
            return;
          }
        } else {
          shownQuestionTexts.current.add(nextQuestionTextNorm);
          setCurrentQuestion(nextQuestion);
          setCurrentQuestionIndex(nextIndex);
          setAnswer('');
        }
      } else {
        // No more pre-fetched questions, try to get next from API
        const res = await getNextBEIQuestion(sessionId, answer);

        if (res?.wrap_up === true || !res?.question) {
          await finalSubmit(updatedAnswers);
          return;
        }

        const newQuestionText = res.question;
        const newQuestionTextNorm = normalizeText(newQuestionText);

        // Check if this question text was already shown
        if (shownQuestionTexts.current.has(newQuestionTextNorm)) {
          // API returned duplicate question, submit what we have
          console.log('Duplicate question detected, submitting answers');
          await finalSubmit(updatedAnswers);
          return;
        }

        const newQuestion = {
          id: res.id || `bei_q_${allQuestions.length}`,
          text: newQuestionText,
          competencies: res.suggested_competencies || []
        };

        // Add to allQuestions and mark as shown
        setAllQuestions(prev => [...prev, newQuestion]);
        shownQuestionTexts.current.add(newQuestionTextNorm);
        setCurrentQuestion(newQuestion);
        setCurrentQuestionIndex(nextIndex);
        setAnswer('');
      }
    } catch (err) {
      await finalSubmit(updatedAnswers);
    } finally {
      setFetchingNext(false);
    }
  };

  /* ================= FINAL SUBMIT ================= */
  const finalSubmit = async (answers) => {
    if (!answers.length) return;
    setSubmitting(true);

    try {
      const text = answers
        .map(a => `Q: ${a.question}\nA: ${a.answer}`)
        .join('\n\n');

      const res = await submitAssessment(sessionId, {
        user_id: userId,
        text,
        metadata: { answers }
      });

      onSubmit(res);
    } catch (err) {
      console.error('Final submit failed', err);
    } finally {
      setSubmitting(false);
    }
  };

  /* ================= UI ================= */
  if (loading) {
    return (
      <div className="flex justify-center py-20">
        <Loader2 className="w-10 h-10 animate-spin text-indigo-600" />
      </div>
    );
  }

  return (
    <div className="max-w-5xl mx-auto">
      {/* HEADER */}
      <div className="bg-gradient-to-r from-[#6366F1] via-[#7C3AED] to-[#D946EF] rounded-t-2xl p-6 text-white flex justify-between items-center">
        <div className="flex items-center gap-3">
          <MessageCircle />
          <div>
            <h2 className="font-bold">Section 4 – BEI</h2>
            <p className="text-xs opacity-80">Adaptive Interview</p>
          </div>
        </div>


        {/* PROGRESS INDICATOR */}
        <div className="hidden sm:flex flex-col items-end mr-6">
          <span className="text-sm font-bold opacity-90">
            Question {currentQuestionIndex + 1} of {allQuestions.length}
          </span>
          <span className="text-xs opacity-75 font-medium">
            Attempted: {Math.min(allAnswers.length, allQuestions.length)} / {allQuestions.length}
          </span>
        </div>

        <div className={`px-4 py-2 rounded-xl font-black text-lg flex items-center gap-2 transition-colors duration-300 ${timeLeft !== null && timeLeft <= 300
          ? 'bg-red-500 text-white'
          : timeLeft !== null && timeLeft <= 600
            ? 'bg-amber-400 text-white'
            : 'bg-white/10'
          }`}>
          <TimerIcon className="inline w-4 h-4" />
          {formatTime(timeLeft)}
        </div>
      </div>

      {/* BODY */}
      <div className="bg-slate-50 p-10 rounded-b-2xl space-y-8">
        <AnimatePresence mode="wait">
          <motion.div
            key={currentQuestion.text}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            className="bg-white p-8 rounded-2xl shadow"
          >
            <p className="text-xl font-bold">{currentQuestion.text}</p>
          </motion.div>
        </AnimatePresence>

        {/* 🎤 MIC BUTTON */}
        <button
          onClick={toggleRecording}
          className={`flex items-center gap-2 px-4 py-2 rounded-xl font-bold text-sm border
            ${isRecording
              ? 'bg-red-100 text-red-600 border-red-200'
              : 'bg-indigo-50 text-indigo-600 border-indigo-200'
            }`}
        >
          <Mic className="w-4 h-4" />
          {isRecording ? 'Stop Recording' : 'Start Recording'}
        </button>

        <textarea
          className="w-full min-h-[200px] p-6 rounded-2xl border border-slate-200"
          placeholder="Type or speak your answer..."
          value={answer}
          onChange={e => setAnswer(e.target.value)}
          disabled={fetchingNext || submitting}
        />

        <div className="flex justify-end">
          <button
            onClick={handleNext}
            disabled={!answer.trim() || fetchingNext}
            className="px-10 py-4 bg-indigo-600 text-white rounded-2xl font-bold flex items-center gap-2"
          >
            {fetchingNext ? <Loader2 className="animate-spin" /> : <>Next <ChevronRight /></>}
          </button>
        </div>
      </div>
    </div >
  );
};

export default BEIFlow;
