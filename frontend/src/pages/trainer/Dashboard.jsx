import React, { useState, useEffect } from 'react';
import api from '../../api/api';
import { useNavigate } from 'react-router-dom';
import { useToast } from '../../context/ToastContext';
import { ClipboardCheck, ChevronRight, CheckCircle2, XCircle, Clock, Filter, Shield } from 'lucide-react';
import { SkeletonCard, SkeletonStatCard } from '../../components/SkeletonLoader';

const scoreColor = (s) => {
  const n = parseFloat(s || 0);
  if (n >= 80) return { bg: 'bg-[#00C896]', text: 'text-[#00C896]', badge: 'bg-emerald-100 text-emerald-700' };
  if (n >= 60) return { bg: 'bg-[#FF6B35]', text: 'text-[#FF6B35]', badge: 'bg-orange-100 text-orange-700' };
  return      { bg: 'bg-[#FF4444]',  text: 'text-[#FF4444]',  badge: 'bg-red-100 text-red-700' };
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

const TrainerDashboard = () => {
  const navigate = useNavigate();
  const { showToast } = useToast();
  const [submissions, setSubmissions] = useState([]);
  const [loading, setLoading]         = useState(true);
  const [tab, setTab] = useState('All');

  useEffect(() => {
    // Fetches all submissions (Pending, Approved, Rejected) for the trainer role
    api.get('/assessments/trainer/pending')
      .then(r => setSubmissions(r.data || []))
      .catch(() => showToast({ type: 'error', message: 'Failed to load submissions' }))
      .finally(() => setLoading(false));
  }, []);

  // Header search integration
  const [search, setSearch] = useState('');
  useEffect(() => {
    const handler = (e) => setSearch(e.detail || '');
    window.addEventListener('lms-search', handler);
    return () => window.removeEventListener('lms-search', handler);
  }, []);

  const filtered = submissions.filter(s => {
    return !search || [s.user_name, s.batch_name, s.assessment_title].join(' ').toLowerCase().includes(search.toLowerCase());
  });
  
  // Only show top 5 for dashboard overview
  const recentSubmissions = filtered.slice(0, 5);

  // Only truly unclaimed pending submissions need trainer action
  const pending       = submissions.filter(s => s.status === 'pending' && !s.sme_claimed_at).length;
  const underSmeReview = submissions.filter(s => s.status === 'pending' && s.sme_claimed_at).length;
  const approved      = submissions.filter(s => s.status === 'approved').length;
  const rejected      = submissions.filter(s => s.status === 'rejected').length;

  const statCards = [
    { 
      title: 'Pending Review',    
      value: pending,             
      borderColor: 'border-l-[#FF4444]', 
      iconBg: 'bg-[#FF4444]',  
      icon: Clock,         
      tab: 'Pending',
      description: 'New assessment submissions from your learners that require your attention.'
    },
    { 
      title: 'Under SME Review',  
      value: underSmeReview,      
      borderColor: 'border-l-indigo-500', 
      iconBg: 'bg-indigo-500', 
      icon: Shield,        
      tab: 'Pending',
      description: 'Submissions currently claimed by an SME for expert validation. Trainers can review once the 24h window expires.'
    },
    { 
      title: 'Approved',          
      value: approved,            
      borderColor: 'border-l-[#00C896]', 
      iconBg: 'bg-[#00C896]',  
      icon: CheckCircle2,  
      tab: 'Approved',
      description: 'Total number of assessments you have successfully validated and passed.'
    },
    { 
      title: 'Rejected',          
      value: rejected,            
      borderColor: 'border-l-[#FF6B35]', 
      iconBg: 'bg-[#FF6B35]',  
      icon: XCircle,       
      tab: 'Rejected',
      description: 'Assessments that did not meet the passing criteria and were marked for retry.'
    },
    { 
      title: 'Total Submissions', 
      value: submissions.length,  
      borderColor: 'border-l-[#1877F2]', 
      iconBg: 'bg-[#1877F2]',  
      icon: ClipboardCheck, 
      tab: 'All',
      description: 'The overall count of all assessment attempts submitted by your learners.'
    },
  ];

  return (
    <div className="space-y-5 max-w-6xl mx-auto">
      <div>
        <h1 className="page-title">Trainer Dashboard</h1>
        <p className="text-[#6B7280] text-sm mt-0.5">Review and validate learner assessment submissions</p>
      </div>

      {/* Stat Cards */}
      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[1,2,3,4].map(i => <SkeletonStatCard key={i} />)}
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {statCards.map(c => (
            <div 
              key={c.title} 
              onClick={() => navigate('/trainer/assessments', { state: { tab: c.tab } })}
              className={`stat-card ${c.borderColor} flex items-start justify-between gap-4 cursor-pointer hover:shadow-md transition-all duration-200`}
              data-tooltip={c.description}
            >
              <div>
                <p className="label-text">{c.title}</p>
                <p className="text-[28px] font-bold text-[#1A1A2E] dark:text-slate-100 mt-1 leading-none">{c.value}</p>
              </div>
              <div className={`w-12 h-12 rounded-full ${c.iconBg} flex items-center justify-center shrink-0`}>
                <c.icon size={22} className="text-white" />
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Recent Submissions Header */}
      <div className="flex items-center justify-between border-b border-[#E5E7EB] dark:border-slate-700 pb-2">
        <h2 className="text-lg font-bold text-[#1A1A2E] dark:text-slate-100">Recent Submissions</h2>
        <button 
          onClick={() => navigate('/trainer/assessments')}
          className="text-sm font-semibold text-[#1877F2] hover:underline flex items-center gap-1"
        >
          View Full Queue <ChevronRight size={14} />
        </button>
      </div>

      {/* Queue */}
      {loading ? (
        <div className="space-y-3">{[1,2,3].map(i => <SkeletonCard key={i} />)}</div>
      ) : filtered.length === 0 ? (
        <div className="card py-20 flex flex-col items-center gap-3 text-center">
          <CheckCircle2 size={52} className="text-[#00C896]" />
          <p className="text-[16px] font-semibold text-[#1A1A2E] dark:text-slate-100">No submissions to review</p>
          <p className="text-sm text-[#6B7280]">
            {tab !== 'All' ? `No ${tab.toLowerCase()} submissions` : 'All submissions have been reviewed!'}
          </p>
        </div>
      ) : (
        <div className="card p-0 overflow-hidden">
          <div className="divide-y divide-[#E5E7EB] dark:divide-slate-700">
            {recentSubmissions.map((s, i) => {
              const colors = scoreColor(s.score);
              return (
                <div key={i} className="flex flex-col sm:flex-row sm:items-center gap-4 px-5 py-4 hover:bg-[#F5F7FA] dark:hover:bg-slate-800 transition-colors">
                  {/* Avatar + name */}
                  <div className="flex items-center gap-3 flex-1 min-w-0">
                    <div className="w-10 h-10 rounded-full bg-[#1877F2] flex items-center justify-center text-white font-bold text-sm shrink-0">
                      {s.user_name?.charAt(0)?.toUpperCase()}
                    </div>
                    <div className="min-w-0">
                      <p className="font-semibold text-[#1A1A2E] dark:text-slate-100 truncate">{s.user_name}</p>
                      <p className="text-xs text-[#6B7280]">{s.department}</p>
                    </div>
                  </div>

                  {/* Course + assessment */}
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-[#1A1A2E] dark:text-slate-200 truncate">{s.assessment_title}</p>
                    <p className="text-xs text-[#6B7280] truncate">{s.batch_name}</p>
                  </div>

                  {/* Score badge */}
                  <div className="shrink-0">
                    <span className={`inline-block px-3 py-1 rounded-lg text-sm font-black text-white ${colors.bg} shadow-sm`}>
                      {s.score !== null ? `${parseFloat(s.score).toFixed(0)}%` : 'N/A'}
                    </span>
                  </div>

                  {/* Status + time */}
                  <div className="shrink-0 text-right">
                    <span className={`text-xs font-medium px-2 py-0.5 rounded-full ${
                      s.status === 'approved' ? 'badge-green' :
                      s.status === 'rejected' ? 'badge-red' : 'badge-orange'
                    }`}>{s.status}</span>
                    <p className="text-[10px] text-[#6B7280] mt-1">{timeAgo(s.submitted_at || s.created_at)}</p>
                  </div>

                  {/* Review button — only show if NOT claimed by SME */}
                  {s.status === 'pending' && !s.sme_claimed_at && (
                    <button
                      onClick={() => navigate(`/trainer/review/${s.id}`)}
                      className="btn-primary text-xs px-3 py-2 shrink-0"
                    >
                      Review <ChevronRight size={13} />
                    </button>
                  )}

                  {/* SME Claim badge — show instead of Review button */}
                  {s.status === 'pending' && s.sme_claimed_at && (
                    <div className="flex items-center gap-1.5 bg-emerald-100 dark:bg-emerald-900/20 px-3 py-2 rounded-lg border border-emerald-200 dark:border-emerald-800 shrink-0">
                      <Shield size={13} className="text-emerald-600" />
                      <span className="text-[11px] font-bold text-emerald-700 dark:text-emerald-300 whitespace-nowrap">
                        SME Review · {hoursUntilExpiry(s.sme_claimed_at)}h left
                      </span>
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

export default TrainerDashboard;
