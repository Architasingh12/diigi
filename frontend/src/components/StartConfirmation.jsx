import React, { useState } from 'react';
import { CheckCircle, AlertCircle, Loader2 } from 'lucide-react';
import { useAuth } from '../portal/contexts/AuthContext';
import { startSession } from '../services/api';

const StartConfirmation = ({ onStart }) => {
  const { user, logout } = useAuth();

  // ⏱️ FIXED 30 MINUTES
  const FIXED_DURATION = 1800;

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const generateUUID = () => {
    try {
      return crypto.randomUUID();
    } catch {
      return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, c => {
        const r = Math.random() * 16 | 0;
        const v = c === 'x' ? r : (r & 0x3 | 0x8);
        return v.toString(16);
      });
    }
  };

  const isValidValue = (val) => {
    if (!val) return false;
    const v = val.toString().toLowerCase().trim();
    return !['', 'na', 'n/a', 'null', 'undefined'].includes(v);
  };

  const handleStart = async () => {
    setLoading(true);
    setError(null);

    try {
      /* ---------------- LEVEL ---------------- */
      let numericLevel = 3;
      if (user?.level) {
        if (user.level.includes('Level 1')) numericLevel = 1;
        else if (user.level.includes('Level 2')) numericLevel = 2;
        else if (user.level.includes('Level 3')) numericLevel = 3;
        else if (user.level.includes('Level 4')) numericLevel = 4;
        else if (user.level.includes('Level 5')) numericLevel = 5;
      }

      /* ---------------- SECTION (🔥 MOST IMPORTANT) ---------------- */
      let numericSection = 3; // default Caselet

      if (user?.section) {
        if (user.section.includes('BEI Only')) {
          numericSection = 4;               // ✅ BEI ONLY
        } else if (user.section.includes('Caselet Only')) {
          numericSection = 3;               // ✅ CASELET ONLY
        } else if (
          user.section.includes('Caselet') &&
          user.section.includes('BEI')
        ) {
          numericSection = 34;              // ✅ CASELET → BEI (COMBINED)
        }
      }

      const sessionUserId = generateUUID();

      /* ---------------- PAYLOAD ---------------- */
      const payload = {
        user_id: sessionUserId,
        section: numericSection === 34 ? 3 : numericSection,
        allocated_seconds: FIXED_DURATION,   // ⏱️ ALWAYS 30 MIN
        level: numericLevel,
        industry: isValidValue(user?.industry) ? user.industry.toLowerCase() : 'retail',
        company: isValidValue(user?.company) ? user.company : 'ExampleCo',
        geography: isValidValue(user?.geography) ? user.geography.toLowerCase() : 'india',
        function: isValidValue(user?.function) ? user.function : 'Operations',
        division: isValidValue(user?.division) ? user.division : 'E-commerce',
        meta: {}
      };

      console.log('START SESSION PAYLOAD 👉', payload);

      const res = await startSession(payload);

      // 🔥 IMPORTANT: ONLY 3 ARGS (parent expects this)
      onStart(res, numericSection, sessionUserId);

    } catch (err) {
      console.error('Failed to start session:', err);

      const data = err.response?.data;
      let msg = err.message || 'Unknown error';

      if (typeof data === 'string') msg = data;
      else if (data?.detail) {
        msg = Array.isArray(data.detail)
          ? data.detail.map(d => d.msg).join(', ')
          : data.detail;
      } else if (data?.message) msg = data.message;

      setError(`Server Error: ${msg}`);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-md mx-auto bg-white rounded-[2rem] shadow-2xl overflow-hidden border border-slate-100">

      {/* HEADER */}
      <div className="bg-gradient-to-r from-[#8B5CF6] via-[#7C3AED] to-[#D946EF] p-6 text-white flex justify-between items-center">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-white/20 rounded-full flex items-center justify-center">
            <CheckCircle className="w-6 h-6" />
          </div>
          <div>
            <h2 className="text-xl font-black uppercase">Assessment</h2>
            <p className="text-xs font-semibold opacity-90">
              Welcome, {user?.name || 'User'}!
            </p>
          </div>
        </div>
        <button
          onClick={logout}
          className="px-4 py-1.5 bg-white/10 rounded-xl text-xs font-bold border border-white/20"
        >
          Logout
        </button>
      </div>

      {/* CONTENT */}
      <div className="p-10 text-center space-y-8">

        <div>
          <h1 className="text-3xl font-black text-slate-800 mb-2">
            Ready to begin?
          </h1>
          <p className="text-slate-500 font-medium">
            Assessment duration is fixed
          </p>
        </div>

        {/* FIXED TIME INFO */}
        <div className="bg-indigo-50 border border-indigo-100 p-4 rounded-2xl text-indigo-700 font-bold">
          ⏱️ Duration: <span className="font-black">30 Minutes</span>
        </div>

        {error && (
          <div className="bg-red-50 border border-red-100 p-4 rounded-2xl flex items-center gap-3 text-red-600 text-sm font-bold">
            <AlertCircle className="w-5 h-5" />
            {error}
          </div>
        )}

        <button
          onClick={handleStart}
          disabled={loading}
          className={`w-full py-5 rounded-2xl font-black text-white text-lg transition-all shadow-xl flex items-center justify-center gap-3
            ${loading
              ? 'bg-slate-400 cursor-not-allowed'
              : 'bg-gradient-to-r from-[#7C3AED] to-[#9333EA] hover:shadow-indigo-200'
            }`}
        >
          {loading ? (
            <>
              <Loader2 className="w-6 h-6 animate-spin" />
              Initializing...
            </>
          ) : (
            'Start Assessment'
          )}
        </button>

        <p className="text-[10px] font-black text-slate-300 uppercase tracking-[0.2em]">
          Time is fixed & cannot be changed
        </p>
      </div>
    </div>
  );
};

export default StartConfirmation;
