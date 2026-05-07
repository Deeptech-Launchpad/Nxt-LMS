import React, { useState, useEffect } from 'react';
import api from '../../api/api';
import { useNavigate } from 'react-router-dom';
import { useToast } from '../../context/ToastContext';
import { useAuth } from '../../context/AuthContext';
import { ClipboardCheck, ChevronRight, CheckCircle2, Clock, Shield, AlertCircle, Filter, RotateCcw } from 'lucide-react';
import { SkeletonCard } from '../../components/SkeletonLoader';

const scoreColor = (s) => {
  const n = parseFloat(s || 0);
  if (n >= 80) return { text: 'text-[#00C896]', badge: 'bg-emerald-100 text-emerald-700' };
  if (n >= 60) return { text: 'text-[#FF6B35]', badge: 'bg-orange-100 text-orange-700' };
  return      { text: 'text-[#FF4444]',  badge: 'bg-red-100 text-red-700' };
};

const timeAgo = (d) => {
  const diff = (Date.now() - new Date(d)) / 1000;
  if (diff < 3600)  return `${Math.floor(diff / 60)}m ago`;
  if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
  return `${Math.floor(diff / 86400)}d ago`;
};

const hoursUntilExpiry = (claimedAt) => {
  if (!claimedAt) return null;
  const hrs = 24 - (Date.now() - new Date(claimedAt).getTime()) / 3600000;
  return Math.max(0, hrs).toFixed(1);
};

const TABS = ['All', 'Pending', 'Approved', 'Rejected'];

