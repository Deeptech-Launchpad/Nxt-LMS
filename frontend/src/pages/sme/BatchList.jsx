import React, { useState, useEffect } from 'react';
import api from '../../api/api';
import { useToast } from '../../context/ToastContext';
import { useNavigate } from 'react-router-dom';
import { Layers, Plus, Users, BookOpen, Eye, Edit, Trash2 } from 'lucide-react';
import { SkeletonCard } from '../../components/SkeletonLoader';

const BatchList = () => {
  const navigate = useNavigate();
  const { showToast } = useToast();
  const [batches, setBatches] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.get('/batches')
      .then(res => setBatches(res.data))
      .catch(() => showToast({ type: 'error', message: 'Failed to load batches' }))
      .finally(() => setLoading(false));
  }, []);

  const batchStatusColor = (status) => {
    if (status === 'active')    return 'badge-green';
    if (status === 'completed') return 'badge-blue';
    if (status === 'draft')     return 'badge-orange';
    return 'badge-grey';
  };

  const progressPct = (b) => {
    if (!b.total_courses || !b.completed_courses) return 0;
    return Math.round((b.completed_courses / b.total_courses) * 100);
  };

  const handleDeleteBatch = async (batchId) => {
    if (!window.confirm('Are you sure you want to delete this batch? All enrollment and progress data will be permanently removed.')) {
      return;
    }

    try {
      await api.delete(`/batches/${batchId}`);
      showToast({ type: 'success', message: 'Batch deleted successfully' });
      setBatches(batches.filter(b => b.id !== batchId));
    } catch (error) {
      console.error('Delete error:', error);
      showToast({ 
        type: 'error', 
        message: error.response?.data?.message || 'Failed to delete batch' 
      });
    }
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="page-title">Batches</h1>
          <p className="text-[#6B7280] text-sm mt-0.5">Manage and track all training batches</p>
        </div>
        <button onClick={() => navigate('/sme/batches/create')} className="btn-primary text-sm">
          <Plus size={15} /> Create Batch
        </button>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {[1,2,3,4].map(i => <SkeletonCard key={i} />)}
        </div>
      ) : batches.length === 0 ? (
        <div className="card py-16 flex flex-col items-center gap-3 text-center">
          <Layers size={48} className="text-[#E5E7EB]" />
          <p className="text-[16px] font-semibold text-[#1A1A2E] dark:text-slate-100">No batches created yet</p>
          <p className="text-sm text-[#6B7280]">Create your first batch to start enrolling learners</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {batches.map(batch => {
            const pct = progressPct(batch);
            return (
              <div key={batch.id} className="card hover:shadow-md transition-all">
                <div className="flex items-start justify-between gap-2 mb-3">
                  <div className="flex-1 min-w-0">
                    <h3 className="card-title truncate text-lg font-bold text-[#1A1A2E] dark:text-white">{batch.name}</h3>
                    <p className="text-xs text-[#6B7280] mt-0.5">
                      {batch.start_date ? new Date(batch.start_date).toLocaleDateString() : 'N/A'}
                      {' — '}
                      {batch.end_date ? new Date(batch.end_date).toLocaleDateString() : 'N/A'}
                    </p>
                  </div>
                  <span className={`shrink-0 ${batchStatusColor(batch.status || 'active')}`}>
                    {batch.status || 'active'}
                  </span>
                </div>

                <div className="flex gap-4 text-xs text-[#6B7280] mb-3 border-t border-b py-2 my-2 border-slate-100 dark:border-slate-800">
                  <div className="flex items-center gap-1 font-medium">
                    <Users size={14} className="text-indigo-500" /> {batch.user_count || 0} learners
                  </div>
                  <div className="flex items-center gap-1 font-medium">
                    <BookOpen size={14} className="text-emerald-500" /> {batch.course_count || 0} courses
                  </div>
                </div>

                {/* Progress bar */}
                <div>
                  <div className="flex justify-between text-[10px] text-[#6B7280] mb-1">
                    <span>Completion</span>
                    <span className="font-bold">{pct}%</span>
                  </div>
                  <div className="h-1.5 bg-[#E5E7EB] dark:bg-slate-700 rounded-full overflow-hidden">
                    <div
                      className={`h-full rounded-full ${pct >= 80 ? 'bg-[#00C896]' : pct >= 50 ? 'bg-[#FF6B35]' : 'bg-[#1877F2]'}`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>

                <div className="flex gap-2 mt-4">
                  <button onClick={() => navigate(`/sme/batches/${batch.id}`)}
                    className="btn-secondary flex-1 text-xs">
                    <Eye size={13} /> View
                  </button>
                  <button onClick={() => navigate(`/sme/batches/${batch.id}/edit`)}
                    className="btn-primary flex-1 text-xs">
                    <Edit size={13} /> Manage
                  </button>
                  <button onClick={() => handleDeleteBatch(batch.id)}
                    className="btn-danger p-2 aspect-square rounded-lg" title="Delete Batch">
                    <Trash2 size={13} />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default BatchList;
