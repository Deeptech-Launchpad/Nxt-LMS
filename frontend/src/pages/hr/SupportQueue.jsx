import React, { useState, useEffect } from 'react';
import api from '../../api/api';
import { useToast } from '../../context/ToastContext';
import { Headphones, CheckCircle2, ClipboardCheck, X, ChevronRight } from 'lucide-react';
import { ButtonSpinner, SkeletonCard } from '../../components/SkeletonLoader';

function exportToCSV(data, filename) {
  if (!data?.length) return;
  const headers = Object.keys(data[0]).join(',');
  const rows = data.map(row => Object.values(row).map(v => `"${String(v ?? '').replace(/"/g, '""')}"`).join(','));
  const blob = new Blob([[headers, ...rows].join('\n')], { type: 'text/csv' });
  const url  = URL.createObjectURL(blob);
  const a    = document.createElement('a');
  a.href = url; a.download = filename; a.click();
}

const AssignCourseModal = ({ userData, courses, onClose, onSuccess }) => {
  const { showToast } = useToast();
  const [reason, setReason]     = useState('');
  const [courseId, setCourseId] = useState('');
  const [saving, setSaving]     = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!courseId) { showToast({ type: 'error', message: 'Select a course first' }); return; }
    setSaving(true);
    try {
      await api.post('/courses/assign-extra', {
        userId:   userData.user_id,
        courseId: Number(courseId),
        batchId:  userData.batch_id,
        reason,
      });
      showToast({ type: 'success', message: 'Support course assigned successfully!' });
      onSuccess(); onClose();
    } catch (err) {
      showToast({ type: 'error', message: err.response?.data?.message || 'Failed to assign' });
    } finally { setSaving(false); }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm modal-backdrop">
      <div className="bg-white dark:bg-[#1A1D27] rounded-2xl w-full max-w-md shadow-2xl modal-content">
        <div className="flex items-center justify-between p-5 border-b border-[#E5E7EB] dark:border-slate-700">
          <h3 className="section-title">Assign Support Course</h3>
          <button onClick={onClose}><X size={20} className="text-[#6B7280]" /></button>
        </div>
        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          <div className="flex items-center gap-3 p-3 bg-[#F5F7FA] dark:bg-slate-800 rounded-xl">
            <div className="w-10 h-10 rounded-full bg-[#FF4444] flex items-center justify-center text-white font-bold">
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
            <label className="label-text mb-1.5 block">Reason</label>
            <textarea value={reason} onChange={e => setReason(e.target.value)}
              className="input-field h-24 resize-none" placeholder="Why is this extra course being assigned…" />
          </div>
          <div className="flex gap-3">
            <button type="button" onClick={onClose} className="btn-secondary flex-1">Cancel</button>
            <button type="submit" disabled={saving} className="btn-warning flex-1">
              {saving ? <ButtonSpinner /> : null} Assign
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

const FILTER_TABS = ['All', 'Pending Action', 'Resolved'];

