import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import api from '../../api/api';
import { useToast } from '../../context/ToastContext';
import { ChevronLeft, CheckCircle2, XCircle, User, BookOpen, Clock, TrendingUp, Hourglass } from 'lucide-react';
import { ButtonSpinner, PageLoader } from '../../components/SkeletonLoader';

const ReviewAssessment = () => {
  const { id }     = useParams();
  const navigate   = useNavigate();
  const { showToast } = useToast();

  const [submission, setSubmission] = useState(null);
  const [loading, setLoading]       = useState(true);
  const [feedback, setFeedback]     = useState('');
  const [saving, setSaving]         = useState(null); // 'approved' | 'rejected' | null
  const [descriptiveScores, setDescriptiveScores] = useState({});

  useEffect(() => {
    api.get(`/assessments/submission/${id}`)
      .then(r => { setSubmission(r.data); })
      .catch(err => {
        showToast({ type: 'error', message: 'Failed to load submission' });
        navigate('/trainer/dashboard');
      })
      .finally(() => setLoading(false));
  }, [id]);

  const handleValidate = async (status) => {
    if (!feedback.trim()) {
      showToast({ type: 'error', message: 'Please provide feedback before submitting' });
      return;
    }

    if (status === 'approved') {
      const hasUnscored = submission?.questions?.some(q => q.type === 'descriptive' && (descriptiveScores[q.id] === undefined || descriptiveScores[q.id] === ''));
      if (hasUnscored) {
        showToast({ type: 'error', message: 'Please score all descriptive questions before approving' });
        return;
      }
    }

    setSaving(status);
    try {
      await api.put(`/assessments/validate/${id}`, { status, feedback, descriptive_scores: descriptiveScores });
      showToast({
        type: status === 'approved' ? 'success' : 'error',
        message: `Submission ${status === 'approved' ? 'approved' : 'rejected'} successfully!`
      });
      navigate('/trainer/dashboard');
    } catch (err) {
      showToast({ type: 'error', message: err.response?.data?.message || 'Failed to submit review' });
      setSaving(null);
    }
  };

  const scoreNum = parseFloat(submission?.score || 0);
  const passed   = scoreNum >= 80;
  const scoreRingColor = scoreNum >= 80 ? '#00C896' : scoreNum >= 60 ? '#FF6B35' : '#FF4444';

  // ── Time helpers ─────────────────────────────────────────────────────────────
  const allowedSec   = (submission?.duration_minutes || 0) * 60;
  const takenSec     = submission?.time_taken_seconds ?? null;
  const savedSec     = takenSec !== null && allowedSec > 0 ? Math.max(0, allowedSec - takenSec) : null;
  const usedPct      = takenSec !== null && allowedSec > 0 ? Math.min(100, Math.round((takenSec / allowedSec) * 100)) : null;

  const fmtTime = (sec) => {
    if (sec === null || sec === undefined) return 'N/A';
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return m > 0 ? `${m}m ${s}s` : `${s}s`;
  };

  if (loading) return <PageLoader />;
  if (!submission) return null;

  let answers = {};
  if (typeof submission.answers === 'string') {
    try { answers = JSON.parse(submission.answers); } catch(e) {}
  } else {
    answers = submission.answers || {};
  }
  const questions = submission.questions || [];

  return (
    <div className="max-w-5xl mx-auto space-y-5">
      {/* Back nav */}
      <button onClick={() => navigate('/trainer/dashboard')}
        className="flex items-center gap-2 text-[#6B7280] hover:text-[#1A1A2E] dark:hover:text-white text-sm font-medium transition-colors">
        <ChevronLeft size={16} /> Back to Queue
      </button>

      <div className="grid grid-cols-1 lg:grid-cols-[1fr_360px] gap-5">

        {/* ── Left: Questions + Feedback ── */}
        <div className="space-y-4">
          <div className="card">
            <h2 className="section-title mb-4">Question Review</h2>
            {questions.length === 0 ? (
              <p className="text-[#6B7280] text-sm text-center py-8">No question breakdown available for this submission</p>
            ) : (
              <div className="space-y-4">
                {questions.map((q, idx) => {
                  const userAnswer    = answers[q.id] || answers[String(q.id)];
                  const correctAnswer = q.correct_answer;
                  const isCorrect     = userAnswer === correctAnswer;
                  return (
                    <div key={q.id} className={`rounded-xl border-2 p-4 ${isCorrect ? 'border-emerald-200 dark:border-emerald-800' : 'border-red-200 dark:border-red-900'}`}>
                      <div className="flex items-start gap-3 mb-3">
                        <span className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold text-white shrink-0
                          ${isCorrect ? 'bg-[#00C896]' : 'bg-[#FF4444]'}`}>
                          {idx + 1}
                        </span>
                        <p className="text-sm font-semibold text-[#1A1A2E] dark:text-slate-100">{q.question_text}</p>
                      </div>
                      <div className="space-y-2 pl-10">
                        {q.type === 'descriptive' ? (
                          <div className="space-y-3">
                            <div className="p-3 bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 rounded-lg text-sm text-[#1A1A2E] dark:text-slate-200 whitespace-pre-wrap">
                              {userAnswer || <span className="text-[#6B7280] italic">No answer provided</span>}
                            </div>
                            <div className="flex items-center gap-3">
                              <label className="text-sm font-semibold text-[#1A1A2E] dark:text-slate-200">Score:</label>
                              <div className="flex items-center gap-2">
                                <input
                                  type="number"
                                  min="0"
                                  max={q.marks}
                                  step="0.5"
                                  value={descriptiveScores[q.id] ?? ''}
                                  onChange={(e) => setDescriptiveScores(prev => ({ ...prev, [q.id]: e.target.value }))}
                                  className="w-20 p-1.5 text-center text-sm font-bold border-2 border-[#E5E7EB] dark:border-slate-700 rounded-lg focus:border-[#1877F2] outline-none bg-white dark:bg-[#1A1D27] text-[#1A1A2E] dark:text-white"
                                  placeholder="0"
                                />
                                <span className="text-sm font-bold text-[#6B7280]">/ {q.marks}</span>
                              </div>
                            </div>
                          </div>
                        ) : (
                          (q.options || []).map((opt, oi) => {
                            const letter = String.fromCharCode(65 + oi);
                            const isUser    = userAnswer === letter;
                            const isCorrectOpt = correctAnswer === letter;
                            return (
                              <div key={oi} className={`flex items-center gap-2 text-sm p-2 rounded-lg
                                ${isCorrectOpt ? 'bg-emerald-50 dark:bg-emerald-900/20 text-emerald-800 dark:text-emerald-300 font-medium'
                                  : isUser && !isCorrectOpt ? 'bg-red-50 dark:bg-red-900/20 text-red-700 dark:text-red-300 font-medium'
                                  : 'text-[#6B7280]'}`}>
                                <span className={`w-5 h-5 rounded-full border text-[10px] font-bold flex items-center justify-center shrink-0
                                  ${isCorrectOpt ? 'border-emerald-500 bg-[#00C896] text-white'
                                    : isUser && !isCorrectOpt ? 'border-red-500 bg-[#FF4444] text-white'
                                    : 'border-slate-200 dark:border-slate-600'}`}>
                                  {letter}
                                </span>
                                <span>{opt}</span>
                                
                                {/* Labels for indicating correct and user-selected answers */}
                                {isCorrectOpt && !isUser && <span className="ml-auto text-[10px] font-bold text-[#00C896]">✓ CORRECT ANSWER</span>}
                                {isCorrectOpt && isUser && <span className="ml-auto text-[10px] font-bold text-[#00C896]">✓ YOUR ANSWER (CORRECT)</span>}
                                {isUser && !isCorrectOpt && <span className="ml-auto text-[10px] font-bold text-[#FF4444]">✗ YOUR ANSWER (INCORRECT)</span>}
                              </div>
                            );
                          })
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Feedback & Marks Breakdown */}
          <div className="card space-y-6">
            
            {/* Dynamic live score calculation with subject breakdown */}
            {(() => {
               // Only consider questions the learner actually answered
               const answeredIds = new Set(Object.keys(answers).map(Number));
               const answeredQuestions = questions.filter(q => answeredIds.has(q.id));

               const mcqObtained = answeredQuestions
                 .filter(q => q.type === 'mcq')
                 .reduce((acc, q) => acc + (answers[q.id] === q.correct_answer ? (q.marks || 1) : 0), 0);
               const mcqTotal = answeredQuestions.filter(q => q.type === 'mcq').reduce((acc, q) => acc + (q.marks || 1), 0);

               const descTotal = answeredQuestions.filter(q => q.type === 'descriptive').reduce((acc, q) => acc + (q.marks || 1), 0);
               const descObtained = answeredQuestions.filter(q => q.type === 'descriptive')
                  .reduce((acc, q) => acc + (parseFloat(descriptiveScores[q.id]) || 0), 0);

               const totalPossible = mcqTotal + descTotal;
               const finalObtained = mcqObtained + descObtained;
               const isFullyGraded = answeredQuestions.filter(q => q.type === 'descriptive').every(q => descriptiveScores[q.id] !== undefined && descriptiveScores[q.id] !== '');
               const isPassedPreview = totalPossible > 0 && (finalObtained / totalPossible) * 100 >= 80;

               // ── Build per-subject breakdown ──────────────────────────────
               const subjectMap = {};
               answeredQuestions.forEach(q => {
                 const subj = (q.subject && q.subject.trim()) || null;
                 if (!subj) return; // skip ungrouped questions
                 if (!subjectMap[subj]) subjectMap[subj] = { obtained: 0, total: 0 };
                 subjectMap[subj].total += (q.marks || 1);
                 if (q.type === 'mcq') {
                   if (answers[q.id] === q.correct_answer) subjectMap[subj].obtained += (q.marks || 1);
                 } else {
                   subjectMap[subj].obtained += (parseFloat(descriptiveScores[q.id]) || 0);
                 }
               });
               const subjectRows = Object.entries(subjectMap);
               const hasSubjects = subjectRows.length > 0;

               return (
                 <div className="bg-slate-50 rounded-xl p-5 border border-slate-200 text-left">
                    <p className="section-title mb-4 flex items-center justify-between">
                      Final Score Breakdown
                      <div className={`inline-block px-3 py-1 rounded-full text-[11px] font-bold ${
                          !isFullyGraded ? 'bg-amber-100 text-amber-700'
                          : isPassedPreview ? 'bg-emerald-100 text-emerald-700'
                          : 'bg-red-100 text-red-700'
                       }`}>
                         {!isFullyGraded ? '⏳ Pending Grading' : isPassedPreview ? '🎉 Will Pass' : '✗ Will Fail'}
                       </div>
                    </p>

                    {/* MCQ / Descriptive row */}
                    <div className="grid grid-cols-2 gap-6 pb-4 border-b border-slate-200">
                      <div>
                        <p className="text-xs font-bold text-slate-500 uppercase tracking-widest mb-1">Auto-Graded MCQ</p>
                        <p className="text-xl font-bold text-slate-800">{mcqObtained} <span className="text-sm text-slate-400">/ {mcqTotal}</span></p>
                      </div>
                      <div>
                        <p className="text-xs font-bold text-slate-500 uppercase tracking-widest mb-1">Trainer Graded</p>
                        <p className={`text-xl font-bold ${isFullyGraded ? 'text-slate-800' : 'text-amber-500'}`}>
                          {descObtained} <span className="text-sm text-slate-400">/ {descTotal}</span>
                        </p>
                      </div>
                    </div>

                    {/* Per-subject breakdown table */}
                    {hasSubjects && (
                      <div className="mt-4 pb-4 border-b border-slate-200">
                        <p className="text-xs font-bold text-slate-500 uppercase tracking-widest mb-3">Subject-wise Score</p>
                        <div className="overflow-hidden rounded-lg border border-slate-200">
                          <table className="w-full text-sm">
                            <thead>
                              <tr className="bg-slate-100 dark:bg-slate-800">
                                <th className="text-left px-3 py-2 text-[10px] font-bold text-slate-500 uppercase tracking-wider">Subject</th>
                                <th className="text-center px-3 py-2 text-[10px] font-bold text-slate-500 uppercase tracking-wider">Max. Score</th>
                                <th className="text-center px-3 py-2 text-[10px] font-bold text-slate-500 uppercase tracking-wider">Score Obtained</th>
                                <th className="text-center px-3 py-2 text-[10px] font-bold text-slate-500 uppercase tracking-wider">%</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100">
                              {subjectRows.map(([subj, data]) => {
                                const pct = data.total > 0 ? Math.round((data.obtained / data.total) * 100) : 0;
                                const color = pct >= 80 ? 'text-emerald-600' : pct >= 60 ? 'text-amber-600' : 'text-red-500';
                                return (
                                  <tr key={subj} className="bg-white dark:bg-slate-900/40 hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors">
                                    <td className="px-3 py-2.5">
                                      <span className="inline-flex items-center gap-1.5">
                                        <span className="w-2 h-2 rounded-full bg-indigo-400 shrink-0" />
                                        <span className="font-semibold text-slate-700 dark:text-slate-200">{subj}</span>
                                      </span>
                                    </td>
                                    <td className="px-3 py-2.5 text-center text-slate-500">{data.total}</td>
                                    <td className="px-3 py-2.5 text-center font-bold text-slate-800 dark:text-slate-100">{data.obtained}</td>
                                    <td className={`px-3 py-2.5 text-center font-black text-sm ${color}`}>{pct}%</td>
                                  </tr>
                                );
                              })}
                              {/* Overall row */}
                              <tr className="bg-slate-50 dark:bg-slate-800/60 border-t-2 border-slate-200">
                                <td className="px-3 py-2.5 font-black text-slate-800 dark:text-slate-100 text-xs uppercase tracking-wider">Overall</td>
                                <td className="px-3 py-2.5 text-center font-bold text-slate-600">{totalPossible}</td>
                                <td className="px-3 py-2.5 text-center font-black text-slate-800 dark:text-slate-100">{finalObtained}</td>
                                <td className={`px-3 py-2.5 text-center font-black text-sm ${isFullyGraded ? (isPassedPreview ? 'text-emerald-600' : 'text-red-500') : 'text-slate-400'}`}>
                                  {totalPossible > 0 ? `${Math.round((finalObtained / totalPossible) * 100)}%` : 'N/A'}
                                </td>
                              </tr>
                            </tbody>
                          </table>
                        </div>
                      </div>
                    )}

                    {/* Grand total */}
                    <div className="pt-4 flex justify-between items-end">
                      <div>
                        <p className="text-xs font-bold text-slate-500 uppercase tracking-widest mb-1">Calculated Total</p>
                        <p className={`text-3xl font-black ${isFullyGraded ? (isPassedPreview ? 'text-[#00C896]' : 'text-[#FF4444]') : 'text-slate-400'}`}>
                          {finalObtained} <span className="text-lg font-bold text-slate-400">/ {totalPossible}</span>
                        </p>
                      </div>
                    </div>
                 </div>
               );
            })()}

            <div>
              <h3 className="section-title mb-3">Trainer Feedback <span className="text-[#FF4444] text-sm">*required</span></h3>
              <textarea
                className="input-field h-28 resize-none mb-4"
                placeholder="Provide detailed feedback for this learner… This will be visible to them."
                value={feedback}
                onChange={e => setFeedback(e.target.value)}
              />
              <div className="flex gap-3">
                <button
                  onClick={() => handleValidate('rejected')}
                  disabled={!!saving}
                  className="btn-danger flex-1"
                >
                  {saving === 'rejected' ? <ButtonSpinner /> : <XCircle size={16} />}
                  Reject Submission
                </button>
                <button
                  onClick={() => handleValidate('approved')}
                  disabled={!!saving}
                  className="btn-success flex-1"
                >
                  {saving === 'approved' ? <ButtonSpinner /> : <CheckCircle2 size={16} />}
                  Approve Submission
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* ── Right: Info Cards ── */}
        <div className="space-y-4">
          {/* Score Circle & Dynamic Breakdown */}
          <div className="card text-center">
            <div className="relative w-36 h-36 mx-auto mb-4">
              <svg className="w-full h-full -rotate-90" viewBox="0 0 100 100">
                <circle cx="50" cy="50" r="42" fill="none" stroke="#E5E7EB" strokeWidth="8" />
                <circle cx="50" cy="50" r="42" fill="none" stroke={scoreRingColor} strokeWidth="8"
                  strokeLinecap="round"
                  strokeDasharray={`${(scoreNum / 100) * 263.9} 263.9`} />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <span className="text-3xl font-black" style={{ color: scoreRingColor }}>
                  {Math.round(scoreNum)}%
                </span>
                <span className="text-[10px] text-[#6B7280] mt-0.5">CURRENT SCORE</span>
              </div>
            </div>
            
            {/* Score Breakdown logic moved to feedback card */}
          </div>

          {/* Learner Info */}
          <div className="card">
            <div className="flex items-center gap-2 mb-3">
              <User size={15} className="text-[#6B7280]" />
              <h4 className="label-text">Learner</h4>
            </div>
            <div className="flex items-center gap-3 mb-3">
              <div className="w-10 h-10 rounded-full bg-[#1877F2] flex items-center justify-center text-white font-bold text-sm shrink-0">
                {submission.user_name?.charAt(0)?.toUpperCase()}
              </div>
              <div>
                <p className="text-sm font-semibold text-[#1A1A2E] dark:text-slate-100">{submission.user_name}</p>
                <p className="text-xs text-[#6B7280]">{submission.user_email}</p>
              </div>
            </div>
            {[
              { label: 'Department', value: submission.department || 'Not Set' },
              { label: 'Submission Date', value: submission.submitted_at ? new Date(submission.submitted_at).toLocaleDateString() : 'N/A' },
            ].map(item => (
              <div key={item.label} className="flex justify-between py-1.5 border-b border-[#E5E7EB] dark:border-slate-700 text-sm last:border-0">
                <span className="text-[#6B7280]">{item.label}</span>
                <span className="font-medium text-[#1A1A2E] dark:text-slate-200">{item.value}</span>
              </div>
            ))}
          </div>

          {/* Time Performance Card */}
          {takenSec !== null && (
            <div className="card">
              <div className="flex items-center gap-2 mb-4">
                <Clock size={15} className="text-[#6B7280]" />
                <h4 className="label-text">Time Performance</h4>
              </div>

              {/* Visual time bar */}
              <div className="mb-4">
                <div className="flex justify-between text-xs font-bold mb-1.5">
                  <span className="text-slate-500">Time Used</span>
                  <span className={usedPct > 90 ? 'text-red-500' : usedPct > 70 ? 'text-amber-500' : 'text-[#00C896]'}>
                    {usedPct}%
                  </span>
                </div>
                <div className="h-3 w-full bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all duration-700 ${
                      usedPct > 90 ? 'bg-red-500' : usedPct > 70 ? 'bg-amber-500' : 'bg-[#00C896]'
                    }`}
                    style={{ width: `${usedPct}%` }}
                  />
                </div>
              </div>

              {[
                { label: 'Start Time',     value: new Date(new Date(submission.submitted_at).getTime() - (takenSec * 1000)).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }), icon: Clock, color: 'text-slate-700 font-semibold' },
                { label: 'End Time',       value: new Date(submission.submitted_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }), icon: Clock, color: 'text-slate-700 font-semibold' },
                { label: 'Time Taken',     value: fmtTime(takenSec),                     icon: Hourglass,       color: usedPct > 90 ? 'text-red-500' : usedPct > 70 ? 'text-amber-500' : 'text-[#00C896]' },
              ].map(item => (
                <div key={item.label} className="flex justify-between items-center py-2 border-b border-[#E5E7EB] dark:border-slate-700 text-sm last:border-0">
                  <span className="flex items-center gap-1.5 text-[#6B7280]">
                    <item.icon size={13} />
                    {item.label}
                  </span>
                  <span className={`font-bold text-[13px] ${item.color}`}>{item.value}</span>
                </div>
              ))}
            </div>
          )}

          {/* Assessment Info */}
          <div className="card">
            <div className="flex items-center gap-2 mb-3">
              <BookOpen size={15} className="text-[#6B7280]" />
              <h4 className="label-text">Assessment</h4>
            </div>
            {[
              { label: 'Title',   value: submission.assessment_title },
              { label: 'Batch',   value: submission.batch_name },
              { label: 'Status',  value: submission.status },
              { label: 'Questions', value: `${questions.length}` },
            ].map(item => (
              <div key={item.label} className="flex justify-between py-1.5 border-b border-[#E5E7EB] dark:border-slate-700 text-sm last:border-0">
                <span className="text-[#6B7280]">{item.label}</span>
                <span className="font-medium text-[#1A1A2E] dark:text-slate-200 text-right capitalize">{item.value || 'N/A'}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};

export default ReviewAssessment;
