import React, { useState, useEffect } from 'react';
import api from '../../api/api';
import { useToast } from '../../context/ToastContext';
import { Download, Search, Users, BarChart2, Award, TrendingUp } from 'lucide-react';
import { SkeletonTable, SkeletonStatCard } from '../../components/SkeletonLoader';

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

const scoreColor = (score) => {
  const s = parseFloat(score || 0);
  if (s >= 80) return 'progress-green';
  if (s >= 60) return 'progress-orange';
  return 'progress-red';
};

const scoreBadge = (score) => {
  const s = parseFloat(score || 0);
  if (s >= 80) return 'badge-green';
  if (s >= 60) return 'badge-orange';
  return 'badge-red';
};

const TABS = ['By User', 'By Batch', 'By Course'];

const Reports = () => {
  const { showToast } = useToast();
  const [loading, setLoading] = useState(true);
  const [reports, setReports] = useState([]);
  const [courseReports, setCourseReports] = useState([]);
  const [search, setSearch]   = useState('');
  const [tab, setTab]         = useState('By User');

  useEffect(() => {
    const loadData = async () => {
      try {
        const [uRes, cRes] = await Promise.all([
          api.get('/users/reports'),
          api.get('/users/course-reports')
        ]);
        setReports(uRes.data);
        setCourseReports(cRes.data);
      } catch {
        showToast({ type: 'error', message: 'Failed to load reports' });
      } finally {
        setLoading(false);
      }
    };
    loadData();
  }, []);

  // Header search
  useEffect(() => {
    const handler = (e) => setSearch(e.detail || '');
    window.addEventListener('lms-search', handler);
    return () => window.removeEventListener('lms-search', handler);
  }, []);

  const filtered = reports.filter(r => {
    const q = search.toLowerCase();
    return !q || [r.name, r.email, r.batch_name, r.department].join(' ').toLowerCase().includes(q);
  });

  const totalUsers   = [...new Set(reports.map(r => r.user_id))].length;
  const avgScore     = reports.filter(r => r.last_score).length > 0
    ? Math.round(reports.filter(r => r.last_score).reduce((a, b) => a + parseFloat(b.last_score), 0) / reports.filter(r => r.last_score).length)
    : 0;
  const passRate     = reports.length > 0 ? Math.round(reports.filter(r => parseFloat(r.last_score || 0) >= 80).length / reports.length * 100) : 0;
  const activeBatch  = (() => {
    const count = {};
    reports.forEach(r => { count[r.batch_name] = (count[r.batch_name] || 0) + 1; });
    return Object.entries(count).sort((a, b) => b[1] - a[1])[0]?.[0] || 'N/A';
  })();

  const summaryCards = [
    { title: 'Total Enrolled',   value: totalUsers,    icon: Users,     color: 'border-l-[#1877F2]', iconBg: 'bg-[#1877F2]' },
    { title: 'Avg Score',        value: `${avgScore}%`, icon: BarChart2, color: 'border-l-[#FF6B35]', iconBg: 'bg-[#FF6B35]' },
    { title: 'Pass Rate',        value: `${passRate}%`, icon: TrendingUp, color: 'border-l-[#00C896]', iconBg: 'bg-[#00C896]' },
    { title: 'Most Active Batch', value: activeBatch,  icon: Award,     color: 'border-l-purple-500',  iconBg: 'bg-purple-500' },
  ];

  const groupByBatch = () => {
    const map = {};
    filtered.forEach(r => {
      if (!map[r.batch_name]) map[r.batch_name] = { batch: r.batch_name, users: 0, avgScore: 0, scores: [] };
      map[r.batch_name].users += 1;
      if (r.last_score !== null) map[r.batch_name].scores.push(parseFloat(r.last_score));
    });
    return Object.values(map).map(b => ({
      ...b,
      avgScore: b.scores.length > 0 ? Math.round(b.scores.reduce((a, c) => a + c, 0) / b.scores.length) : 0
    }));
  };

  const batchData  = groupByBatch();

  const handleExport = () => {
    if (tab === 'By User') {
      exportToCSV(filtered.map(r => ({ Name: r.name, Email: r.email, Department: r.department || 'Not Set', Batch: r.batch_name, Score: r.last_score || 'N/A' })), 'report_by_user.csv');
    } else if (tab === 'By Batch') {
      exportToCSV(batchData.map(b => ({ Batch: b.batch, Users: b.users, 'Avg Score': `${b.avgScore}%` })), 'report_by_batch.csv');
    } else {
      exportToCSV(courseReports.map(c => ({ Course: c.title, Learners: c.total_enrolled, Completed: c.completed_count, 'Avg Score': `${Math.round(c.avg_score || 0)}%` })), 'report_by_course.csv');
    }
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="page-title">Training Reports</h1>
          <p className="text-[#6B7280] text-sm mt-0.5">{reports.length} total training records</p>
        </div>
        <button onClick={handleExport} className="btn-secondary text-sm">
          <Download size={15} /> Export CSV
        </button>
      </div>

      {/* Summary Cards */}
      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[1,2,3,4].map(i => <SkeletonStatCard key={i} />)}
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {summaryCards.map(c => (
            <div key={c.title} className={`stat-card ${c.color} flex items-start justify-between gap-4`}>
              <div className="flex-1 min-w-0">
                <p className="label-text">{c.title}</p>
                {c.title === 'Most Active Batch' ? (
                  <p className="text-[14px] font-bold text-[#1A1A2E] dark:text-slate-100 mt-1 leading-snug line-clamp-2">{c.value}</p>
                ) : (
                  <p className="text-[24px] font-bold text-[#1A1A2E] dark:text-slate-100 mt-1 leading-tight">{c.value}</p>
                )}
              </div>
              <div className={`w-11 h-11 rounded-full ${c.iconBg} flex items-center justify-center shrink-0`}>
                <c.icon size={20} className="text-white" />
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Tabs + Search */}
      <div className="flex flex-col sm:flex-row sm:items-center gap-4">
        <div className="flex gap-1 bg-[#F5F7FA] dark:bg-slate-800 rounded-lg p-1">
          {TABS.map(t => (
            <button key={t} onClick={() => setTab(t)}
              className={`px-4 py-2 text-sm font-medium rounded-md transition-all
                ${tab === t ? 'bg-white dark:bg-[#1A1D27] text-[#1877F2] shadow' : 'text-[#6B7280] hover:text-[#1A1A2E] dark:hover:text-slate-200'}`}>
              {t}
            </button>
          ))}
        </div>
        <div className="relative max-w-sm w-full">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-[#6B7280]" size={15} />
          <input className="input-field pl-9" placeholder="Filter results…"
            value={search} onChange={e => setSearch(e.target.value)} />
        </div>
      </div>

      {/* Table */}
      {loading ? <SkeletonTable rows={8} cols={5} /> : (
        <div className="card p-0 overflow-hidden">
          {tab === 'By User' && (
            filtered.length === 0 ? (
              <div className="py-16 text-center text-[#6B7280]">No records match your search</div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="bg-[#F5F7FA] dark:bg-slate-800 text-[10px] uppercase text-[#6B7280] font-bold tracking-widest">
                    <tr>
                      {['Learner', 'Department', 'Batch', 'Score', 'Status'].map(h => (
                        <th key={h} className="px-4 py-3 text-left">{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E5E7EB] dark:divide-slate-700">
                    {filtered.map((r, i) => (
                      <tr key={i} className="hover:bg-[#F5F7FA] dark:hover:bg-slate-800 transition-colors">
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-3">
                            <div className="w-8 h-8 rounded-full bg-[#1877F2] flex items-center justify-center text-white text-xs font-bold shrink-0">
                              {r.name?.charAt(0)?.toUpperCase()}
                            </div>
                            <div>
                              <p className="font-semibold text-[#1A1A2E] dark:text-slate-100">{r.name}</p>
                              <p className="text-[11px] text-[#6B7280]">{r.email}</p>
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-3 text-[#6B7280]">{r.department || 'Not Set'}</td>
                        <td className="px-4 py-3 text-[#6B7280]">{r.batch_name}</td>
                        <td className="px-4 py-3">
                          {r.last_score !== null ? (
                            <div className="flex items-center gap-2 min-w-[100px]">
                              <div className="flex-1 h-1.5 bg-[#E5E7EB] dark:bg-slate-700 rounded-full overflow-hidden">
                                <div className={`h-full rounded-full ${scoreColor(r.last_score)}`}
                                  style={{ width: `${parseFloat(r.last_score)}%` }} />
                              </div>
                              <span className={`text-xs font-bold ${scoreBadge(r.last_score).replace('badge-', 'text-').replace('green', '[#00C896]').replace('orange', '[#FF6B35]').replace('red', '[#FF4444]')}`}>
                                {parseFloat(r.last_score).toFixed(0)}%
                              </span>
                            </div>
                          ) : <span className="text-[#6B7280] text-xs">Not attempted</span>}
                        </td>
                        <td className="px-4 py-3">
                          <span className={r.last_score === null ? 'badge-grey' : parseFloat(r.last_score) >= 80 ? 'badge-green' : 'badge-red'}>
                            {r.last_score === null ? 'Pending' : parseFloat(r.last_score) >= 80 ? 'Passed' : 'Failed'}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )
          )}

          {tab === 'By Batch' && (
            batchData.length === 0 ? (
              <div className="py-16 text-center text-[#6B7280]">No batch data</div>
            ) : (
              <table className="w-full text-sm">
                <thead className="bg-[#F5F7FA] dark:bg-slate-800 text-[10px] uppercase text-[#6B7280] font-bold tracking-widest">
                  <tr>
                    {['Batch Name', 'Learners', 'Avg Score', 'Status'].map(h => (
                      <th key={h} className="px-4 py-3 text-left">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E5E7EB] dark:divide-slate-700">
                  {batchData.map((b, i) => (
                    <tr key={i} className="hover:bg-[#F5F7FA] dark:hover:bg-slate-800">
                      <td className="px-4 py-3 font-semibold text-[#1A1A2E] dark:text-slate-100">{b.batch}</td>
                      <td className="px-4 py-3 text-[#6B7280]">{b.users}</td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2 min-w-[100px]">
                          <div className="flex-1 h-1.5 bg-[#E5E7EB] dark:bg-slate-700 rounded-full overflow-hidden">
                            <div className={`h-full rounded-full ${scoreColor(b.avgScore)}`} style={{ width: `${b.avgScore}%` }} />
                          </div>
                          <span className="text-xs font-bold">{b.avgScore}%</span>
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <span className={b.avgScore >= 80 ? 'badge-green' : b.avgScore >= 60 ? 'badge-orange' : 'badge-red'}>
                          {b.avgScore >= 80 ? 'On Track' : b.avgScore >= 60 ? 'At Risk' : 'Needs Help'}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )
          )}

          {tab === 'By Course' && (
            courseReports.length === 0 ? (
              <div className="py-16 text-center text-[#6B7280]">No course data</div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="bg-[#F5F7FA] dark:bg-slate-800 text-[10px] uppercase text-[#6B7280] font-bold tracking-widest">
                    <tr>
                      {['Course Title', 'Learners', 'Completion', 'Avg Score', 'Status'].map(h => (
                        <th key={h} className="px-4 py-3 text-left">{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E5E7EB] dark:divide-slate-700">
                    {courseReports.filter(c => !search || c.title.toLowerCase().includes(search.toLowerCase())).map((c, i) => {
                      const completionRate = c.total_enrolled > 0 ? Math.round((c.completed_count / c.total_enrolled) * 100) : 0;
                      const avg = Math.round(c.avg_score || 0);
                      return (
                        <tr key={i} className="hover:bg-[#F5F7FA] dark:hover:bg-slate-800">
                          <td className="px-4 py-3 font-semibold text-[#1A1A2E] dark:text-slate-100">{c.title}</td>
                          <td className="px-4 py-3 text-[#6B7280]">{c.total_enrolled}</td>
                          <td className="px-4 py-3 min-w-[140px]">
                            <div className="flex items-center gap-2">
                              <div className="flex-1 h-1.5 bg-[#E5E7EB] dark:bg-slate-700 rounded-full overflow-hidden">
                                <div className="h-full bg-[#1877F2] rounded-full" style={{ width: `${completionRate}%` }} />
                              </div>
                              <span className="text-[10px] font-bold text-[#6B7280]">{completionRate}%</span>
                            </div>
                          </td>
                          <td className="px-4 py-3">
                            <span className={`text-xs font-bold ${scoreBadge(avg).replace('badge-', 'text-').replace('green', '[#00C896]').replace('orange', '[#FF6B35]').replace('red', '[#FF4444]')}`}>
                              {avg}%
                            </span>
                          </td>
                          <td className="px-4 py-3">
                            <span className={avg >= 80 ? 'badge-green' : avg >= 60 ? 'badge-orange' : 'badge-red'}>
                              {avg >= 80 ? 'Effective' : avg >= 60 ? 'Needs Review' : 'Critical'}
                            </span>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )
          )}
        </div>
      )}
    </div>
  );
};

export default Reports;
