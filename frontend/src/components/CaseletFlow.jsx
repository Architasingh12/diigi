import React, { useState, useEffect, useRef } from "react";
import {
  Send,
  FileText,
  Timer as TimerIcon,
  CheckCircle,
  Calendar,
  Mic,
  ArrowLeft,
  Loader2,
  AlertTriangle,
  X,
} from "lucide-react";
import { getCaselet, getTimeLeft, submitAssessment } from "../services/api";
import { motion, AnimatePresence } from "framer-motion";
import { useNavigate } from "react-router-dom";

// Full allocated time for the assessment (30 minutes)
const ALLOCATED_TIME = 1800;

const CaseletFlow = ({ sessionId, userId, onSubmit }) => {
  const [caselet, setCaselet] = useState(null);
  const [answer, setAnswer] = useState("");
  const [timeLeft, setTimeLeft] = useState(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [recognition, setRecognition] = useState(null);
  const [showBackModal, setShowBackModal] = useState(false);
  const navigate = useNavigate();

  // Ref to track if the timer has been initialized (to ensure full time on first render)
  const timerStartedRef = useRef(false);

  useEffect(() => {
    const SpeechRecognition =
      window.SpeechRecognition || window.webkitSpeechRecognition;

    if (!SpeechRecognition) {
      console.warn("Speech Recognition not supported");
      return;
    }

    const recog = new SpeechRecognition();
    recog.continuous = true;
    recog.interimResults = true;
    recog.lang = "en-US";

    recog.onresult = (event) => {
      let finalTranscript = "";
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const result = event.results[i];
        if (result.isFinal) {
          finalTranscript += result[0].transcript + " ";
        }
      }
      if (finalTranscript) {
        setAnswer((prev) => prev + finalTranscript);
      }
    };

    recog.onend = () => {
      setIsRecording(false);
    };

    setRecognition(recog);

    return () => {
      recog.stop();
    };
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

  useEffect(() => {
    const init = async () => {
      try {
        const res = await getCaselet(sessionId);
        setCaselet(res);

        // Start timer at full allocated time when caselet is fetched
        // This ensures API fetch delays don't reduce the user's time
        if (!timerStartedRef.current) {
          setTimeLeft(ALLOCATED_TIME);
          timerStartedRef.current = true;
        }
      } catch (err) {
        console.error("Failed to init caselet flow:", err);
      } finally {
        setLoading(false);
      }
    };
    init();

    // No longer sync with backend timer to avoid overwriting local countdown
    // The frontend timer is now the source of truth for this session
  }, [sessionId]);

  useEffect(() => {
    if (timeLeft === null || timeLeft <= 0) return;
    const interval = setInterval(() => {
      setTimeLeft((prev) => Math.max(0, prev - 1));
    }, 1000);
    return () => clearInterval(interval);
  }, [timeLeft]);

  const formatTime = (seconds) => {
    const m = Math.floor(seconds / 60);
    const s = seconds % 60;
    return `${m}:${s.toString().padStart(2, "0")}`;
  };

  const handleSubmit = async () => {
    if (!answer.trim()) return;
    setSubmitting(true);
    try {
      const res = await submitAssessment(sessionId, {
        user_id: userId,
        text: answer,
        metadata: {},
      });
      onSubmit(res);
    } catch (err) {
      console.error("Submission failed:", err);
    } finally {
      setSubmitting(false);
    }
  };

  const handleBackClick = () => {
    setShowBackModal(true);
  };

  const handleConfirmBack = () => {
    // Stop recording if active
    if (isRecording && recognition) {
      recognition.stop();
      setIsRecording(false);
    }

    // Clear session data
    localStorage.removeItem('token');
    sessionStorage.clear();

    // Navigate to login
    navigate('/participant/login');
  };

  const handleCancelBack = () => {
    setShowBackModal(false);
  };

  const wordCount = answer.trim() ? answer.trim().split(/\s+/).length : 0;
  const currentDate = new Date().toLocaleDateString("en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center py-20 bg-white rounded-[2.5rem] shadow-sm">
        <Loader2 className="w-12 h-12 text-[#7C3AED] animate-spin mb-4" />
        <p className="text-slate-500 font-bold">Loading Case Scenario...</p>
      </div>
    );
  }

  return (
    <div className="bg-white rounded-[2rem] shadow-2xl overflow-hidden border border-slate-100 w-full">
      {/* Header Area */}
      <div className="bg-gradient-to-r from-[#8B5CF6] via-[#7C3AED] to-[#D946EF] p-6 text-white flex flex-col sm:flex-row justify-between items-center gap-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-white/20 rounded-full flex items-center justify-center backdrop-blur-md">
            <CheckCircle className="w-6 h-6" />
          </div>
          <h2 className="text-xl font-bold">Section 3 – Caselet</h2>
        </div>

        <div className="flex items-center gap-6">
          <div className="flex items-center gap-2 text-sm font-semibold opacity-90">
            <Calendar className="w-4 h-4" />
            {currentDate}
          </div>
          <div className={`backdrop-blur-md px-6 py-2 rounded-2xl flex items-center gap-2 border shadow-inner transition-colors duration-300 ${timeLeft !== null && timeLeft <= 300
            ? 'bg-red-500 border-red-400 text-white'
            : timeLeft !== null && timeLeft <= 600
              ? 'bg-amber-400 border-amber-300 text-white'
              : 'bg-white/10 border-white/20'
            }`}>
            <TimerIcon className={`w-5 h-5 animate-pulse ${timeLeft !== null && timeLeft <= 300 ? 'text-white' : 'text-white'
              }`} />
            <span className="text-xl font-black tracking-wider">
              {formatTime(timeLeft)}
            </span>
          </div>
        </div>
      </div>

      {/* Main Content Area */}
      <div className="p-8 md:p-12 space-y-10 bg-[#F8FAFF]">
        {/* Case Scenario Box */}
        <div className="space-y-4">
          <h3 className="text-lg font-black text-[#1E293B] uppercase tracking-tight">
            Caselet Scenario
          </h3>
          <div className="bg-[#FFFFFF] border border-[#E2E8F0] rounded-2xl p-8 shadow-sm h-[300px] overflow-y-auto custom-scrollbar relative">
            <div className="text-[#334155] leading-relaxed font-medium space-y-4 relative z-10 whitespace-pre-wrap">
              {caselet?.caselet_text || "Scenario text goes here..."}
            </div>
          </div>
        </div>

        {/* Response Section */}
        <div className="space-y-6">
          <div className="flex justify-between items-end">
            <h3 className="text-lg font-black text-[#1E293B] uppercase tracking-tight">
              Your Response
            </h3>
            <button
              onClick={toggleRecording}
              className={`flex items-center gap-2 px-4 py-1.5 rounded-lg font-bold text-xs transition-all border
    ${isRecording
                  ? "bg-red-100 text-red-600 border-red-200"
                  : "bg-[#F5F3FF] text-[#7C3AED] border-indigo-100 hover:bg-[#EDE9FE]"
                }`}
            >
              <Mic className="w-4 h-4" />
              {isRecording ? "Stop Recording" : "Start Recording"}
            </button>
          </div>

          <div className="relative group/textarea">
            <textarea
              className="w-full bg-white border-4 border-slate-900 rounded-2xl p-8 text-[#1E293B] font-medium placeholder:text-slate-300 focus:outline-none transition-all min-h-[250px] shadow-sm"
              placeholder="Write your response here (200-250 words)... or click 'Start Recording' to dictate."
              value={answer}
              onChange={(e) => setAnswer(e.target.value)}
            />
            <div className="mt-4 text-[11px] font-black text-slate-400 uppercase tracking-widest ml-1">
              Word count: {wordCount}
            </div>
          </div>
        </div>

        {/* Footer Buttons */}
        <div className="mt-12 flex flex-col sm:flex-row justify-between items-center gap-6 pt-6">
          <button
            onClick={handleBackClick}
            className="flex items-center gap-2 px-8 py-3 bg-white border border-slate-200 text-slate-600 rounded-xl font-bold hover:bg-slate-50 transition-all shadow-sm group min-w-[120px]"
          >
            ← Back
          </button>

          <button
            onClick={handleSubmit}
            disabled={submitting || !answer.trim()}
            className={`flex-1 w-full max-w-md py-4 rounded-xl font-black text-white transition-all shadow-xl flex items-center justify-center gap-3 active:scale-[0.98] ${submitting
              ? "bg-slate-400 cursor-not-allowed"
              : "bg-[#94A3B8] hover:bg-slate-500"
              }`}
          >
            {submitting ? (
              <>
                <Loader2 className="w-6 h-6 animate-spin" />
                Processing...
              </>
            ) : (
              "Start BEI"
            )}
          </button>
        </div>
      </div>

      {/* Back Confirmation Modal */}
      <AnimatePresence>
        {showBackModal && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 bg-black/50 backdrop-blur-sm z-[100]"
              onClick={handleCancelBack}
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              className="fixed inset-0 z-[101] flex items-center justify-center p-4"
            >
              <div className="bg-white rounded-3xl shadow-2xl max-w-md w-full p-8 relative">
                <button
                  onClick={handleCancelBack}
                  className="absolute top-4 right-4 p-2 text-slate-400 hover:text-slate-600 hover:bg-slate-50 rounded-full transition-all"
                >
                  <X className="w-5 h-5" />
                </button>

                <div className="flex flex-col items-center text-center mb-6">
                  <div className="w-16 h-16 bg-amber-50 rounded-full flex items-center justify-center mb-4">
                    <AlertTriangle className="w-8 h-8 text-amber-600" />
                  </div>
                  <h3 className="text-2xl font-black text-slate-800 mb-2">
                    Session Will Expire
                  </h3>
                  <p className="text-slate-600 font-medium">
                    Your session will expire if you go back. All progress will be lost.
                  </p>
                </div>

                <div className="flex gap-4">
                  <button
                    onClick={handleCancelBack}
                    className="flex-1 px-6 py-3.5 rounded-xl font-bold text-slate-600 bg-slate-100 hover:bg-slate-200 transition-all"
                  >
                    Cancel
                  </button>
                  <button
                    onClick={handleConfirmBack}
                    className="flex-1 px-6 py-3.5 rounded-xl font-bold text-white bg-amber-600 hover:bg-amber-700 transition-all shadow-lg shadow-amber-200"
                  >
                    Continue
                  </button>
                </div>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>

      <style jsx>{`
        .custom-scrollbar::-webkit-scrollbar {
          width: 8px;
        }
        .custom-scrollbar::-webkit-scrollbar-track {
          background: #f8fafc;
          border-radius: 10px;
        }
        .custom-scrollbar::-webkit-scrollbar-thumb {
          background: #e2e8f0;
          border-radius: 10px;
          border: 2px solid #f8fafc;
        }
        .custom-scrollbar::-webkit-scrollbar-thumb:hover {
          background: #cbd5e1;
        }
      `}</style>
    </div>
  );
};

export default CaseletFlow;
