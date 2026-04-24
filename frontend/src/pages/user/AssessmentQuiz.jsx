import React, { useState, useEffect, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import api from '../../api/api';
import { useToast } from '../../context/ToastContext';
import {
  ChevronLeft, ChevronRight, AlertTriangle, CheckCircle2, Clock,
  BookOpen, Award, AlertCircle, X
} from 'lucide-react';
import { CountdownCircleTimer } from 'react-countdown-circle-timer';
import { PageLoader } from '../../components/SkeletonLoader';

// ── Pre-quiz screen ───────────────────────────────────────────────────────────
const PreQuizScreen = ({ assessment, questions, attemptInfo, onStart, attempts }) => {
  const lastAttempt  = attempts && attempts.length > 0 ? attempts[attempts.length - 1] : null;
  const isPassed     = lastAttempt && parseFloat(lastAttempt.score) >= (assessment?.passing_score || 80);
  const isPending    = lastAttempt && lastAttempt.status === 'pending';
  const maxAttempts  = assessment?.max_attempts || 3;
  const attemptsUsed = attempts.length;
  const isExhausted  = attemptsUsed >= maxAttempts;  // all attempts used up

  const fmtMarks = (a) => {
    if (!a) return null;
    const obt = a.obtained_marks !== null ? Math.round(parseFloat(a.obtained_marks)) : null;
    const tot = a.total_marks   !== null ? Math.round(parseFloat(a.total_marks))    : null;
    return (obt !== null && tot !== null) ? `${obt} / ${tot}` : null;
  };

  return (
    <div className="max-w-lg mx-auto py-8 animate-[fade-in_0.4s_ease]">
      <div className="card text-center space-y-6">
        {/* Icon */}
        <div className="w-20 h-20 rounded-full bg-[#1877F2]/10 flex items-center justify-center mx-auto">
          <BookOpen size={36} className="text-[#1877F2]" />
        </div>

        <div>
          <h1 className="text-[22px] font-bold text-[#1A1A2E] dark:text-slate-100">{assessment?.title || 'Assessment'}</h1>
          <p className="text-[#6B7280] text-sm mt-1">{assessment?.course_title}</p>
        </div>

        {/* ── Previous Attempt Summary ── */}
        {lastAttempt && (
          <div className={`rounded-2xl border-2 p-5 text-left ${
            isPending ? 'bg-blue-50 border-blue-200 dark:bg-blue-900/10 dark:border-blue-800'
            : isPassed ? 'bg-emerald-50 border-emerald-200 dark:bg-emerald-900/10 dark:border-emerald-800'
            : 'bg-red-50 border-red-200 dark:bg-red-900/10 dark:border-red-800'
          }`}>
            <div className="flex items-start gap-3">
              <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                isPending ? 'bg-blue-100 dark:bg-blue-900/30'
                : isPassed ? 'bg-emerald-100 dark:bg-emerald-900/30'
                : 'bg-red-100 dark:bg-red-900/30'
              }`}>
                {isPending ? <Clock size={20} className="text-blue-500" />
                : isPassed ? <CheckCircle2 size={20} className="text-emerald-500" />
                : <AlertCircle size={20} className="text-red-500" />}
              </div>
              <div className="flex-1">
                <p className={`text-sm font-extrabold uppercase tracking-wide ${
                  isPending ? 'text-blue-700 dark:text-blue-300'
                  : isPassed ? 'text-emerald-700 dark:text-emerald-300'
                  : 'text-red-700 dark:text-red-300'
                }`}>
                  Attempt {lastAttempt.attempt_number} — {isPending ? 'Awaiting Review' : isPassed ? 'Passed ✅' : 'Failed ✗'}
                </p>
                <div className="flex gap-6 mt-3 flex-wrap">
                  {!isPending && (
                    <>
                      <div className="text-center">
                        <p className={`text-2xl font-black ${
                          isPassed ? 'text-emerald-600' : 'text-red-600'
                        }`}>
                          {Math.round(parseFloat(lastAttempt.mcq_score ?? lastAttempt.score))}%
                        </p>
                        <p className="text-[10px] text-slate-500 font-bold uppercase tracking-wider mt-1">MCQ Score</p>
                      </div>
                      {fmtMarks(lastAttempt) && (
                        <div className="text-center">
                          <p className={`text-2xl font-black ${
                            isPassed ? 'text-emerald-600' : 'text-red-600'
                          }`}>{fmtMarks(lastAttempt)}</p>
                          <p className="text-[10px] text-slate-500 font-bold uppercase tracking-wider mt-1">Marks Obtained</p>
                        </div>
                      )}
                    </>
                  )}
                  <div className="text-center">
                    <p className="text-2xl font-black text-slate-600 dark:text-slate-300">
                      {attemptsUsed} / {maxAttempts}
                    </p>
                    <p className="text-[10px] text-slate-500 font-bold uppercase tracking-wider mt-1">Attempts Used</p>
                  </div>
                </div>
                {!isPassed && !isPending && !isExhausted && (
                  <p className="text-xs text-slate-500 mt-3 italic">
                    You have {maxAttempts - attemptsUsed} attempt(s) remaining.
                  </p>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Info grid */}
        <div className="grid grid-cols-3 gap-3">
          {[
            { label: 'Questions',     value: `${questions.length}` },
            { label: 'Time Limit',    value: `${assessment?.duration_minutes || 5} min` },
            { label: 'Passing Score', value: '80%' },
          ].map(item => (
            <div key={item.label} className="bg-[#F5F7FA] dark:bg-slate-800 rounded-xl p-4">
              <p className="text-[28px] font-bold text-[#1A1A2E] dark:text-slate-100 leading-none">{item.value}</p>
              <p className="label-text mt-1">{item.label}</p>
            </div>
          ))}
        </div>

        {/* Rules */}
        <div className="text-left bg-[#F5F7FA] dark:bg-slate-800 rounded-xl p-4 space-y-2">
          <p className="text-sm font-semibold text-[#1A1A2E] dark:text-slate-100 mb-3">Before you start:</p>
          {[
            'Once started, the timer cannot be paused',
            'Each question has only one correct answer',
            'You can navigate between questions freely',
            'Unanswered questions count as wrong',
            'Results pending trainer validation after submission',
            'We will monitor if you done any malpractice like that',
          ].map((rule, i) => (
            <div key={i} className="flex items-start gap-2.5">
              <div className="w-4 h-4 rounded-full bg-[#1877F2]/10 flex items-center justify-center shrink-0 mt-0.5">
                <span className="text-[#1877F2] text-[9px] font-bold">{i + 1}</span>
              </div>
              <p className="text-sm text-[#6B7280]">{rule}</p>
            </div>
          ))}
        </div>

        {/* ── Action Button / Locked State ── */}
        {isExhausted ? (
          /* All attempts used — show locked banner, no button */
          <div className="flex flex-col items-center gap-3 p-5 bg-slate-100 dark:bg-slate-800 rounded-2xl border-2 border-slate-200 dark:border-slate-700">
            <div className="w-12 h-12 rounded-full bg-slate-200 dark:bg-slate-700 flex items-center justify-center">
              <AlertTriangle size={24} className="text-slate-500" />
            </div>
            <p className="text-sm font-bold text-slate-700 dark:text-slate-200">Maximum Attempts Reached</p>
            <p className="text-xs text-slate-500 text-center">
              You have used all {maxAttempts} attempt(s) for this assessment.
              {isPending
                ? ' Your latest submission is currently awaiting trainer review.'
                : ' Please contact your trainer for further guidance.'}
            </p>
          </div>
        ) : isPending ? (
          /* Last attempt is pending review — can't retake until reviewed */
          <div className="flex flex-col items-center gap-3 p-5 bg-blue-50 dark:bg-blue-900/10 rounded-2xl border-2 border-blue-200 dark:border-blue-800">
            <div className="w-12 h-12 rounded-full bg-blue-100 dark:bg-blue-900/30 flex items-center justify-center">
              <Clock size={24} className="text-blue-500" />
            </div>
            <p className="text-sm font-bold text-blue-700 dark:text-blue-300">Awaiting Trainer Review</p>
            <p className="text-xs text-blue-600 dark:text-blue-400 text-center">
              Your previous submission is being reviewed. You can retake the assessment once the trainer has graded your responses.
            </p>
          </div>
        ) : (
          /* Attempts remaining — show start/retake button */
          <button onClick={onStart} className="btn-primary w-full py-3 text-base">
            {lastAttempt ? 'Retake Assessment' : 'Start Assessment'} <ChevronRight size={18} />
          </button>
        )}
      </div>
    </div>
  );
};


// ── Confirmation modal ────────────────────────────────────────────────────────
const ConfirmModal = ({ answered, total, onConfirm, onCancel }) => (
  <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm modal-backdrop">
    <div className="bg-white dark:bg-[#1A1D27] rounded-2xl p-6 max-w-sm w-full shadow-2xl modal-content space-y-4">
      <div className="flex justify-between items-start">
        <h3 className="text-lg font-bold text-[#1A1A2E] dark:text-slate-100">Submit Assessment?</h3>
        <button onClick={onCancel} className="text-[#6B7280] hover:text-slate-800 dark:hover:text-white">
          <X size={20} />
        </button>
      </div>
      <div className={`flex items-start gap-3 p-3 rounded-xl ${answered < total ? 'bg-amber-50 dark:bg-amber-900/20' : 'bg-emerald-50 dark:bg-emerald-900/20'}`}>
        {answered < total
          ? <AlertCircle size={18} className="text-amber-500 shrink-0 mt-0.5" />
          : <CheckCircle2 size={18} className="text-[#00C896] shrink-0 mt-0.5" />
        }
        <p className="text-sm text-[#1A1A2E] dark:text-slate-200">
          {answered < total
            ? `You have only answered ${answered} of ${total} questions. ${total - answered} will be marked wrong.`
            : `All ${total} questions answered. Ready to submit!`
          }
        </p>
      </div>
      <div className="flex gap-3">
        <button onClick={onCancel} className="btn-secondary flex-1">Back</button>
        <button onClick={onConfirm} className="btn-primary flex-1">Confirm Submit</button>
      </div>
    </div>
  </div>
);

// ── Results screen ────────────────────────────────────────────────────────────
const ResultsScreen = ({ result, assessment, navigate, id }) => {
  const isPending = result.status === 'pending';
  const passed = result.score >= 80;

  const totalMarks   = result.total_marks   ?? null;
  const obtainedMarks = isPending
    ? (result.obtained_marks ?? null)    // MCQ-only on first submit
    : (result.obtained_marks ?? null);   // Final after trainer grades

  const displayScore  = Math.round(result.mcq_score ?? result.score);
  const finalPercent  = Math.round(result.score);

  const marksLabel = totalMarks !== null && obtainedMarks !== null
    ? `${Math.round(obtainedMarks)}/${Math.round(totalMarks)}`
    : null;

  const timeTaken = result.time_taken_seconds
    ? `${Math.floor(result.time_taken_seconds / 60)}m ${result.time_taken_seconds % 60}s`
    : 'N/A';

  return (
    <div className="max-w-lg mx-auto py-8 space-y-5 animate-[scale-in_0.4s_ease]">
      {/* Score circle */}
      <div className="card text-center flex flex-col items-center">
        {isPending ? (
          <div className="w-24 h-24 rounded-full bg-blue-100 dark:bg-blue-900/30 flex items-center justify-center text-blue-500 mb-2">
            <Clock size={40} />
          </div>
        ) : (
          <div className={`w-36 h-36 rounded-full mx-auto flex flex-col items-center justify-center text-white
            ${passed ? 'bg-gradient-to-br from-[#00C896] to-emerald-600' : 'bg-gradient-to-br from-[#FF4444] to-red-700'}
            shadow-2xl ${passed ? 'shadow-emerald-200 dark:shadow-emerald-900/30' : 'shadow-red-200 dark:shadow-red-900/30'}`}>
            {marksLabel && (
              <span className="text-2xl font-black leading-tight">{marksLabel}</span>
            )}
            <span className={`font-black leading-tight ${marksLabel ? 'text-lg' : 'text-4xl'}`}>
              {finalPercent}%
            </span>
          </div>
        )}

        <h2 className="text-2xl font-bold mt-5 text-[#1A1A2E] dark:text-slate-100">
          {isPending ? 'Submission Received' : passed ? 'Passed! 🎉' : 'Not Passed'}
        </h2>
        <p className="text-[#6B7280] text-sm mt-1 max-w-sm mx-auto">
          {isPending
            ? 'Your answers are sent. Your score will be revealed after a trainer reviews your descriptive responses.'
            : passed
              ? 'Great job! You have successfully passed the assessment.'
              : 'Review the material and try again.'}
        </p>
      </div>

      {/* Stats grid */}
      <div className={`card grid gap-4 text-center ${isPending ? 'grid-cols-2 sm:grid-cols-4' : 'grid-cols-2 sm:grid-cols-4'}`}>
        {!isPending && (
          <>
            <div>
              <p className={`text-xl font-bold ${passed ? 'text-[#00C896]' : 'text-[#FF4444]'}`}>{marksLabel ?? `${finalPercent}%`}</p>
              <p className="label-text mt-1">Marks Scored</p>
            </div>
            <div>
              <p className={`text-xl font-bold ${passed ? 'text-[#00C896]' : 'text-[#FF4444]'}`}>{finalPercent}%</p>
              <p className="label-text mt-1">Percentage</p>
            </div>
          </>
        )}
        {isPending && (
          <>
            <div>
              <p className="text-xl font-bold text-[#1877F2]">{result.answered_count || 0}</p>
              <p className="label-text mt-1">Answered</p>
            </div>
            <div>
              <p className="text-xl font-bold text-[#1877F2]">{result.not_attended_count || 0}</p>
              <p className="label-text mt-1">Skipped</p>
            </div>
          </>
        )}
        <div>
          <p className="text-xl font-bold text-[#1877F2]">{timeTaken}</p>
          <p className="label-text mt-1">Time Taken</p>
        </div>
        <div>
          <p className={`text-xl font-bold ${isPending ? 'text-blue-500' : passed ? 'text-[#00C896]' : 'text-[#FF4444]'}`}>
            {isPending ? 'Pending' : passed ? 'Passed' : 'Failed'}
          </p>
          <p className="label-text mt-1">Result</p>
        </div>
      </div>

      {/* Status info */}
      <div className={`flex items-start gap-3 p-4 rounded-xl border
        ${isPending
          ? 'bg-blue-50 border-blue-100 dark:bg-blue-900/10 dark:border-blue-800'
          : passed
            ? 'bg-emerald-50 border-emerald-100 dark:bg-emerald-900/10 dark:border-emerald-800'
            : 'bg-amber-50 border-amber-100 dark:bg-amber-900/10 dark:border-amber-800'}`}>
        {isPending ? <Clock size={18} className="shrink-0 mt-0.5 text-blue-500" /> : passed ? <CheckCircle2 size={18} className="shrink-0 mt-0.5 text-[#00C896]" /> : <AlertCircle size={18} className="shrink-0 mt-0.5 text-amber-500" />}
        <div>
          <p className={`text-sm font-semibold ${isPending ? 'text-blue-800 dark:text-blue-300' : passed ? 'text-emerald-800 dark:text-emerald-300' : 'text-amber-800 dark:text-amber-300'}`}>
            {isPending ? 'Awaiting Trainer Review' : passed ? 'Assessment Completed' : 'Review & Retry Recommended'}
          </p>
          <p className="text-xs text-[#6B7280] mt-0.5">
            {isPending
              ? 'A trainer will review your descriptive answers to determine your final score.'
              : passed
                ? 'You have successfully completed this module.'
                : 'Go back and review the course material.'}
          </p>
        </div>
      </div>

      {/* Actions */}
      <div className="flex gap-3">
        {(!passed && !isPending) && (
          <button onClick={() => navigate(`/user/course/${id}`)} className="btn-secondary flex-1">
            <BookOpen size={16} /> Review Material
          </button>
        )}
        <button onClick={() => navigate('/user/dashboard')} className="btn-primary flex-1">
          <ChevronLeft size={16} /> Back to Dashboard
        </button>
      </div>
    </div>
  );
};

// ── Main Quiz Component ───────────────────────────────────────────────────────
const AssessmentQuiz = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const { showToast } = useToast();

  const [phase, setPhase] = useState('pre'); // 'pre' | 'quiz' | 'results'
  const [assessment, setAssessment]   = useState(null);
  const [questions, setQuestions]     = useState([]);
  const [answers, setAnswers]         = useState({});
  const [currentQ, setCurrentQ]       = useState(0);
  const [timeLeft, setTimeLeft]       = useState(300);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [result, setResult]           = useState(null);
  const [loading, setLoading]         = useState(true);
  const [error, setError]             = useState(null);
  const [showConfirm, setShowConfirm] = useState(false);
  const [startTime, setStartTime]     = useState(null);
  const [attempts, setAttempts]       = useState([]);
  const [showTimeWarning, setShowTimeWarning] = useState(false);
  
  // Anti-cheating state
  const [tabViolations, setTabViolations] = useState(0);
  const [showWarningModal, setShowWarningModal] = useState(false);
  
  const timerRef = useRef(null);
  // Ref to hold latest state for visibility handler without causing re-renders
  const stateRef = useRef({ answers, startTime, assessment });
  
  useEffect(() => {
    stateRef.current = { answers, startTime, assessment };
  }, [answers, startTime, assessment]);

  useEffect(() => {
    const fetchData = async () => {
      try {
        const r1 = await api.get(`/assessments/${id}`);
        const data = r1.data;
        if (data) {
          setAssessment(data);
          setQuestions(data.questions || []);
          if (data.duration_minutes) setTimeLeft(data.duration_minutes * 60);

          try {
            const r2 = await api.get(`/assessments/my-attempts/${data.id}`);
            setAttempts(r2.data || []);
          } catch (e) {
            console.error('Failed to fetch attempts', e);
            setAttempts([]);
          }
        } else {
          setError('No assessment found.');
        }
      } catch (err) {
        const msg = err.response?.status === 404
          ? 'No assessment set up for this module yet. Contact your administrator.'
          : 'Failed to load assessment. Please try again.';
        setError(msg);
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, [id]);

  // Countdown timer (runs only during quiz phase)
  useEffect(() => {
    if (phase !== 'quiz') return;
    if (timeLeft <= 0) { handleSubmit(true); return; }
    // Trigger 5-minute warning exactly once
    if (timeLeft === 300 && !showTimeWarning) {
      setShowTimeWarning(true);
    }
    timerRef.current = setTimeout(() => setTimeLeft(t => t - 1), 1000);
    return () => clearTimeout(timerRef.current);
  }, [timeLeft, phase]);

  // Anti-cheating visibility change listener
  useEffect(() => {
    const handleVisibilityChange = () => {
      // Only count violations when actively taking the quiz
      if (document.hidden && phase === 'quiz' && !isSubmitting) {
        setTabViolations(prev => prev + 1);
      }
    };
    document.addEventListener("visibilitychange", handleVisibilityChange);
    return () => document.removeEventListener("visibilitychange", handleVisibilityChange);
  }, [phase, isSubmitting]);

  // Anti-cheating violation handler
  useEffect(() => {
    if (tabViolations > 0 && tabViolations < 3) {
       setShowWarningModal(true);
    } else if (tabViolations >= 3) {
       setShowWarningModal(false);
       if (!isSubmitting && phase === 'quiz') {
         showToast({ type: 'error', message: 'Assessment automatically submitted due to repeated tab switching.' });
         handleSubmit(true);
       }
    }
  }, [tabViolations]);

  const startQuiz = () => {
    setPhase('quiz');
    setStartTime(Date.now());
    setTabViolations(0);
    setShowWarningModal(false);
  };

  const handleOptionSelect = (qId, optIdx) => {
    setAnswers(prev => ({ ...prev, [qId]: String.fromCharCode(65 + optIdx) }));
  };

  const handleSubmit = async (forced = false) => {
    if (!forced && !showConfirm) {
      setShowConfirm(true);
      return;
    }
    clearTimeout(timerRef.current);
    setShowConfirm(false);
    setIsSubmitting(true);
    try {
      const timeTaken = startTime ? Math.floor((Date.now() - startTime) / 1000) : 0;
      const res = await api.post('/assessments/submit', {
        assessmentId: assessment.id,
        answers,
        time_taken_seconds: timeTaken,
        question_ids: questions.map(q => q.id),
      });
      setResult(res.data);
      setPhase('results');
      showToast({ type: 'info', message: 'Assessment submitted! Awaiting trainer validation.' });
    } catch (err) {
      showToast({ type: 'error', message: 'Submission failed: ' + (err.response?.data?.message || err.message) });
    } finally {
      setIsSubmitting(false);
    }
  };

  const formatTime = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
  const answeredCount = Object.values(answers).filter(v => v !== undefined && String(v).trim() !== '').length;
  const totalQ        = questions.length;
  const progressPct   = totalQ > 0 ? Math.round((answeredCount / totalQ) * 100) : 0;

  // Timer color
  const timerColors = timeLeft > 120 ? ['#00C896', '#00C896']
    : timeLeft > 60  ? ['#FF6B35', '#FF6B35']
    : ['#FF4444', '#FF4444'];

  if (loading) return <PageLoader />;

  if (error) return (
    <div className="max-w-md mx-auto py-16 flex flex-col items-center gap-5 text-center">
      <div className="w-20 h-20 rounded-full bg-amber-100 dark:bg-amber-900/20 flex items-center justify-center">
        <AlertTriangle size={40} className="text-amber-500" />
      </div>
      <div>
        <h2 className="text-xl font-bold text-[#1A1A2E] dark:text-slate-100 mb-2">Assessment Not Available</h2>
        <p className="text-[#6B7280] text-sm">{error}</p>
      </div>
      <button onClick={() => navigate('/user/dashboard')} className="btn-primary">
        <ChevronLeft size={16} /> Back to Dashboard
      </button>
    </div>
  );

  if (phase === 'pre') {
    const maxAttempts = assessment?.max_attempts || 3;
    const nextAttempt = Math.min(attempts.length + 1, maxAttempts); // ← cap so never exceeds max
    return (
      <PreQuizScreen
        assessment={assessment}
        questions={questions}
        attemptInfo={{ attempt: nextAttempt, max: maxAttempts }}
        attempts={attempts}
        onStart={startQuiz}
      />
    );
  }

  if (phase === 'results') return (
    <ResultsScreen result={result} assessment={assessment} navigate={navigate} id={id} />
  );

  const q = questions[currentQ];

  return (
    <div className="max-w-3xl mx-auto space-y-4">
      {/* ── 5-Minute Warning Modal ── */}
      {showTimeWarning && (
        <div className="fixed inset-0 z-[110] flex items-center justify-center p-4 bg-orange-900/40 backdrop-blur-md">
          <div className="bg-white dark:bg-[#1A1D27] rounded-3xl p-8 max-w-sm w-full shadow-2xl space-y-5 text-center border-4 border-orange-400 animate-[scale-in_0.3s_ease]">
            <div className="w-20 h-20 rounded-full bg-orange-100 dark:bg-orange-900/30 flex items-center justify-center mx-auto text-orange-500">
              <Clock size={40} />
            </div>
            <h2 className="text-2xl font-black text-[#1A1A2E] dark:text-slate-100">5 Minutes Remaining!</h2>
            <p className="text-slate-600 dark:text-slate-300 font-medium">
              Your assessment time is almost up. Save your answers now before time runs out.
            </p>
            <div className="bg-orange-50 dark:bg-orange-900/20 p-3 rounded-xl text-orange-700 dark:text-orange-300 font-bold border border-orange-200 dark:border-orange-800 text-sm">
              ⚠️ Unanswered questions will be counted as skipped on auto-submit.
            </div>
            <button
              onClick={() => { setShowTimeWarning(false); handleSubmit(true); }}
              className="btn-primary w-full py-4 bg-orange-500 hover:bg-orange-600 border-orange-500 text-lg font-bold"
            >
              💾 Save Assessment Now
            </button>
          </div>
        </div>
      )}

      {/* ── Anti-Cheating Warning Modal ── */}
      {showWarningModal && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-red-900/40 backdrop-blur-md">
          <div className="bg-white dark:bg-[#1A1D27] rounded-3xl p-8 max-w-md w-full shadow-2xl space-y-5 text-center border-4 border-red-500 animate-[scale-in_0.3s_ease]">
            <div className="w-20 h-20 rounded-full bg-red-100 dark:bg-red-900/30 flex items-center justify-center mx-auto text-red-500 mb-2">
              <AlertTriangle size={40} />
            </div>
            <h2 className="text-2xl font-black text-[#1A1A2E] dark:text-slate-100">Tab Switch Detected!</h2>
            <p className="text-slate-600 dark:text-slate-300 font-medium">
              You are not allowed to leave this page or switch tabs during the assessment.
            </p>
            <div className="bg-red-50 dark:bg-red-900/20 p-4 rounded-xl text-red-700 dark:text-red-300 font-black border border-red-200 dark:border-red-800 text-lg">
              Warning {tabViolations} of 2
            </div>
            <p className="text-sm text-red-600 dark:text-red-400 font-bold mt-2">
              If you leave this tab {3 - tabViolations} more time(s), your assessment will be automatically submitted with your current answers.
            </p>
            <button 
              onClick={() => setShowWarningModal(false)}
              className="btn-primary w-full py-4 bg-red-500 hover:bg-red-600 border-red-500 mt-4 text-lg"
            >
              I Understand — Return to Quiz
            </button>
          </div>
        </div>
      )}

      {showConfirm && (
        <ConfirmModal
          answered={answeredCount}
          total={totalQ}
          onConfirm={() => handleSubmit(true)}
          onCancel={() => setShowConfirm(false)}
        />
      )}

      {/* ── Top Bar ── */}
      <div className="sticky top-0 z-20 bg-[#F5F7FA] dark:bg-[#0F1117] py-3">
        <div className="flex items-center justify-between gap-4">
          {/* Left: Q counter */}
          <div>
            <p className="text-xs text-[#6B7280] font-medium">Question {currentQ + 1} of {totalQ}</p>
            <p className="text-sm font-semibold text-[#1A1A2E] dark:text-slate-100 truncate max-w-[200px]">
              {assessment?.title || assessment?.course_title}
            </p>
          </div>

          {/* Center: Assessment name (hidden on mobile) */}
          <div className="hidden sm:block text-center">
            <p className="text-xs text-[#6B7280] uppercase tracking-wider">{assessment?.course_title}</p>
          </div>

          {/* Right: Countdown timer */}
          <div className="shrink-0">
            <CountdownCircleTimer
              isPlaying
              duration={assessment?.duration_minutes * 60 || 300}
              initialRemainingTime={timeLeft}
              colors={timerColors}
              colorsTime={[120, 60]}
              size={64}
              strokeWidth={5}
              trailColor="#E5E7EB"
              onComplete={() => handleSubmit(true)}
            >
              {({ remainingTime }) => (
                <span className={`text-xs font-bold ${remainingTime < 60 ? 'text-[#FF4444]' : remainingTime < 120 ? 'text-[#FF6B35]' : 'text-[#00C896]'}`}>
                  {formatTime(remainingTime)}
                </span>
              )}
            </CountdownCircleTimer>
          </div>
        </div>

        {/* Progress bar */}
        <div className="mt-2 h-1.5 w-full bg-[#E5E7EB] dark:bg-slate-700 rounded-full overflow-hidden">
          <div className="h-full bg-[#1877F2] rounded-full transition-all duration-300"
            style={{ width: `${((currentQ + 1) / totalQ) * 100}%` }} />
        </div>
      </div>

      {/* ── Question Card ── */}
      <div className="card">
        <div className="flex items-start gap-3 mb-5">
          <div className="w-8 h-8 rounded-lg bg-[#1877F2] text-white flex items-center justify-center font-bold text-sm shrink-0">
            {currentQ + 1}
          </div>
          <h3 className="text-base font-bold text-[#1A1A2E] dark:text-slate-100 leading-snug">{q?.question_text}</h3>
        </div>

        <div className="space-y-2.5">
          {q?.type === 'descriptive' ? (
            <textarea
              className="w-full p-4 rounded-xl border-2 border-[#E5E7EB] dark:border-slate-700 bg-white dark:bg-slate-800 text-[#1A1A2E] dark:text-slate-200 focus:border-[#1877F2] focus:ring-4 focus:ring-blue-100 outline-none min-h-[160px] resize-y"
              placeholder="Type your answer here..."
              value={answers[q.id] || ''}
              onChange={(e) => setAnswers(prev => ({ ...prev, [q.id]: e.target.value }))}
            />
          ) : (
            (q?.options || []).map((opt, oi) => {
              const letter = String.fromCharCode(65 + oi);
              const selected = answers[q.id] === letter;
              return (
                <button
                  key={oi}
                  onClick={() => handleOptionSelect(q.id, oi)}
                  className={`w-full text-left p-4 rounded-xl border-2 transition-all flex items-center gap-4
                    ${selected
                      ? 'border-[#1877F2] bg-[#1877F2] text-white'
                      : 'border-[#E5E7EB] dark:border-slate-700 bg-white dark:bg-slate-800 text-[#1A1A2E] dark:text-slate-200 hover:border-[#1877F2] hover:bg-blue-50 dark:hover:bg-blue-900/10'
                    }`}
                >
                  <span className={`w-7 h-7 rounded-full border-2 flex items-center justify-center text-xs font-bold shrink-0
                    ${selected ? 'border-white bg-white/20 text-white' : 'border-[#E5E7EB] dark:border-slate-600 text-[#6B7280]'}`}>
                    {letter}
                  </span>
                  <span className="text-sm font-medium">{opt}</span>
                </button>
              );
            })
          )}
        </div>
      </div>

      {/* ── Bottom Navigation ── */}
      <div className="flex items-center justify-between gap-4 pb-4">
        {/* Previous button */}
        <button
          onClick={() => setCurrentQ(q => Math.max(0, q - 1))}
          disabled={currentQ === 0}
          className="btn-secondary disabled:opacity-40 disabled:cursor-not-allowed"
        >
          <ChevronLeft size={16} /> Previous
        </button>

        {/* Question dots */}
        <div className="flex flex-wrap justify-center gap-1.5 max-w-xs">
          {questions.map((qItem, idx) => {
            const ans = answers[qItem.id];
            const isAnswered = ans !== undefined && String(ans).trim() !== '';
            const isCurrent  = idx === currentQ;
            return (
              <button
                key={idx}
                onClick={() => setCurrentQ(idx)}
                title={`Question ${idx + 1}`}
                className={`w-6 h-6 rounded-full text-[9px] font-bold transition-all border
                  ${isCurrent ? 'bg-[#1877F2] text-white border-[#1877F2]'
                    : isAnswered ? 'bg-[#1877F2]/20 text-[#1877F2] border-[#1877F2]/30'
                    : 'bg-[#F5F7FA] dark:bg-slate-700 text-[#6B7280] border-[#E5E7EB] dark:border-slate-600'}`}
              >
                {idx + 1}
              </button>
            );
          })}
        </div>

        {/* Next / Submit button */}
        {currentQ < totalQ - 1 ? (
          <button onClick={() => setCurrentQ(q => q + 1)} className="btn-primary">
            Next <ChevronRight size={16} />
          </button>
        ) : (
          <button
            onClick={() => setShowConfirm(true)}
            disabled={isSubmitting}
            className="btn-primary bg-[#00C896] hover:bg-emerald-600 border-[#00C896]"
          >
            {isSubmitting ? <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" /> : <CheckCircle2 size={16} />}
            Submit
          </button>
        )}
      </div>

      {/* Answered progress */}
      <p className="text-center text-xs text-[#6B7280] pb-2">
        {answeredCount} of {totalQ} answered ({progressPct}% complete)
      </p>
    </div>
  );
};

export default AssessmentQuiz;
