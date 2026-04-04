import React, { useState, useEffect } from 'react';
import api from '../../api/api';
import { useAuth } from '../../context/AuthContext';
import {
  CheckCircle2, Lock, PlayCircle, Star, Award, Download,
  LayoutList, LayoutGrid, ChevronRight, Clock, X, Layers
} from 'lucide-react';
import { NavLink } from 'react-router-dom';
import { SkeletonCard, SkeletonStatCard } from '../../components/SkeletonLoader';

// ── Announcement Banner ──────────────────────────────────────────────────────
const AnnouncementBanner = () => {
  const [announcements, setAnnouncements] = useState([]);
  const [dismissed, setDismissed] = useState(() => {
    try { return JSON.parse(localStorage.getItem('dismissed_announcements') || '[]'); }
    catch { return []; }
  });

  useEffect(() => {
    api.get('/announcements').then(r => setAnnouncements(r.data || [])).catch(() => {});
  }, []);

  const dismiss = (id) => {
    const next = [...dismissed, id];
    setDismissed(next);
    localStorage.setItem('dismissed_announcements', JSON.stringify(next));
  };

  const visible = announcements.filter(a => a.is_active && !dismissed.includes(a.id));
  if (visible.length === 0) return null;

  return (
    <div className="space-y-2 mb-4">
      {visible.map(a => (
        <div key={a.id}
          className="flex items-start gap-3 px-4 py-3 bg-[#1877F2]/10 border border-[#1877F2]/30
            rounded-xl text-sm dark:bg-[#1877F2]/5 dark:border-[#1877F2]/20">
          <div className="w-5 h-5 rounded-full bg-[#1877F2] flex items-center justify-center shrink-0 mt-0.5">
            <span className="text-white text-[10px] font-bold">!</span>
          </div>
          <div className="flex-1">
            <p className="font-semibold text-[#1A1A2E] dark:text-slate-100">{a.title}</p>
            <p className="text-[#6B7280] dark:text-slate-400 mt-0.5">{a.message}</p>
          </div>
          <button onClick={() => dismiss(a.id)}
            className="text-[#6B7280] hover:text-[#1A1A2E] dark:hover:text-white transition-colors shrink-0">
            <X size={16} />
          </button>
        </div>
      ))}
    </div>
  );
};

// ── Status node styles ────────────────────────────────────────────────────────
const nodeStyle = {
  completed:   { circle: 'bg-[#00C896] text-white', border: 'border-l-[#00C896]', chip: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300' },
  in_progress: { circle: 'bg-[#1877F2] text-white timeline-node-pulse', border: 'border-l-[#1877F2]', chip: 'bg-blue-100 text-blue-700 dark:bg-blue-900/40 dark:text-blue-300' },
  pending:     { circle: 'bg-slate-200 dark:bg-slate-700 text-slate-400', border: 'border-l-slate-200 dark:border-l-slate-700 opacity-70', chip: 'bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400' },
  extra:       { circle: 'bg-[#FF6B35] text-white', border: 'border-l-[#FF6B35]', chip: 'bg-orange-100 text-orange-700 dark:bg-orange-900/40 dark:text-orange-300' },
};

const getGreeting = () => {
  const h = new Date().getHours();
  if (h < 12) return 'Good Morning';
  if (h < 17) return 'Good Afternoon';
  return 'Good Evening';
};

// ── Progress bar color ────────────────────────────────────────────────────────
const progressColor = (pct) => {
  if (pct >= 80) return 'bg-[#00C896]';
  if (pct >= 60) return 'bg-[#FF6B35]';
  return 'bg-[#FF4444]';
};



// ── Section Helper ────────────────────────────────────────────────────────────
const CourseSection = ({ title, count, icon: Icon, color, children, onEmptyMsg }) => {
  if (count === 0 && !onEmptyMsg) return null;
  
  return (
    <div className="mb-10 animate-in fade-in slide-in-from-bottom-4 duration-700">
      <div className="flex items-center gap-3 mb-5">
        <div className={`w-10 h-10 rounded-xl ${color} flex items-center justify-center shadow-sm`}>
          <Icon size={20} className="text-white" />
        </div>
        <div>
          <h3 className="text-[17px] font-bold text-[#1A1A2E] dark:text-slate-100 flex items-center gap-2">
            {title}
            {count > 0 && (
              <span className="bg-slate-100 dark:bg-slate-800 text-slate-500 text-[11px] font-bold px-2 py-0.5 rounded-full border border-slate-200 dark:border-slate-700">
                {count}
              </span>
            )}
          </h3>
        </div>
      </div>
      
      {count === 0 ? (
        <div className="p-10 border-2 border-dashed border-slate-200 dark:border-slate-800 rounded-2xl text-center">
           <p className="text-sm text-slate-400">{onEmptyMsg}</p>
        </div>
      ) : children}
    </div>
  );
};

const UserDashboard = () => {
  const { user } = useAuth();
  const [data, setData]     = useState({ enrollments: [], progress: [], certificates: [] });
  const [loading, setLoading] = useState(true);
  const [viewMode, setViewMode] = useState(() => localStorage.getItem('lms_view') || 'timeline');
  const [activeTab, setActiveTab] = useState('ongoing');

  useEffect(() => {
    api.get('/users/progress')
      .then(r => {
        setData(r.data);
        const prog = r.data.progress || [];
        // Auto-switch to "New" if nothing is in progress
        if (prog.filter(p => p.status === 'in_progress').length === 0 && 
            prog.filter(p => p.status === 'pending').length > 0) {
          setActiveTab('new');
        } else if (prog.length > 0 && prog.every(p => p.status === 'completed')) {
          setActiveTab('completed');
        }
      })
      .catch(console.error)
      .finally(() => setLoading(false));
  }, []);

  const { progress, certificates } = data;
  const ongoing   = progress.filter(p => p.status === 'in_progress');
  const newArrivals = progress.filter(p => p.status === 'pending');
  const completedCourses = progress.filter(p => p.status === 'completed');
  
  const completedCount = completedCourses.length;
  const inProgressCount = ongoing.length;
  const totalCount = progress.length;
  const overallPct = totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0;

  const switchView = (mode) => {
    setViewMode(mode);
    localStorage.setItem('lms_view', mode);
  };

  if (loading) return (
    <div className="space-y-6">
      <AnnouncementBanner />
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {[1,2,3].map(i => <SkeletonStatCard key={i} />)}
      </div>
      <div className="space-y-4">{[1,2,3].map(i => <SkeletonCard key={i} />)}</div>
    </div>
  );

  return (
    <div className="space-y-6 max-w-5xl mx-auto pb-12">
      <AnnouncementBanner />

      {/* ── Welcome Section ── */}
      <div className="card">
        <div className="flex flex-col sm:flex-row sm:items-center gap-6">
          <div className="flex-1">
            <p className="text-[#6B7280] text-sm font-medium">{getGreeting()}</p>
            <h1 className="text-[24px] font-extrabold text-[#1A1A2E] dark:text-slate-100 mt-1">
              Welcome back, {user?.name?.split(' ')[0]} 👋
            </h1>
            {data.enrollments?.[0]?.batch_name && (
              <div className="flex items-center gap-2 mt-3">
                <span className="px-3 py-1 bg-[#1877F2]/10 text-[#1877F2] text-[11px] font-bold rounded-full border border-[#1877F2]/20">
                  {data.enrollments[0].batch_name}
                </span>
                {newArrivals.length > 0 && (
                   <span className="px-3 py-1 bg-amber-100 text-amber-700 text-[11px] font-bold rounded-full border border-amber-200 animate-pulse">
                     {newArrivals.length} New Courses
                   </span>
                )}
              </div>
            )}
          </div>

          <div className="flex flex-col gap-2 min-w-[240px] bg-slate-50 dark:bg-slate-800/50 p-4 rounded-2xl border border-slate-100 dark:border-slate-800">
            <div className="flex justify-between text-xs text-[#6B7280]">
              <span className="font-bold uppercase tracking-wider">{completedCount} / {totalCount} completed</span>
              <span className="font-black text-[#1877F2] text-sm">{overallPct}%</span>
            </div>
            <div className="h-2.5 w-full bg-[#E5E7EB] dark:bg-slate-700 rounded-full overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-[#1877F2] to-[#00C896] rounded-full transition-all duration-1000"
                style={{ width: `${overallPct}%` }}
              />
            </div>
          </div>
        </div>
      </div>

      {/* ── Stat Mini Cards ── */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div 
          onClick={() => setActiveTab('ongoing')}
          className="stat-card border-l-[#1877F2] flex items-center gap-4 group hover:border-l-8 transition-all cursor-pointer hover:shadow-md"
          data-tooltip="Learning modules that you are currently working on and have not yet finished."
        >
          <div className="w-12 h-12 rounded-2xl bg-blue-50 dark:bg-blue-900/20 flex items-center justify-center group-hover:scale-110 transition-transform">
            <PlayCircle size={22} className="text-[#1877F2]" />
          </div>
          <div>
            <p className="text-[28px] font-black text-[#1A1A2E] dark:text-slate-100 leading-none">{inProgressCount}</p>
            <p className="text-[11px] font-bold text-slate-500 uppercase mt-1.5 tracking-wide">Ongoing Course</p>
          </div>
        </div>
        <div 
          onClick={() => setActiveTab('new')}
          className="stat-card border-l-amber-400 flex items-center gap-4 group hover:border-l-8 transition-all cursor-pointer hover:shadow-md"
          data-tooltip="Courses and assessments that have been recently assigned to you and not yet started."
        >
          <div className="w-12 h-12 rounded-2xl bg-amber-50 dark:bg-amber-900/20 flex items-center justify-center group-hover:scale-110 transition-transform">
            <Layers size={22} className="text-amber-500" />
          </div>
          <div>
            <p className="text-[28px] font-black text-[#1A1A2E] dark:text-slate-100 leading-none">{newArrivals.length}</p>
            <p className="text-[11px] font-bold text-slate-500 uppercase mt-1.5 tracking-wide">New Course</p>
          </div>
        </div>
        <div 
          onClick={() => setActiveTab('completed')}
          className="stat-card border-l-[#00C896] flex items-center gap-4 group hover:border-l-8 transition-all cursor-pointer hover:shadow-md"
          data-tooltip="Modules where you have successfully passed the assessment and met all requirements."
        >
          <div className="w-12 h-12 rounded-2xl bg-emerald-50 dark:bg-emerald-900/20 flex items-center justify-center group-hover:scale-110 transition-transform">
            <CheckCircle2 size={22} className="text-[#00C896]" />
          </div>
          <div>
            <p className="text-[28px] font-black text-[#1A1A2E] dark:text-slate-100 leading-none">{completedCount}</p>
            <p className="text-[11px] font-bold text-slate-500 uppercase mt-1.5 tracking-wide">Completed Course</p>
          </div>
        </div>
      </div>

      {/* ── Learning Path Header & Tabs ── */}
      <div className="pt-6 border-t border-slate-100 dark:border-slate-800">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-8">
          <div className="flex bg-slate-100/50 dark:bg-slate-800/50 p-1.5 rounded-2xl w-fit border border-slate-200/50 dark:border-slate-700/50">
            <button
              onClick={() => setActiveTab('ongoing')}
              className={`flex items-center gap-2.5 px-6 py-2.5 rounded-xl text-sm font-bold transition-all duration-300 ${
                activeTab === 'ongoing' 
                ? 'bg-white dark:bg-slate-700 text-[#1877F2] shadow-sm' 
                : 'text-slate-500 hover:text-slate-700'
              }`}
            >
              <PlayCircle size={18} />
              Ongoing Course
              {ongoing.length > 0 && (
                <span className={`ml-1 px-2 py-0.5 rounded-md text-[10px] ${activeTab === 'ongoing' ? 'bg-blue-100 text-blue-600' : 'bg-slate-200 text-slate-500'}`}>
                  {ongoing.length}
                </span>
              )}
            </button>
            <button
              onClick={() => setActiveTab('new')}
              className={`flex items-center gap-2.5 px-6 py-2.5 rounded-xl text-sm font-bold transition-all duration-300 ${
                activeTab === 'new' 
                ? 'bg-white dark:bg-slate-700 text-amber-600 shadow-sm' 
                : 'text-slate-500 hover:text-slate-700'
              }`}
            >
              <Layers size={18} />
              New Course
              {newArrivals.length > 0 && (
                <span className={`ml-1 px-2 py-0.5 rounded-md text-[10px] ${activeTab === 'new' ? 'bg-amber-100 text-amber-600' : 'bg-slate-200 text-slate-500'}`}>
                  {newArrivals.length}
                </span>
              )}
            </button>
            <button
              onClick={() => setActiveTab('completed')}
              className={`flex items-center gap-2.5 px-6 py-2.5 rounded-xl text-sm font-bold transition-all duration-300 ${
                activeTab === 'completed' 
                ? 'bg-white dark:bg-slate-700 text-emerald-600 shadow-sm' 
                : 'text-slate-500 hover:text-slate-700'
              }`}
            >
              <Award size={18} />
              Completed Course
              {completedCourses.length > 0 && (
                <span className={`ml-1 px-2 py-0.5 rounded-md text-[10px] ${activeTab === 'completed' ? 'bg-emerald-100 text-emerald-600' : 'bg-slate-200 text-slate-500'}`}>
                  {completedCourses.length}
                </span>
              )}
            </button>
          </div>

          <div className="flex items-center gap-4 self-end">
            <span className="text-[11px] font-black text-slate-400 uppercase tracking-widest hidden md:inline">View Mode</span>
            <div className="flex items-center gap-1 bg-slate-100 dark:bg-slate-800 rounded-xl p-1 border border-slate-200 dark:border-slate-700">
              <button onClick={() => switchView('timeline')} className={`p-2 rounded-lg transition-all ${viewMode === 'timeline' ? 'bg-white dark:bg-slate-700 shadow text-[#1877F2]' : 'text-[#6B7280] hover:bg-white/50'}`}>
                <LayoutList size={16} />
              </button>
              <button onClick={() => switchView('grid')} className={`p-2 rounded-lg transition-all ${viewMode === 'grid' ? 'bg-white dark:bg-slate-700 shadow text-[#1877F2]' : 'text-[#6B7280] hover:bg-white/50'}`}>
                <LayoutGrid size={16} />
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* ── Slide Content Area ── */}
      <div key={activeTab} className="min-h-[400px] animate-in fade-in slide-in-from-right-8 duration-500">
        {activeTab === 'ongoing' && (
          <CourseSection title="Currently Learning" count={ongoing.length} icon={PlayCircle} color="bg-[#1877F2]" onEmptyMsg={progress.length > 0 ? "You have no active courses. Check the 'New Content' tab!" : null}>
            {viewMode === 'timeline' ? <TimelineView progress={ongoing} offset={0} /> : <GridView progress={ongoing} offset={0} />}
          </CourseSection>
        )}

        {activeTab === 'new' && (
          <CourseSection title="New Courses Arrived" count={newArrivals.length} icon={Layers} color="bg-amber-500" onEmptyMsg="No new courses at the moment. You're all caught up!">
            {viewMode === 'timeline' ? <TimelineView progress={newArrivals} offset={0} /> : <GridView progress={newArrivals} offset={0} />}
          </CourseSection>
        )}

        {activeTab === 'completed' && (
          <CourseSection title="Your Achievements" count={completedCourses.length} icon={Award} color="bg-[#00C896]" onEmptyMsg="Finish your first course to see it here!">
            {viewMode === 'timeline' ? <TimelineView progress={completedCourses} offset={0} /> : <GridView progress={completedCourses} offset={0} />}
          </CourseSection>
        )}
      </div>

      {progress.length === 0 && (
         <div className="card py-16 flex flex-col items-center gap-3 text-center bg-slate-50 border-2 border-dashed border-slate-200">
           <Layers size={48} className="text-slate-300" />
           <p className="text-[16px] font-bold text-slate-700">No courses assigned yet</p>
           <p className="text-sm text-slate-500 max-w-xs mx-auto">You'll see your training path here once your HR team enrolls you in a batch.</p>
         </div>
      )}
    </div>
  );
};

// ── Timeline component ────────────────────────────────────────────────────────
const TimelineView = ({ progress, offset = 0 }) => (
  <div className="relative pl-12 space-y-4">
    {/* Vertical connector line */}
    {progress.length > 1 && (
      <div className="timeline-connector" style={{ top: 24, bottom: 24 }} />
    )}

    {progress.map((item, idx) => {
      const isExtra = item.is_extra;
      const status  = isExtra ? 'extra' : item.status;
      const styles  = nodeStyle[status] || nodeStyle.pending;

      return (
        <div key={item.id} className="relative flex gap-4">
          {/* Node circle */}
          <div className={`absolute -left-12 w-10 h-10 rounded-full flex items-center justify-center z-10 shrink-0 shadow-sm border-4 border-[#F8FAFC] dark:border-[#0F172A] ${styles.circle}`}>
            {status === 'completed'   && <CheckCircle2 size={18} strokeWidth={2.5} />}
            {status === 'in_progress' && <PlayCircle size={18} strokeWidth={2.5} />}
            {status === 'pending'     && <Lock size={16} />}
            {status === 'extra'       && <Star size={18} />}
          </div>

          {/* Course card */}
          <div className={`flex-1 card border-l-4 ${styles.border} p-4 transition-all hover:shadow-lg hover:-translate-y-0.5 group`}>
            <div className="flex flex-col sm:flex-row sm:items-start gap-4 justify-between">
              <div className="flex-1 min-w-0">
                {/* Meta row */}
                <div className="flex items-center gap-2 mb-2 flex-wrap text-xs">
                  <span className="font-black text-slate-400 uppercase tracking-tighter">Module {offset + idx + 1}</span>
                  <span className={`px-2 py-0.5 rounded-md text-[10px] font-black uppercase tracking-tight ${styles.chip}`}>
                    {status === 'extra' ? 'Special Assignment' : status.replace('_', ' ')}
                  </span>
                  {isExtra && (
                    <span className="px-2 py-0.5 rounded-md text-[10px] font-black uppercase tracking-tight bg-orange-100 text-[#FF6B35]">
                      HR Allocated
                    </span>
                  )}
                </div>

                <h3 className={`text-[17px] font-bold ${status === 'pending' ? 'text-[#6B7280]' : 'text-[#1A1A2E] dark:text-slate-100'} group-hover:text-[#1877F2] transition-colors`}>
                  {item.course_title}
                </h3>

                {status === 'in_progress' && (
                  <p className={`text-xs mt-1 font-semibold ${item.total_lessons > 0 && Math.round((item.completed_lessons / item.total_lessons) * 100) === 100 ? 'text-[#FF6B35] animate-pulse' : 'text-[#1877F2]'}`}>
                    {item.total_lessons > 0 && Math.round((item.completed_lessons / item.total_lessons) * 100) === 100 
                      ? 'Course completed. Please attend assessment' 
                      : 'Course is ongoing'}
                  </p>
                )}

                {/* Granular Progress Info */}
                {status !== 'pending' && item.total_lessons > 0 && (
                  <div className="mt-4">
                    <div className="flex justify-between text-[11px] font-extrabold text-slate-500 mb-2 uppercase tracking-tighter">
                      <span>{item.completed_lessons} / {item.total_lessons} Lessons</span>
                      <span className="text-[#1877F2]">{Math.round((item.completed_lessons/item.total_lessons)*100)}%</span>
                    </div>
                    <div className="h-1.5 w-full bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                      <div className={`h-full ${status === 'completed' ? 'bg-[#00C896]' : 'bg-[#1877F2]' } rounded-full transition-all duration-700`} 
                        style={{ width: `${(item.completed_lessons / item.total_lessons) * 100}%` }} />
                    </div>
                  </div>
                )}

                {/* Score / Sub-info */}
                {status === 'completed' && item.last_score && (
                  <div className="mt-3 flex items-center gap-2">
                    <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Graded Score</span>
                    <span className={`px-2 py-0.5 rounded font-black text-[12px] ${progressColor(parseFloat(item.last_score))} text-white shadow-sm`}>
                      {parseFloat(item.last_score).toFixed(0)}%
                    </span>
                  </div>
                )}
                
                {status === 'pending' && (
                  <div className="mt-2 flex items-center gap-1.5 text-slate-400">
                     <Clock size={12} />
                     <p className="text-xs font-medium italic">Available to start anytime</p>
                  </div>
                )}
              </div>

              {/* Action button */}
              <div className="shrink-0 pt-1">
                {status === 'completed' && (
                  <NavLink to={`/user/course/${item.course_id}`} className="btn-secondary text-xs px-4 py-2 font-bold shadow-sm">
                    Revisit Content
                  </NavLink>
                )}
                {status === 'in_progress' && (
                  <NavLink to={`/user/course/${item.course_id}`} className="btn-primary text-xs px-5 py-2 font-bold shadow-md shadow-blue-200 dark:shadow-none flex items-center gap-1.5">
                    Continue <ChevronRight size={14} strokeWidth={3} />
                  </NavLink>
                )}
                {(status === 'pending' || status === 'extra') && (
                  <NavLink to={`/user/course/${item.course_id}`} className="px-5 py-2 bg-slate-900 dark:bg-white text-white dark:text-slate-900 rounded-xl text-xs font-bold hover:opacity-90 transition-opacity flex items-center gap-1.5 shadow-md">
                    Take Course <PlayCircle size={14} />
                  </NavLink>
                )}
              </div>
            </div>
          </div>
        </div>
      );
    })}
  </div>
);

// ── Grid component ────────────────────────────────────────────────────────────
const GridView = ({ progress, offset = 0 }) => (
  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
    {progress.map((item, idx) => {
      const status = item.is_extra ? 'extra' : item.status;
      const styles = nodeStyle[status] || nodeStyle.pending;

      return (
        <div key={item.id} className={`card flex flex-col border-l-4 ${styles.border} hover:shadow-xl transition-all hover:-translate-y-1 group`}>
          <div className="flex items-start justify-between mb-4">
            <span className="font-black text-[10px] text-slate-400 uppercase tracking-tighter">Module {offset + idx + 1}</span>
            <span className={`px-2 py-0.5 rounded text-[10px] font-black uppercase tracking-tight ${styles.chip}`}>
              {status.replace('_', ' ')}
            </span>
          </div>
          
          <h4 className="text-[16px] font-bold text-[#1A1A2E] dark:text-slate-100 mb-1 line-clamp-2 min-h-[48px] leading-tight group-hover:text-[#1877F2] transition-colors">
            {item.course_title}
          </h4>

          {status === 'in_progress' && (
            <p className={`text-xs font-semibold mb-3 ${item.total_lessons > 0 && Math.round((item.completed_lessons / item.total_lessons) * 100) === 100 ? 'text-[#FF6B35] animate-pulse' : 'text-[#1877F2]'}`}>
              {item.total_lessons > 0 && Math.round((item.completed_lessons / item.total_lessons) * 100) === 100 
                ? 'Course completed. Please attend assessment' 
                : 'Course is ongoing'}
            </p>
          )}
          
          <div className="mt-auto">
            {item.total_lessons > 0 && (
              <div className="mb-5">
                <div className="flex justify-between text-[10px] font-black text-slate-500 mb-2 uppercase tracking-tighter">
                  <span>{item.completed_lessons}/{item.total_lessons} Lessons</span>
                  <span className="text-[#1877F2]">{Math.round((item.completed_lessons/item.total_lessons)*100)}%</span>
                </div>
                <div className="h-1.5 w-full bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                  <div className={`h-full rounded-full transition-all duration-700 ${status === 'completed' ? 'bg-[#00C896]' : 'bg-[#1877F2]'}`} 
                    style={{ width: `${(item.completed_lessons / item.total_lessons) * 100}%` }} />
                </div>
              </div>
            )}

            <NavLink to={`/user/course/${item.course_id}`}
              className={`block w-full text-center text-[12px] font-bold py-2.5 rounded-xl transition-all shadow-sm
                ${status === 'completed' ? 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100' :
                  status === 'in_progress' ? 'bg-[#1877F2] text-white hover:opacity-90 shadow-blue-100' :
                  'bg-slate-900 text-white hover:bg-slate-800'}`}>
              {status === 'completed' ? 'Review Content' : status === 'in_progress' ? 'Continue Now' : 'Start Course'}
            </NavLink>
          </div>
        </div>
      );
    })}
  </div>
);

export default UserDashboard;