const SmeReviewQueue = () => {
  const navigate = useNavigate();
  const { showToast } = useToast();
  const { user } = useAuth();
  const [submissions, setSubmissions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState('Pending');
  const [claiming, setClaiming] = useState(null);

  const fetchQueue = () => {
    setLoading(true);
    api.get('/assessments/sme/queue')
      .then(r => setSubmissions(r.data || []))
      .catch(() => showToast({ type: 'error', message: 'Failed to load submissions' }))
      .finally(() => setLoading(false));
  };

  useEffect(() => { fetchQueue(); }, []);

  const [headerSearch, setHeaderSearch] = useState('');
  const [localSearch, setLocalSearch] = useState('');
  const [selectedDept, setSelectedDept] = useState('All');
  const [expandedRow, setExpandedRow] = useState(null);
  const [subjectData, setSubjectData] = useState({});

  useEffect(() => {
    const handler = (e) => setHeaderSearch(e.detail || '');
    window.addEventListener('lms-search', handler);
    return () => window.removeEventListener('lms-search', handler);
  }, []);

  const handleClaim = async (submissionId) => {
    setClaiming(submissionId);
    try {
      await api.post(`/assessments/submissions/${submissionId}/claim`);
      showToast({ type: 'success', message: 'Submission claimed! You have 24 hours to complete the review.' });
      fetchQueue();
      navigate(`/sme/review/${submissionId}`);
    } catch (err) {
      showToast({ type: 'error', message: err.response?.data?.message || 'Failed to claim submission' });
    } finally {
      setClaiming(null);
    }
  };

  const handleUnclaim = async (submissionId) => {
    if (!window.confirm('Are you sure you want to release this claim? It will be returned to the general queue for other SMEs to review.')) return;
    setClaiming(submissionId);
    try {
      await api.post(`/assessments/submissions/${submissionId}/unclaim`);
      showToast({ type: 'success', message: 'Claim released. Submission is now back in the pending pool.' });
      fetchQueue();
    } catch (err) {
      showToast({ type: 'error', message: err.response?.data?.message || 'Failed to release claim' });
    } finally {
      setClaiming(null);
    }
  };

  const departments = ['All', ...new Set(submissions.map(s => s.department).filter(Boolean))];
  const searchVal = localSearch || headerSearch;

  const filtered = submissions.filter(s => {
    const matchTab = tab === 'All' ? true
      : tab === 'Pending'  ? s.status === 'pending'
      : tab === 'Approved' ? s.status === 'approved'
      : s.status === 'rejected';
    const matchSearch = !searchVal || [s.user_name, s.batch_name, s.assessment_title].join(' ').toLowerCase().includes(searchVal.toLowerCase());
    const matchDept = selectedDept === 'All' || s.department === selectedDept;
    return matchTab && matchSearch && matchDept;
  });

  const toggleRow = async (submissionId) => {
    if (expandedRow === submissionId) {
      setExpandedRow(null);
      return;
    }
    setExpandedRow(submissionId);
    if (!subjectData[submissionId]) {
      try {
        const res = await api.get(`/assessments/submission/${submissionId}`);
        const submission = res.data;
        let answers = {};
        if (typeof submission.answers === 'string') {
          try { answers = JSON.parse(submission.answers); } catch(e){}
        } else {
          answers = submission.answers || {};
        }
        const descriptiveScores = submission.descriptive_scores || {};
        
        const answeredIds = new Set(Object.keys(answers).map(Number));
        const answeredQuestions = (submission.questions || []).filter(q => answeredIds.has(q.id));
        
        const subjectMap = {};
        answeredQuestions.forEach(q => {
          const subj = (q.subject && q.subject.trim()) || null;
          if (!subj) return;
          if (!subjectMap[subj]) subjectMap[subj] = { obtained: 0, total: 0 };
          const qMarks = parseFloat(q.marks) || 1;
          subjectMap[subj].total += qMarks;
          if (q.type === 'mcq') {
            if (answers[q.id] === q.correct_answer) subjectMap[subj].obtained += qMarks;
          } else {
            subjectMap[subj].obtained += (parseFloat(descriptiveScores[q.id]) || 0);
          }
        });
        
        setSubjectData(prev => ({ ...prev, [submissionId]: Object.entries(subjectMap) }));
      } catch (err) {
        console.error("Failed to load subject details", err);
      }
    }
  };

  return (
    <div className="space-y-5 max-w-6xl mx-auto">
      <div className="flex flex-col gap-4">
        <div className="flex items-center justify-between flex-wrap gap-3">
          <div>
            <h1 className="page-title">SME Review Queue</h1>
            <p className="text-[#6B7280] text-sm mt-0.5">Claim and grade learner assessment submissions</p>
          </div>

          <div className="flex gap-1 bg-[#F5F7FA] dark:bg-slate-800 rounded-lg p-1 w-fit border border-[#E5E7EB] dark:border-slate-700">
            {TABS.map(t => (
              <button key={t} onClick={() => setTab(t)}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-all
                  ${tab === t ? 'bg-white dark:bg-[#1A1D27] text-[#1877F2] shadow' : 'text-[#6B7280] hover:text-[#1A1A2E] dark:hover:text-slate-200'}`}>
                {t}
              </button>
            ))}
          </div>
        </div>

        {/* Search & Filters */}
        <div className="flex flex-wrap items-center gap-3 bg-white dark:bg-[#1A1D27] p-3 rounded-xl border border-slate-200 dark:border-slate-700">
          <input
            type="text"
            placeholder="Search learner, course, batch..."
            value={localSearch}
            onChange={(e) => setLocalSearch(e.target.value)}
            className="input-field max-w-sm flex-1 text-sm bg-slate-50 dark:bg-slate-800"
          />
          <div className="flex items-center gap-2">
            <Filter size={16} className="text-slate-400" />
            <select
              value={selectedDept}
              onChange={(e) => setSelectedDept(e.target.value)}
              className="input-field py-2 text-sm bg-slate-50 dark:bg-slate-800 font-semibold"
            >
              {departments.map(d => <option key={d} value={d}>{d === 'All' ? 'All Departments' : d}</option>)}
            </select>
          </div>
        </div>
      </div>

      {/* Info banner explaining SME claim workflow */}
      <div className="flex items-start gap-3 p-4 bg-indigo-50 dark:bg-indigo-900/10 rounded-xl border border-indigo-100 dark:border-indigo-800">
        <Shield size={18} className="text-indigo-500 shrink-0 mt-0.5" />
        <p className="text-sm text-indigo-700 dark:text-indigo-300">
          <strong>SME Review Protocol:</strong> Click "Claim & Review" on any pending submission to take ownership. Once claimed, you have <strong>24 hours</strong> to complete the review — after which it returns to the open queue.
        </p>
      </div>

      {loading ? (
        <div className="space-y-3">{[1,2,3].map(i => <SkeletonCard key={i} />)}</div>
      ) : filtered.length === 0 ? (
        <div className="card py-32 flex flex-col items-center gap-3 text-center">
          <div className="w-16 h-16 rounded-full bg-emerald-50 dark:bg-emerald-900/20 flex items-center justify-center mb-2">
            <CheckCircle2 size={32} className="text-[#00C896]" />
          </div>
          <p className="text-[18px] font-bold text-[#1A1A2E] dark:text-slate-100">Queue is empty!</p>
          <p className="text-sm text-[#6B7280] max-w-xs">
            {tab === 'Pending' ? 'No pending submissions at the moment.' : `No ${tab.toLowerCase()} submissions found.`}
          </p>
        </div>
      ) : (
        <div className="card p-0 overflow-hidden border-[#E5E7EB] dark:border-slate-700">
          <div className="divide-y divide-[#E5E7EB] dark:divide-slate-700">
            {filtered.map((s, i) => {
              const colors = scoreColor(s.score);
              const isClaimed = !!s.sme_claimed_at;
              const isClaimedByMe = isClaimed && s.claimed_by_sme_id === user?.id;
              const isTrainerClaimed = !!s.trainer_claimed_at;
              const hrsLeft = hoursUntilExpiry(s.sme_claimed_at);
              const trainerHrsLeft = hoursUntilExpiry(s.trainer_claimed_at);
              return (
                <div key={i} className="flex flex-col">
                  <div 
                    onClick={() => toggleRow(s.id)}
                    className="flex flex-col sm:flex-row sm:items-center gap-4 px-6 py-5 hover:bg-[#F5F7FA] dark:hover:bg-[#1f2937]/30 transition-colors cursor-pointer"
                  >
                    {/* User info */}
                    <div className="flex items-center gap-4 flex-1 min-w-0">
                      <div className="w-11 h-11 rounded-full bg-[#1877F2] flex items-center justify-center text-white font-bold text-base shrink-0">
                        {s.user_name?.charAt(0)?.toUpperCase()}
                      </div>
                      <div className="min-w-0">
                        <p className="font-bold text-[#1A1A2E] dark:text-slate-100 truncate">{s.user_name}</p>
                        <p className="text-xs text-[#6B7280] uppercase tracking-wider">{s.department}</p>
                      </div>
                    </div>

                    {/* Assessment info */}
                    <div className="flex-[1.5] min-w-0">
                      <p className="text-sm font-semibold text-[#1A1A2E] dark:text-slate-200 truncate">{s.assessment_title}</p>
                      <p className="text-xs text-[#6B7280] mt-0.5">{s.batch_name}</p>
                    </div>

                    {/* SME/Trainer Claim Status */}
                    {isClaimed && s.status === 'pending' && (
                      <div className="shrink-0 flex items-center gap-1.5 bg-emerald-100 dark:bg-emerald-900/20 px-3 py-1.5 rounded-lg border border-emerald-200 dark:border-emerald-800">
                        <Shield size={12} className="text-emerald-600" />
                        <span className="text-[11px] font-bold text-emerald-700 dark:text-emerald-300">
                          {isClaimedByMe ? 'Under Your Review' : `Claimed by ${s.sme_claimant_name || 'SME'}`} · {hrsLeft}h left
                        </span>
                      </div>
                    )}
                    
                    {!isClaimed && isTrainerClaimed && s.status === 'pending' && (
                      <div className="shrink-0 flex items-center gap-1.5 bg-blue-100 dark:bg-blue-900/20 px-3 py-1.5 rounded-lg border border-blue-200 dark:border-blue-800">
                        <Shield size={12} className="text-blue-600" />
                        <span className="text-[11px] font-bold text-blue-700 dark:text-blue-300">
                          Trainer Review ({s.trainer_claimant_name || 'Trainer'}) · {trainerHrsLeft}h left
                        </span>
                      </div>
                    )}

                    {/* Status & Actions */}
                    <div className="shrink-0 flex items-center gap-4 min-w-[160px] justify-end">
                      <div className="text-right">
                        <span className={`text-[10px] font-bold px-2 py-0.5 rounded uppercase tracking-wider ${
                          s.status === 'approved' ? 'bg-emerald-100 text-emerald-700' :
                          s.status === 'rejected' ? 'bg-red-100 text-red-700' : 'bg-orange-100 text-orange-700'
                        }`}>{s.status}</span>
                        <p className="text-[10px] text-[#6B7280] mt-1 italic">
                          {s.status === 'pending' ? timeAgo(s.submitted_at) : (s.validated_at ? timeAgo(s.validated_at) : timeAgo(s.submitted_at))}
                        </p>
                      </div>

                      {s.status === 'pending' && (
                        isClaimed ? (
                          isClaimedByMe ? (
                            <div className="flex items-center gap-1">
                              <button
                                onClick={(e) => { e.stopPropagation(); handleUnclaim(s.id); }}
                                disabled={claiming === s.id}
                                className="px-3 py-1.5 bg-slate-100 dark:bg-slate-800 hover:bg-red-50 dark:hover:bg-red-900/10 text-slate-600 dark:text-slate-300 hover:text-red-600 dark:hover:text-red-400 rounded-lg text-[11px] font-bold transition-colors disabled:opacity-50 flex items-center gap-1 border border-slate-200 dark:border-slate-700 hover:border-red-100 dark:hover:border-red-900"
                                title="Unclaim / Release"
                              >
                                <RotateCcw size={13} />
                                {claiming === s.id ? 'Releasing...' : 'Unclaim'}
                              </button>
                              <button
                                onClick={(e) => { e.stopPropagation(); navigate(`/sme/review/${s.id}`); }}
                                className="p-2 hover:bg-emerald-100 dark:hover:bg-emerald-900/20 rounded-lg text-emerald-600 transition-colors"
                                title="Continue Review"
                              >
                                <ChevronRight size={20} />
                              </button>
                            </div>
                          ) : (
                            <div className="w-[36px]" /> /* Placedholder for alignment */
                          )
                        ) : isTrainerClaimed ? (
                           <div className="w-[36px]" />
                        ) : (
                          <button
                            onClick={(e) => { e.stopPropagation(); handleClaim(s.id); }}
                            disabled={claiming === s.id}
                            className="px-3 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-xs font-bold transition-colors disabled:opacity-50 flex items-center gap-1"
                            title="Claim & Review"
                          >
                            <Shield size={12} />
                            {claiming === s.id ? 'Claiming...' : 'Claim & Review'}
                          </button>
                        )
                      )}

                      {/* Expand Arrow Button */}
                      <button className="p-1 rounded bg-slate-100 dark:bg-slate-800 text-slate-500 hover:text-slate-800">
                         <svg className={`w-5 h-5 transition-transform ${expandedRow === s.id ? 'rotate-180' : ''}`} fill="none" viewBox="0 0 24 24" stroke="currentColor">
                           <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                         </svg>
                      </button>
                    </div>
                  </div>

                  {/* Inline Subject Score Breakdown */}
                  {expandedRow === s.id && (
                    <div className="bg-slate-50 dark:bg-[#161921] p-6 border-t border-[#E5E7EB] dark:border-slate-700 animate-[fade-in_0.2s_ease]">
                      <div className="max-w-2xl mx-auto">
                        <p className="text-xs font-bold text-slate-500 uppercase tracking-widest mb-3">Subject-wise Score</p>
                        {!subjectData[s.id] ? (
                           <div className="h-20 flex items-center justify-center text-sm text-slate-400">Loading...</div>
                        ) : subjectData[s.id].length === 0 ? (
                           <div className="px-4 py-3 bg-white dark:bg-slate-800 rounded-lg border border-slate-200 text-sm text-slate-500 text-center">
                             No subject data available for this submission.
                           </div>
                        ) : (
                          <div className="overflow-hidden rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900">
                            <table className="w-full text-sm">
                              <thead>
                                <tr className="bg-slate-100 dark:bg-slate-800">
                                  <th className="text-left px-3 py-2 text-[10px] font-bold text-slate-500 uppercase tracking-wider">Subject</th>
                                  <th className="text-center px-3 py-2 text-[10px] font-bold text-slate-500 uppercase tracking-wider">Max. Score</th>
                                  <th className="text-center px-3 py-2 text-[10px] font-bold text-slate-500 uppercase tracking-wider">Score Obtained</th>
                                  <th className="text-center px-3 py-2 text-[10px] font-bold text-slate-500 uppercase tracking-wider">%</th>
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                                {subjectData[s.id].map(([subj, data]) => {
                                  const pct = data.total > 0 ? Math.round((data.obtained / data.total) * 100) : 0;
                                  const color = pct >= 80 ? 'text-emerald-600' : pct >= 60 ? 'text-amber-600' : 'text-red-500';
                                  return (
                                    <tr key={subj} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                                      <td className="px-3 py-2">
                                        <span className="inline-flex items-center gap-1.5">
                                          <span className="w-2 h-2 rounded-full bg-indigo-400 shrink-0" />
                                          <span className="font-semibold text-slate-700 dark:text-slate-200">{subj}</span>
                                        </span>
                                      </td>
                                      <td className="px-3 py-2 text-center text-slate-500">{data.total}</td>
                                      <td className="px-3 py-2 text-center font-bold text-slate-800 dark:text-slate-100">{data.obtained}</td>
                                      <td className={`px-3 py-2 text-center font-black text-sm ${color}`}>{pct}%</td>
                                    </tr>
                                  );
                                })}
                              </tbody>
                            </table>
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};

export default SmeReviewQueue;
