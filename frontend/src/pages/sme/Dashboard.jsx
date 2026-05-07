import React, { useState, useEffect } from 'react';
import api from '../../api/api';
import { useToast } from '../../context/ToastContext';
import { useNavigate } from 'react-router-dom';
import { BookOpen, Users, Layers, ClipboardCheck, Edit, Eye, Plus } from 'lucide-react';
import { SkeletonStatCard, SkeletonCard } from '../../components/SkeletonLoader';

const SMEDashboard = () => {
  const navigate = useNavigate();
  const { showToast } = useToast();
  const [batches, setBatches] = useState([]);
  const [courses, setCourses] = useState([]);
  const [pendingCount, setPendingCount] = useState(0);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      api.get('/batches'), 
      api.get('/courses'),
      api.get('/assessments/sme/stats')
    ])
      .then(([batchRes, courseRes, statsRes]) => {
        setBatches(batchRes.data);
        setCourses(courseRes.data);
        setPendingCount(statsRes.data.pending_count || 0);
      })
      .catch(() => showToast({ type: 'error', message: 'Failed to load dashboard data' }))
      .finally(() => setLoading(false));
  }, []);

  const statCards = [
    { 
      title: 'Courses Uploaded', 
      value: courses.length, 
      borderColor: 'border-l-[#1877F2]', 
      iconBg: 'bg-[#1877F2]', 
      icon: BookOpen, 
      path: '/sme/courses',
      description: 'Total number of courses you have published and are currently live for learners.'
    },
    { 
      title: 'Total Batches',    
      value: batches.length, 
      borderColor: 'border-l-[#00C896]', 
      iconBg: 'bg-[#00C896]', 
      icon: Layers, 
      path: '/sme/batches',
      description: 'The number of training batches that are currently using your course materials.'
    },
    { 
      title: 'Learners Enrolled', 
      value: batches.reduce((a, b) => a + Number(b.user_count || 0), 0), 
      borderColor: 'border-l-[#FF6B35]', 
      iconBg: 'bg-[#FF6B35]', 
      icon: Users, 
      path: '/sme/batches',
      description: 'Total count of unique employees currently enrolled in your training batches.'
    },
    { 
      title: 'Pending Validation', 
      value: pendingCount, 
      borderColor: 'border-l-[#FF4444]', 
      iconBg: 'bg-[#FF4444]', 
      icon: ClipboardCheck, 
      path: '/sme/review-queue',
      description: 'Assessment submissions awaiting your expert review and grading.'
    },
  ];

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

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      <div className="flex items-center justify-between">
        <h1 className="page-title">SME Dashboard</h1>
        <div className="flex gap-2">
          <button onClick={() => navigate('/sme/courses')} className="btn-secondary text-sm">
            < BookOpen size={15} /> Courses
          </button>
          <button onClick={() => navigate('/sme/batches')} className="btn-primary text-sm">
            <Plus size={15} /> New Batch
          </button>
        </div>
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
              onClick={() => navigate(c.path)}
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
    </div>
  );
};

export default SMEDashboard;
