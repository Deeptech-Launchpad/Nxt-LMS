import React, { useState, useEffect } from 'react';
import { useParams, useNavigate, NavLink } from 'react-router-dom';
import api from '../../api/api';
import { useToast } from '../../context/ToastContext';
import { ChevronLeft, Users, BookOpen, Download, CheckCircle2 } from 'lucide-react';
import { PageLoader } from '../../components/SkeletonLoader';

const progressColor = (pct) => pct >= 80 ? 'bg-[#00C896]' : pct >= 60 ? 'bg-[#FF6B35]' : 'bg-[#1877F2]';

const BatchDetail = () => {
  const { id }     = useParams();
  const navigate   = useNavigate();
  const { showToast } = useToast();
  const [batch, setBatch] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.get(`/batches/${id}`)
      .then(r => setBatch(r.data))
      .catch(() => { showToast({ type: 'error', message: 'Failed to load batch details' }); navigate('/sme/dashboard'); })
      .finally(() => setLoading(false));
  }, [id]);

  if (loading) return <PageLoader />;
  if (!batch) return null;

  const users   = batch.users   || [];
  const courses = batch.courses || [];

  const exportCSV = () => {
    const data = users.map(u => ({
      Name:       u.name,
      Email:      u.email,
      Department: u.department || 'Not Set',
      Progress:   `${u.progress_pct || 0}%`,
      Score:      u.last_score || 'N/A',
      Status:     parseFloat(u.last_score || 0) >= 80 ? 'Passed' : 'In Progress',
    }));
    const headers = Object.keys(data[0]).join(',');
    const rows    = data.map(r => Object.values(r).map(v => `"${v}"`).join(','));
    const csv     = [headers, ...rows].join('\n');
    const blob    = new Blob([csv], { type: 'text/csv' });
    const url     = URL.createObjectURL(blob);
    const a       = document.createElement('a');
    a.href = url; a.download = `batch_${id}_report.csv`; a.click();
  };

  return (
    <div className="space-y-5 max-w-5xl mx-auto">
      {/* Back nav */}
      <button onClick={() => navigate('/sme/dashboard')}
        className="flex items-center gap-2 text-[#6B7280] hover:text-[#1A1A2E] dark:hover:text-white text-sm font-medium">
        <ChevronLeft size={16} /> Back to Dashboard
      </button>

      {/* Header */}
      <div className="card">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
          <div>
            <h1 className="text-xl font-bold text-[#1A1A2E] dark:text-slate-100">{batch.batch_name}</h1>
            <p className="text-xs text-[#6B7280] mt-1">
              {batch.start_date ? new Date(batch.start_date).toLocaleDateString() : '—'}
              {' to '}
              {batch.end_date ? new Date(batch.end_date).toLocaleDateString() : '—'}
            </p>
            <div className="flex flex-wrap gap-3 mt-3">
              <span className="flex items-center gap-1 text-xs text-[#6B7280]"><Users size={12} /> {users.length} learners</span>
              <span className="flex items-center gap-1 text-xs text-[#6B7280]"><BookOpen size={12} /> {courses.length} courses</span>
            </div>
          </div>
          <div className="flex gap-2 shrink-0">
            <button onClick={exportCSV} className="btn-secondary text-sm"><Download size={15} /> Export</button>
            <NavLink to={`/sme/batches/${id}/edit`} className="btn-primary text-sm">Edit Batch</NavLink>
          </div>
        </div>
      </div>

      {/* Courses */}
      <div className="card">
        <h3 className="section-title mb-4">Courses in this Batch</h3>
        {courses.length === 0 ? (
          <p className="text-[#6B7280] text-sm text-center py-6">No courses mapped to this batch</p>
        ) : (
          <div className="space-y-2">
            {courses.map((c, i) => (
              <div key={c.id} className="flex items-center gap-3 p-3 bg-[#F5F7FA] dark:bg-slate-800 rounded-xl">
                <span className="w-6 h-6 rounded-full bg-[#1877F2] text-white text-xs font-bold flex items-center justify-center shrink-0">{i+1}</span>
                <p className="text-sm font-medium text-[#1A1A2E] dark:text-slate-100 flex-1 truncate">{c.title}</p>
                <span className="text-xs text-[#6B7280]">{c.file_type?.split('/')[1]?.toUpperCase() || 'FILE'}</span>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Users */}
      <div className="card">
        <h3 className="section-title mb-4">Enrolled Learners</h3>
        {users.length === 0 ? (
          <div className="py-12 text-center">
            <Users size={44} className="mx-auto text-[#E5E7EB] mb-3" />
            <p className="text-[#6B7280] text-sm">No learners enrolled yet</p>
          </div>
        ) : (
          <div className="space-y-3">
            {users.map(u => {
              const pct = u.progress_pct || 0;
              return (
                <div key={u.id} className="flex items-center gap-4 p-3 bg-[#F5F7FA] dark:bg-slate-800 rounded-xl">
                  <div className="w-9 h-9 rounded-full bg-[#1877F2] flex items-center justify-center text-white font-bold text-sm shrink-0">
                    {u.name?.charAt(0)?.toUpperCase()}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between">
                      <p className="text-sm font-semibold text-[#1A1A2E] dark:text-slate-100 truncate">{u.name}</p>
                      <span className="text-xs font-bold text-[#1877F2]">{pct}%</span>
                    </div>
                    <div className="h-1.5 w-full bg-[#E5E7EB] dark:bg-slate-700 rounded-full overflow-hidden mt-1">
                      <div className={`h-full rounded-full ${progressColor(pct)}`} style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                  {u.last_score !== null && u.last_score !== undefined && (
                    <span className={`text-xs font-bold px-2 py-0.5 rounded-lg shrink-0 ${parseFloat(u.last_score) >= 80 ? 'bg-emerald-100 text-emerald-700' : 'bg-red-100 text-red-700'}`}>
                      {parseFloat(u.last_score).toFixed(0)}%
                    </span>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};

export default BatchDetail;