const SupportQueue = () => {
  const { showToast } = useToast();
  const [queue, setQueue]   = useState([]);
  const [courses, setCourses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState('All');
  const [assignModal, setAssignModal] = useState(null);
  const [resolving, setResolving] = useState(null);

  const fetchData = async () => {
    try {
      // Source of truth = failed learners (same query the sidebar badge uses)
      // Enriched with existing extra_courses assignments so we know who is
      // already being helped vs. who still needs an action.
      const [reportsRes, assignmentsRes, coursesRes] = await Promise.all([
        api.get('/users/reports'),
        api.get('/courses/assign-extra'),
        api.get('/courses'),
      ]);

      const failed = (reportsRes.data || []).filter(
        u => u.last_score !== null && parseFloat(u.last_score) < 80
      );

      // Index assignments by user_id + batch_id so we can merge in O(n)
      const assignmentByKey = new Map();
      (assignmentsRes.data || []).forEach(a => {
        assignmentByKey.set(`${a.user_id}-${a.batch_id}`, a);
      });

      const merged = failed.map(f => {
        const a = assignmentByKey.get(`${f.user_id}-${f.batch_id}`);
        return {
          user_id:             f.user_id,
          name:                f.name,
          department:          f.department,
          batch_id:            f.batch_id,
          batch_name:          f.batch_name,
          last_score:          f.last_score,
          assignment_id:       a?.id,
          extra_course_title:  a?.extra_course_title,
          status:              a?.status,           // 'pending' | 'resolved' | undefined
        };
      });

      setQueue(merged);
      setCourses(coursesRes.data || []);
    } catch {
      showToast({ type: 'error', message: 'Failed to load support queue' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchData(); }, []);

  const markResolved = async (assignmentId) => {
    setResolving(assignmentId);
    try {
      await api.put(`/courses/assign-extra/${assignmentId}/resolve`);
      showToast({ type: 'success', message: 'Marked as resolved!' });
      fetchData();
    } catch {
      showToast({ type: 'error', message: 'Failed to mark as resolved' });
    } finally { setResolving(null); }
  };

  const filtered = queue.filter(item => {
    if (filter === 'Pending Action') return item.status !== 'resolved';
    if (filter === 'Resolved')      return item.status === 'resolved';
    return true;
  });

  return (
    <div className="space-y-5 max-w-4xl mx-auto">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="page-title flex items-center gap-2">
            Support Queue
            {queue.filter(q => q.status !== 'resolved').length > 0 && (
              <span className="badge-red">{queue.filter(q => q.status !== 'resolved').length}</span>
            )}
          </h1>
          <p className="text-[#6B7280] text-sm mt-0.5">Learners who need extra support after failing</p>
        </div>
        <button onClick={() => exportToCSV(filtered.map(q => ({ Name: q.name, Batch: q.batch_name, Score: q.last_score, Course: q.extra_course_title || 'Not assigned' })), 'support_queue.csv')} className="btn-secondary text-sm">
          Export
        </button>
      </div>

      {/* Filter tabs */}
      <div className="flex gap-1 bg-[#F5F7FA] dark:bg-slate-800 rounded-lg p-1 w-fit">
        {FILTER_TABS.map(t => (
          <button key={t} onClick={() => setFilter(t)}
            className={`px-4 py-2 text-sm font-medium rounded-md transition-all
              ${filter === t ? 'bg-white dark:bg-[#1A1D27] text-[#1877F2] shadow' : 'text-[#6B7280] hover:text-[#1A1A2E] dark:hover:text-slate-200'}`}>
            {t}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="space-y-3">{[1,2,3].map(i => <SkeletonCard key={i} />)}</div>
      ) : filtered.length === 0 ? (
        <div className="card py-20 flex flex-col items-center gap-3 text-center">
          <CheckCircle2 size={52} className="text-[#00C896]" />
          <p className="text-[16px] font-semibold text-[#1A1A2E] dark:text-slate-100">All learners are on track</p>
          <p className="text-sm text-[#6B7280]">No learners need support at this time</p>
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map(item => {
            const isResolved = item.status === 'resolved';
            return (
              <div
                key={`${item.user_id}-${item.batch_id}`}
                className={`card border-l-4 ${isResolved ? 'border-l-[#00C896]' : 'border-l-[#FF4444]'}`}
              >
                <div className="flex flex-col sm:flex-row sm:items-center gap-4">
                  <div className="flex items-center gap-3 flex-1 min-w-0">
                    <div className={`w-11 h-11 rounded-full flex items-center justify-center text-white font-bold text-sm shrink-0 ${isResolved ? 'bg-[#00C896]' : 'bg-[#FF4444]'}`}>
                      {item.name?.charAt(0)?.toUpperCase()}
                    </div>
                    <div className="min-w-0">
                      <p className="font-semibold text-[#1A1A2E] dark:text-slate-100 truncate">{item.name}</p>
                      <p className="text-xs text-[#6B7280] truncate">{item.department}</p>
                    </div>
                  </div>

                  <div className="flex-1 min-w-0">
                    <p className="text-xs text-[#6B7280]">Failed Batch</p>
                    <p className="text-sm font-medium text-[#1A1A2E] dark:text-slate-200 truncate">{item.batch_name}</p>
                    <span className="badge-red text-[10px] mt-1">{item.last_score}%</span>
                  </div>

                  <div className="flex-1 min-w-0">
                    <p className="text-xs text-[#6B7280]">Assigned Course</p>
                    <p className="text-sm font-medium text-[#1A1A2E] dark:text-slate-200 truncate">
                      {item.extra_course_title || <span className="text-[#6B7280]">Not assigned yet</span>}
                    </p>
                  </div>

                  <div className="flex gap-2 shrink-0">
                    {!isResolved && (
                      <button onClick={() => setAssignModal(item)} className="btn-warning text-xs px-3 py-2">
                        <ChevronRight size={13} /> {item.assignment_id ? 'Reassign' : 'Assign'}
                      </button>
                    )}
                    {item.assignment_id && (
                      <button
                        onClick={() => !isResolved && markResolved(item.assignment_id)}
                        disabled={isResolved || resolving === item.assignment_id}
                        className={`text-xs px-3 py-2 rounded-lg font-medium flex items-center gap-1 transition-all
                          ${isResolved ? 'bg-emerald-50 text-[#00C896] cursor-default' : 'btn-success'}`}
                      >
                        {resolving === item.assignment_id ? <ButtonSpinner /> : <CheckCircle2 size={13} />}
                        {isResolved ? 'Resolved' : 'Resolve'}
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {assignModal && (
        <AssignCourseModal
          userData={assignModal}
          courses={courses}
          onClose={() => setAssignModal(null)}
          onSuccess={fetchData}
        />
      )}
    </div>
  );
};

export default SupportQueue;
