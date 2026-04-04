import React, { useState, useEffect } from 'react';
import api from '../../api/api';
import { useAuth } from '../../context/AuthContext';
import { useNavigate } from 'react-router-dom';
import { useToast } from '../../context/ToastContext';
import {
  Users, BookOpen, CheckCircle2, AlertCircle, TrendingUp, TrendingDown,
  User, X, ChevronRight, Activity
} from 'lucide-react';
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  PieChart, Pie, Cell, Legend
} from 'recharts';
import { SkeletonStatCard } from '../../components/SkeletonLoader';
import { ButtonSpinner } from '../../components/SkeletonLoader';

// ── Exported CSV helper ───────────────────────────────────────────────────────
function exportToCSV(data, filename) {
  if (!data?.length) return;
  const headers = Object.keys(data[0]).join(',');
  const rows = data.map(row => Object.values(row).map(v => `"${String(v ?? '').replace(/"/g, '""')}"`).join(','));
  const csv  = [headers, ...rows].join('\n');
  const blob = new Blob([csv], { type: 'text/csv' });
  const url  = URL.createObjectURL(blob);
  const a    = document.createElement('a');
  a.href = url; a.download = filename; a.click();
  URL.revokeObjectURL(url);
}

// ── Assign Support Modal ──────────────────────────────────────────────────────
const AssignModal = ({ userData, courses, onClose, onSuccess }) => {
  const { showToast } = useToast();
  const [reason, setReason]     = useState('');
  const [courseId, setCourseId] = useState('');
  const [saving, setSaving]     = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!courseId) { showToast({ type: 'error', message: 'Please select a course' }); return; }
    setSaving(true);
    try {
      await api.post('/courses/assign-extra', {
        user_id: userData.user_id,
        course_id: courseId,
        reason,
      });
      showToast({ type: 'success', message: 'Support course assigned successfully!' });
      onSuccess();
      onClose();
    } catch (err) {
      showToast({ type: 'error', message: err.response?.data?.message || 'Failed to assign course' });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm modal-backdrop">
      <div className="bg-white dark:bg-[#1A1D27] rounded-2xl w-full max-w-md shadow-2xl modal-content">
        <div className="flex items-center justify-between p-5 border-b border-[#E5E7EB] dark:border-slate-700">
          <h3 className="section-title">Assign Support Course</h3>
          <button onClick={onClose} className="text-[#6B7280] hover:text-slate-800 dark:hover:text-white"><X size={20} /></button>
        </div>
        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          {/* User info display */}
          <div className="flex items-center gap-3 p-3 bg-[#F5F7FA] dark:bg-slate-800 rounded-xl">
            <div className="w-10 h-10 rounded-full bg-[#1877F2] flex items-center justify-center text-white font-bold text-sm">
              {userData.name?.charAt(0)?.toUpperCase()}
            </div>
            <div>
              <p className="text-sm font-semibold text-[#1A1A2E] dark:text-slate-100">{userData.name}</p>
              <p className="text-xs text-[#6B7280]">Failed: {userData.batch_name} — Score: {userData.last_score}%</p>
            </div>
          </div>
          <div>
            <label className="label-text mb-1.5 block">Select Extra Course</label>
            <select value={courseId} onChange={e => setCourseId(e.target.value)} className="input-field" required>
              <option value="">Choose a course…</option>
              {courses.map(c => <option key={c.id} value={c.id}>{c.title}</option>)}
            </select>
          </div>
          <div>
            <label className="label-text mb-1.5 block">Reason / Notes</label>
            <textarea value={reason} onChange={e => setReason(e.target.value)}
              className="input-field h-24 resize-none"
              placeholder="Explain why this extra course is being assigned…" />
          </div>
          <div className="flex gap-3 pt-1">
            <button type="button" onClick={onClose} className="btn-secondary flex-1">Cancel</button>
            <button type="submit" disabled={saving} className="btn-warning flex-1">
              {saving ? <ButtonSpinner /> : <ChevronRight size={16} />}
              {saving ? 'Assigning…' : 'Assign Course'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

// ── Incident Logs Modal ───────────────────────────────────────────────────────
const IncidentLogsModal = ({ logs, onClose }) => (
  <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm modal-backdrop">
    <div className="bg-white dark:bg-[#1A1D27] rounded-2xl w-full max-w-2xl shadow-2xl modal-content max-h-[80vh] flex flex-col">
      <div className="flex items-center justify-between p-5 border-b border-[#E5E7EB] dark:border-slate-700">
        <h3 className="section-title">Incident / Submission Logs</h3>
        <button onClick={onClose} className="text-[#6B7280] hover:text-slate-800 dark:hover:text-white"><X size={20} /></button>
      </div>
      <div className="overflow-y-auto flex-1">
        {logs.length === 0 ? (
          <div className="py-16 text-center text-[#6B7280]">No incidents recorded</div>
        ) : (
          <table className="w-full text-left">
            <thead className="bg-[#F5F7FA] dark:bg-slate-800 text-[10px] uppercase text-[#6B7280] font-bold tracking-widest">
              <tr>
                {['Learner', 'Batch', 'Score', 'Dept'].map(h => (
                  <th key={h} className="px-4 py-3">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E5E7EB] dark:divide-slate-700 text-sm">
              {logs.map((l, i) => (
                <tr key={i} className="hover:bg-[#F5F7FA] dark:hover:bg-slate-800">
                  <td className="px-4 py-3 font-medium text-[#1A1A2E] dark:text-slate-200">{l.name}</td>
                  <td className="px-4 py-3 text-[#6B7280]">{l.batch_name}</td>
                  <td className="px-4 py-3">
                    <span className={`badge-${parseFloat(l.last_score) >= 80 ? 'green' : 'red'}`}>
                      {l.last_score}%
                    </span>
                  </td>
                  <td className="px-4 py-3 text-[#6B7280]">{l.department}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  </div>
);

// ── Stat Card ─────────────────────────────────────────────────────────────────
const StatCard = ({ title, value, icon: Icon, borderColor, iconBg, trend, trendUp, path, navigate, description }) => (
  <div 
    onClick={() => path && navigate(path)}
    className={`stat-card ${borderColor} flex items-start justify-between gap-4 ${path ? 'cursor-pointer hover:shadow-md transition-all duration-200' : ''}`}
    data-tooltip={description}
  >
    <div className="flex-1">
      <p className="label-text">{title}</p>
      <p className="text-[28px] font-bold text-[#1A1A2E] dark:text-slate-100 leading-tight mt-1">{value}</p>
      {trend && (
        <div className={`flex items-center gap-1 mt-1.5 text-xs font-medium ${trendUp ? 'text-[#00C896]' : 'text-[#FF4444]'}`}>
          {trendUp ? <TrendingUp size={13} /> : <TrendingDown size={13} />}
          <span>{trend}</span>
        </div>
      )}
    </div>
    <div className={`w-12 h-12 rounded-full ${iconBg} flex items-center justify-center shrink-0`}>
      <Icon size={22} className="text-white" />
    </div>
  </div>
);

const DONUT_COLORS = ['#00C896', '#FF4444', '#FFB300'];
const getGreeting = () => {
  const h = new Date().getHours();
  return h < 12 ? 'Good Morning' : h < 17 ? 'Good Afternoon' : 'Good Evening';
};

// ── Announcement Modal ────────────────────────────────────────────────────────
const AnnouncementModal = ({ onClose, onPosted }) => {
  const { showToast } = useToast();
  const [form, setForm] = useState({ title: '', message: '' });
  const [saving, setSaving] = useState(false);

  const handlePost = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await api.post('/announcements', form);
      showToast({ type: 'success', message: 'Announcement posted!' });
      onPosted();
      onClose();
    } catch (err) {
      showToast({ type: 'error', message: err.response?.data?.message || 'Failed to post' });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm modal-backdrop">
      <div className="bg-white dark:bg-[#1A1D27] rounded-2xl w-full max-w-md shadow-2xl modal-content">
        <div className="flex items-center justify-between p-5 border-b border-[#E5E7EB] dark:border-slate-700">
          <h3 className="section-title">Post Announcement</h3>
          <button onClick={onClose}><X size={20} className="text-[#6B7280]" /></button>
        </div>
        <form onSubmit={handlePost} className="p-5 space-y-4">
          <div>
            <label className="label-text mb-1.5 block">Title</label>
            <input className="input-field" placeholder="Announcement title" required
              value={form.title} onChange={e => setForm(p => ({ ...p, title: e.target.value }))} />
          </div>
          <div>
            <label className="label-text mb-1.5 block">Message</label>
            <textarea className="input-field h-28 resize-none" placeholder="Write your announcement…" required
              value={form.message} onChange={e => setForm(p => ({ ...p, message: e.target.value }))} />
          </div>
          <div className="flex gap-3">
            <button type="button" onClick={onClose} className="btn-secondary flex-1">Cancel</button>
            <button type="submit" disabled={saving} className="btn-primary flex-1">
              {saving ? <ButtonSpinner /> : null} Post
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

// ── Dashboard ─────────────────────────────────────────────────────────────────
const HRDashboard = () => {
  const { user }       = useAuth();
  const navigate       = useNavigate();
  const { showToast }  = useToast();
  const [stats, setStats]       = useState({ totalUsers: 0, totalCourses: 0, passRate: 0, pendingValidations: 0 });
  const [chartData, setChartData]   = useState([]);
  const [donutData, setDonutData]   = useState([]);
  const [failedUsers, setFailedUsers] = useState([]);
  const [allReports, setAllReports]   = useState([]);
  const [recentActivity, setRecentActivity] = useState([]);
  const [courses, setCourses]       = useState([]);
  const [loading, setLoading]       = useState(true);

  const [assignModal, setAssignModal]   = useState(null); // user data or null
  const [logsModal, setLogsModal]       = useState(false);
  const [announceModal, setAnnounceModal] = useState(false);

  const fetchData = async () => {
    try {
      const [statsRes, reportsRes, coursesRes, activityRes] = await Promise.all([
        api.get('/users/hr-dashboard'),
        api.get('/users/reports'),
        api.get('/courses'),
        api.get('/users/recent-activity')
      ]);

      setStats(statsRes.data);
      const reports = reportsRes.data;
      setAllReports(reports);
      setRecentActivity(activityRes.data);

      // Batch completion bar chart — one bar per unique batch (keyed by batch_id)
      const batchMap = {};
      reports.forEach(item => {
        const key = item.batch_id;
        if (!batchMap[key]) batchMap[key] = { batchId: key, name: item.batch_name, totalPct: 0, count: 0 };
        const total = parseInt(item.total_courses || 0);
        const done  = parseInt(item.completed_courses || 0);
        const pct   = total > 0 ? (done / total) * 100 : 0;
        batchMap[key].totalPct += pct;
        batchMap[key].count    += 1;
      });
      setChartData(Object.values(batchMap).map(b => ({
        batchId: b.batchId,
        name: b.name,
        percentage: b.count > 0 ? Math.round(b.totalPct / b.count) : 0,
      })));

      // Donut data
      // "Not Attempted" = learner has no submission score yet (≠ "Pending Reviews" on the stat card,
      // which counts submissions awaiting trainer grading)
      const passed       = reports.filter(r => r.last_score !== null && parseFloat(r.last_score) >= 80).length;
      const failed       = reports.filter(r => r.last_score !== null && parseFloat(r.last_score) <  80).length;
      const notAttempted = reports.filter(r => r.last_score === null).length;
      setDonutData([
        { name: 'Passed',        value: passed       },
        { name: 'Failed',        value: failed       },
        { name: 'Not Attempted', value: notAttempted },
      ]);

      // Failed users
      setFailedUsers(reports.filter(r => r.last_score !== null && parseFloat(r.last_score) < 80));
      setCourses(coursesRes.data);
    } catch (err) {
      showToast({ type: 'error', message: 'Failed to load dashboard data' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchData(); }, []);

  const today = new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });

  const statCards = [
    { title: 'Total Learners',    value: stats.totalUsers,          icon: Users,         borderColor: 'border-l-[#1877F2]', iconBg: 'bg-[#1877F2]',  trend: null, path: '/hr/users', description: 'Total number of employees currently registered in the LMS system.' },
    { title: 'Course Library',    value: stats.totalCourses,        icon: BookOpen,      borderColor: 'border-l-[#00C896]', iconBg: 'bg-[#00C896]',  trend: null, path: '/hr/reports', description: 'Number of active courses and learning materials available for assignment.' },
    { title: 'Average Pass Rate', value: `${stats.passRate}%`,      icon: CheckCircle2,  borderColor: 'border-l-[#FF6B35]', iconBg: 'bg-[#FF6B35]',  trend: null, path: '/hr/reports', description: 'The average success percentage of learners across all assessments (80% minimum).' },
    { title: 'Pending Reviews',   value: stats.pendingValidations,  icon: AlertCircle,   borderColor: 'border-l-[#FF4444]', iconBg: 'bg-[#FF4444]',  trend: null, path: '/hr/support', description: 'Assessments submitted by learners that are currently awaiting SME or Trainer validation.' },
  ];

  if (loading) return (
    <div className="space-y-6">
      <div className="h-16 skeleton rounded-xl" />
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {[1,2,3,4].map(i => <SkeletonStatCard key={i} />)}
      </div>
    </div>
  );

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      {/* Greeting */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="page-title">{getGreeting()}, {user?.name?.split(' ')[0]} 👋</h1>
          <p className="text-[#6B7280] text-sm mt-0.5">{today} • Here is your training overview</p>
        </div>
        <button onClick={() => setAnnounceModal(true)} className="btn-secondary shrink-0">
          <Activity size={16} /> Post Announcement
        </button>
      </div>

      {/* Stat Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {statCards.map(card => (
          <StatCard key={card.title} {...card} navigate={navigate} />
        ))}
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Bar Chart */}
        <div className="card">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="section-title">Batch Completion Rate</h3>
              <p className="text-xs text-[#6B7280] mt-0.5">Ongoing batches — avg. completion %</p>
            </div>
            <button
              onClick={() => exportToCSV(chartData.filter(b => b.percentage > 0), 'batch_completion.csv')}
              className="text-xs text-[#1877F2] font-medium hover:underline shrink-0"
            >Export CSV</button>
          </div>

          {/* Ongoing batches chart */}
          {(() => {
            const ongoing    = chartData.filter(b => b.percentage > 0);
            const notStarted = chartData.filter(b => b.percentage === 0);
            return (
              <>
                {ongoing.length === 0 ? (
                  <div className="h-44 flex items-center justify-center text-[#6B7280] text-sm">
                    No batches in progress yet
                  </div>
                ) : (
                  <div className="h-52">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={ongoing} margin={{ top: 4, right: 8, left: -18, bottom: 55 }}>
                        <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E5E7EB" />
                        <XAxis
                          dataKey="name"
                          axisLine={false}
                          tickLine={false}
                          interval={0}
                          tick={({ x, y, payload }) => (
                            <foreignObject x={x - 48} y={y + 4} width={96} height={52}>
                              <div
                                style={{
                                  fontSize: '11px',
                                  color: '#6B7280',
                                  textAlign: 'center',
                                  lineHeight: '1.35',
                                  wordBreak: 'break-word',
                                  overflow: 'hidden',
                                  display: '-webkit-box',
                                  WebkitLineClamp: 3,
                                  WebkitBoxOrient: 'vertical',
                                }}
                              >{payload.value}</div>
                            </foreignObject>
                          )}
                        />
                        <YAxis axisLine={false} tickLine={false} tick={{ fill: '#6B7280', fontSize: 11 }} domain={[0, 100]} tickFormatter={v => `${v}%`} />
                        <Tooltip
                          cursor={{ fill: 'rgba(24,119,242,0.05)' }}
                          contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 4px 20px rgba(0,0,0,0.1)', fontSize: '13px' }}
                          formatter={v => [`${v}%`, 'Avg. Completion']}
                        />
                        <Bar dataKey="percentage" radius={[6, 6, 0, 0]} barSize={44} fill="#1877F2" />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                )}

                {/* Not yet started — shown as pills below */}
                {notStarted.length > 0 && (
                  <div className="mt-3 pt-3 border-t border-[#E5E7EB] dark:border-slate-700">
                    <p className="text-[11px] font-semibold text-[#6B7280] uppercase tracking-wide mb-2">Not Yet Started</p>
                    <div className="flex flex-wrap gap-1.5">
                      {notStarted.map(b => (
                        <span
                          key={b.batchId}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-medium bg-[#F3F4F6] dark:bg-slate-800 text-[#6B7280]"
                        >
                          <span className="w-1.5 h-1.5 rounded-full bg-[#CBD5E1] inline-block" />
                          {b.name}
                        </span>
                      ))}
                    </div>
                  </div>
                )}
              </>
            );
          })()}
        </div>

        {/* Donut Chart */}
        <div className="card">
          <h3 className="section-title mb-1">Assessment Results</h3>
          <p className="text-xs text-[#6B7280] mb-4">Based on latest score per learner per batch</p>
          {donutData.every(d => d.value === 0) ? (
            <div className="h-56 flex items-center justify-center text-[#6B7280] text-sm">No assessment data</div>
          ) : (
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart margin={{ top: 0, right: 0, bottom: 0, left: 0 }}>
                  <Pie
                    data={donutData}
                    cx="50%"
                    cy="45%"
                    innerRadius={58}
                    outerRadius={90}
                    dataKey="value"
                    paddingAngle={3}
                    label={({ name, percent }) => percent > 0 ? `${Math.round(percent * 100)}%` : ''}
                    labelLine={false}
                  >
                    {donutData.map((_, i) => <Cell key={i} fill={DONUT_COLORS[i]} />)}
                  </Pie>
                  <Legend
                    iconType="circle"
                    iconSize={9}
                    verticalAlign="bottom"
                    align="center"
                    wrapperStyle={{ fontSize: '12px', paddingTop: '12px' }}
                    formatter={(value, entry) => (
                      <span style={{ color: '#6B7280' }}>
                        {value} <strong style={{ color: entry.color }}>{entry.payload.value}</strong>
                      </span>
                    )}
                  />
                  <Tooltip
                    contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 4px 20px rgba(0,0,0,0.1)', fontSize: '13px' }}
                    formatter={(v, n) => [`${v} learner${v !== 1 ? 's' : ''}`, n]}
                  />
                </PieChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </div>

      {/* Failed Users Alert + Recent Activity */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">

        {/* Learners Needing Support */}
        <div className="lg:col-span-2 card">
          <div className="flex items-center justify-between mb-4">
            <h3 className="section-title">⚠️ Learners Needing Support</h3>
            <span className="badge-red">{failedUsers.length}</span>
          </div>

          {failedUsers.length === 0 ? (
            <div className="py-12 text-center space-y-2">
              <CheckCircle2 size={44} className="mx-auto text-[#00C896]" />
              <p className="font-semibold text-[#1A1A2E] dark:text-slate-100">All learners on track</p>
              <p className="text-sm text-[#6B7280]">No learners are below the 80% threshold</p>
            </div>
          ) : (
            <div className="space-y-3 max-h-64 overflow-y-auto pr-1">
              {failedUsers.map((u, i) => (
                <div key={i} className="flex items-center gap-4 p-3 bg-[#F5F7FA] dark:bg-slate-800 rounded-xl">
                  <div className="w-10 h-10 rounded-full bg-[#1877F2] flex items-center justify-center text-white font-bold text-sm shrink-0">
                    {u.name?.charAt(0)?.toUpperCase()}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-semibold text-[#1A1A2E] dark:text-slate-100 truncate">{u.name}</p>
                    <p className="text-xs text-[#6B7280] truncate">{u.batch_name} — {u.department}</p>
                  </div>
                  <span className="badge-red shrink-0">{u.last_score}%</span>
                  <button
                    onClick={() => setAssignModal(u)}
                    className="btn-warning text-xs px-3 py-1.5 shrink-0"
                  >
                    Assign
                  </button>
                </div>
              ))}
            </div>
          )}

          <button
            onClick={() => setLogsModal(true)}
            className="btn-secondary w-full mt-4 text-sm"
          >
            View Incident Logs
          </button>
        </div>

        {/* Recent Activity */}
        <div className="card">
          <h3 className="section-title mb-4">Recent Activity</h3>
          {recentActivity.length === 0 ? (
            <div className="text-center text-[#6B7280] text-sm py-8">No recent activity</div>
          ) : (
            <div className="space-y-3">
              {recentActivity.map((r, i) => (
                <div key={i} className="flex items-start gap-3">
                  <div className={`w-2 h-2 rounded-full mt-1.5 shrink-0 ${
                    parseFloat(r.last_score) >= 80 ? 'bg-[#00C896]' : 'bg-[#FF4444]'
                  }`} />
                  <div className="flex-1 min-w-0">
                    <p className="text-xs text-[#6B7280] leading-snug">
                      <span className="font-semibold text-[#1A1A2E] dark:text-slate-200">{r.name}</span>
                      {' submitted assessment for '}
                      <span className="font-medium">{r.batch_name}</span>
                      {' and '}
                      <span className={`font-semibold ${parseFloat(r.last_score) >= 80 ? 'text-[#00C896]' : 'text-[#FF4444]'}`}>
                        {parseFloat(r.last_score) >= 80 ? 'passed' : 'failed'}
                      </span>
                    </p>
                    <p className="text-[10px] text-[#9CA3AF] mt-0.5">
                      {new Date(r.submitted_at).toLocaleString('en-US', { 
                        month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit'
                      })}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Modals */}
      {assignModal && (
        <AssignModal
          userData={assignModal}
          courses={courses}
          onClose={() => setAssignModal(null)}
          onSuccess={fetchData}
        />
      )}
      {logsModal && (
        <IncidentLogsModal logs={allReports} onClose={() => setLogsModal(false)} />
      )}
      {announceModal && (
        <AnnouncementModal onClose={() => setAnnounceModal(false)} onPosted={() => {}} />
      )}
    </div>
  );
};

export default HRDashboard;
