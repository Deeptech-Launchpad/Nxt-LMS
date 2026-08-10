import React, { useState, useEffect, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import api from '../../api/api';
import { useToast } from '../../context/ToastContext';
import ReactPlayer from 'react-player';
import { PageLoader } from '../../components/SkeletonLoader';
import { 
  ArrowLeft, CheckCircle2, Lock, Video, 
  FileText, Brain, ChevronDown, ChevronRight, Download, ExternalLink,
  ClipboardList
} from 'lucide-react';
import { motion } from 'framer-motion';
import AssessmentQuiz from './AssessmentQuiz';

const CourseViewer = () => {
  const { courseId } = useParams();
  const navigate = useNavigate();
  const { showToast } = useToast();
  const { user } = useAuth();

  const [loading, setLoading] = useState(true);
  const [course, setCourse] = useState(null);
  const [progressData, setProgressData] = useState(null);
  
  // State: 'lesson' | 'knowledge_check' | 'final_assessment' | 'completion_screen' | 'empty'
  const [viewState, setViewState] = useState('lesson');
  const [currentChapterId, setCurrentChapterId] = useState(null);
  const [currentLessonId, setCurrentLessonId] = useState(null);
  
  const [expandedChapters, setExpandedChapters] = useState({});
  const [readProgress, setReadProgress] = useState(0); // 0-100
  
  const selectedLessonRef = useRef(null);
  const readTimerRef = useRef(null);
  const contentAreaRef = useRef(null);

  const [attempts, setAttempts] = useState([]);

  // Initial load behaviour
  useEffect(() => {
    fetchCourseAndProgress(true, null);
  }, [courseId]);

  // Handle Sidebar Auto-Scroll
  useEffect(() => {
    if (selectedLessonRef.current) {
      selectedLessonRef.current.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  }, [currentLessonId, viewState]);

  const fetchCourseAndProgress = async (isInitialLoad = false, advanceAfterFetch = false) => {
    try {
      const [crsRes, progRes, finalAssRes] = await Promise.all([
        api.get(`/courses/${courseId}`),
        api.get(`/courses/${courseId}/my-progress`),
        api.get(`/assessments/${courseId}`).catch(() => ({ data: null }))
      ]);

      const crs = crsRes.data;
      if (finalAssRes.data) {
        crs.has_assessment = true;
        crs.assessmentId = finalAssRes.data.id;
        
        // Also fetch user attempts for UI display on completion screen
        api.get(`/assessments/my-attempts/${finalAssRes.data.id}`)
           .then(r => setAttempts(r.data || []))
           .catch(() => setAttempts([]));
      }
      setCourse(crs);
      
      const pd = progRes.data;
      setProgressData(pd);

      if (pd.chapters.length === 0) {
        setViewState('empty');
        setLoading(false);
        return;
      }

      // Check if EVERYTHING is completed immediately
      const isFullyDone = checkFullyDone(pd);
      if (isFullyDone && isInitialLoad) {
         setViewState('completion_screen');
         setExpandedChapters({});
         setLoading(false);
         return;
      }

      if (isInitialLoad) {
        // Find best resume point
        let targetChap = null;
        let targetLess = null;
        let targetView = 'lesson';
        
        for (const ch of pd.chapters) {
          if (!ch.is_unlocked) continue;
          
          const pendingLesson = ch.lessons.find(l => !l.is_completed);
          if (pendingLesson) {
             targetLess = pendingLesson;
             targetChap = ch;
             targetView = 'lesson';
             break;
          }
          
          if (ch.knowledge_check_exists && !ch.knowledge_check_passed) {
             targetChap = ch;
             targetView = 'knowledge_check';
             break;
          }
        }
        
        // If everything unlocked is completed, just go to the very last available item
        if (!targetChap) {
          const lastChap = pd.chapters.filter(c => c.is_unlocked).pop();
          targetChap = lastChap;
          if (lastChap.knowledge_check_exists) {
            targetView = 'knowledge_check';
          } else if (lastChap.lessons.length > 0) {
            targetLess = lastChap.lessons[lastChap.lessons.length - 1];
          }
        }

        if (targetChap) {
          setCurrentChapterId(targetChap.id);
          if (targetLess) setCurrentLessonId(targetLess.id);
          
          setViewState(targetView);
          
          // Collapse all, expand target
          const newExp = {};
          pd.chapters.forEach(c => newExp[c.id] = false);
          // Exception: "completed chapters stay collapsed unless user explicitly clicks to expand them"
          // We only expand the target active chapter
          newExp[targetChap.id] = true;
          setExpandedChapters(newExp);
        }
      } else if (advanceAfterFetch) {
         // Auto advance based on newly fetched progress
         smartAutoAdvance(pd);
      }
    } catch (err) {
      console.error(err);
      showToast({ type: 'error', message: 'Failed to load course' });
      const dashboardPath = user?.role === 'sme' ? '/sme/dashboard' 
                         : user?.role === 'trainer' ? '/trainer/dashboard'
                         : user?.role === 'hr' ? '/hr/dashboard'
                         : '/user/dashboard';
      navigate(dashboardPath);
    } finally {
      setLoading(false);
    }
  };

  const checkFullyDone = (pd) => {
    for (const c of pd.chapters) {
      if (!c.all_lessons_completed) return false;
      if (c.knowledge_check_exists && !c.knowledge_check_passed) return false;
    }
    return true;
  };

  const getFlatNavItems = (pd) => {
    const items = [];
    (pd?.chapters || []).forEach(c => {
      c.lessons.forEach(l => {
        items.push({ type: 'lesson', chapter: c, lesson: l });
      });
      if (c.knowledge_check_exists) {
        items.push({ type: 'knowledge_check', chapter: c });
      }
    });
    return items;
  };

  const smartAutoAdvance = (pd) => {
    if (checkFullyDone(pd)) {
      setViewState('completion_screen');
      setExpandedChapters({});
      return;
    }
    
    const items = getFlatNavItems(pd);
    const currIdx = items.findIndex(i => 
      (viewState === 'lesson' && i.type === 'lesson' && i.lesson?.id === currentLessonId) ||
      (viewState === 'knowledge_check' && i.type === 'knowledge_check' && i.chapter.id === currentChapterId)
    );
    
    if (currIdx !== -1 && currIdx < items.length - 1) {
      const next = items[currIdx + 1];
      const nextChap = pd.chapters.find(c => c.id === next.chapter.id);
      if (nextChap && nextChap.is_unlocked) {
        selectItem(next.type, next.chapter.id, next.lesson?.id, pd);
      }
    }
  };

  const markLessonComplete = async (lessonId) => {
    if (user?.role !== 'user') return; // Admins/SMEs don't track progress
    if (!progressData) return;
    const c = progressData.chapters.find(ch => ch.lessons.some(l => l.id === lessonId));
    const l = c?.lessons.find(ls => ls.id === lessonId);
    
    // Safety check - do not mark an already completed lesson
    if (!l || l.is_completed) return;
    
    try {
      await api.put(`/lessons/${lessonId}/complete`);
      
      // Update local sidebar UI instantly to show green check
      setProgressData(prev => {
        const pd = { ...prev };
        const chap = pd.chapters.find(ch => ch.id === c.id);
        const les = chap.lessons.find(ls => ls.id === lessonId);
        les.is_completed = true;
        return pd;
      });

      showToast({ type: 'success', message: 'Module completed! ✅' });

      // Fetch fresh progress (in case knowledge checks or next chapters unlocked) but DO NOT auto-advance
      setTimeout(() => {
        fetchCourseAndProgress(false, false); 
      }, 1500);

    } catch (err) {
      console.error(err);
      showToast({ type: 'error', message: 'Failed to mark complete' });
    }
  };

  const selectItem = (type, chapterId, lessonId = null, explicitPd = null) => {
    const pd = explicitPd || progressData;
    const chapList = pd?.chapters || [];
    const chap = chapList.find(c => c.id === chapterId);
    if (!chap || !chap.is_unlocked) return;

    if (type === 'knowledge_check') {
      if (!chap.all_lessons_completed) return;
      setViewState('knowledge_check');
      setCurrentChapterId(chapterId);
      setCurrentLessonId(null);
    } else if (type === 'final_assessment') {
      if (pd.percentage < 100) return;
      navigate(`/user/assessment/${courseId}`);
    } else {
      setViewState('lesson');
      setCurrentChapterId(chapterId);
      setCurrentLessonId(lessonId);
    }
    
    // Rule C: Only one chapter expanded at a time.
    setExpandedChapters(prev => {
      const newExp = {};
      Object.keys(prev).forEach(k => newExp[k] = false);
      newExp[chapterId] = true;
      return newExp;
    });
  };

  const toggleChapter = (id) => {
    const chap = progressData?.chapters.find(c => c.id === id);
    if (!chap || !chap.is_unlocked) return; // Locked chapter clicked -> Nothing happens

    setExpandedChapters(prev => {
      const isCurrentlyOpen = prev[id];
      if (isCurrentlyOpen) {
        return { ...prev, [id]: false }; // Close it
      } else {
        // Open it, close all others
        const newExp = {};
        Object.keys(prev).forEach(k => newExp[k] = false);
        newExp[id] = true;
        return newExp;
      }
    });
  };

  // Timer limit removed completely per user request. 
  // Completion is now driven purely by scroll-to-bottom (IntersectionObserver in LessonRenderer) or Video onProgress.
  useEffect(() => {
    // Reset progress text when switching lessons
    setReadProgress(0);
  }, [currentLessonId, viewState]);


  if (loading || !course || !progressData) return <PageLoader />;

  if (viewState === 'empty') {
    return (
      <div className="flex h-screen bg-slate-50 items-center justify-center">
         <div className="text-center p-8 bg-white rounded-xl shadow-lg">
            <BookOpen size={48} className="mx-auto text-slate-300 mb-4" />
            <h2 className="text-xl font-bold text-slate-700 mb-2">No Content Added Yet</h2>
            <button onClick={() => navigate('/user/dashboard')} className="btn-primary mt-4">Back to Dashboard</button>
         </div>
      </div>
    );
  }

  // Pre-calculate full lessons list for prev/next
  const allNavItems = getFlatNavItems(progressData);
  const currentIndex = allNavItems.findIndex(i => 
    (viewState === 'lesson' && i.type === 'lesson' && i.lesson.id === currentLessonId) ||
    (viewState === 'knowledge_check' && i.type === 'knowledge_check' && i.chapter.id === currentChapterId)
  );
  
  const hasPrev = currentIndex > 0;
  const currentChapter = progressData.chapters.find(c => c.id === currentChapterId);
  const currentLesson = currentChapter?.lessons.find(l => l.id === currentLessonId);

  // Logic for the NEXT button
  let nextEnabled = false;
  if (viewState === 'lesson' && currentLesson && currentLesson.is_completed) nextEnabled = true;
  if (viewState === 'knowledge_check' && currentChapter && currentChapter.knowledge_check_passed) nextEnabled = true;

  const goPrev = () => {
    if (!hasPrev) return;
    const prev = allNavItems[currentIndex - 1];
    selectItem(prev.type, prev.chapter.id, prev.lesson?.id);
  };
  
  const goNextAction = () => {
    if (!nextEnabled) return;
    const nextIdx = currentIndex + 1;
    if (nextIdx < allNavItems.length) {
      const next = allNavItems[nextIdx];
      // Note: we don't strictly check unlocked here because if current is complete, next SHOULD be unlocked by the backend
      selectItem(next.type, next.chapter.id, next.lesson?.id);
    } else {
      setViewState('completion_screen');
    }
  };

  const overallFullyDone = checkFullyDone(progressData);

  return (
    <div className="flex h-screen bg-[#F8FAFC] overflow-hidden">
      {/* ── TOP FULL PAGE PROGRESS BAR ── */}
      <div className="fixed top-0 left-0 w-full h-[4px] bg-[#E5E7EB] z-50">
        <div className="h-full bg-[#1877F2] transition-all duration-700 ease-out" style={{ width: `${progressData.percentage}%` }} />
      </div>

      {/* ── LEFT SIDEBAR (Dark UI Zoho Style) ── */}
      <div className="w-[280px] shrink-0 bg-[#1A2332] text-slate-300 flex flex-col border-r border-[#0f172a] shadow-xl z-40 mt-[4px]">
        <div className="px-4 py-5 border-b border-white/5">
          <button onClick={() => navigate('/user/dashboard')} className="flex items-center gap-2 text-[11px] font-semibold text-slate-400 hover:text-white mb-5 transition-colors">
            <ArrowLeft size={12} /> Back to Dashboard
          </button>
          <h2 className="text-[13px] font-bold text-white line-clamp-2 leading-snug">{course.title}</h2>
          
          <div className="mt-3">
            <div className="flex justify-between text-[11px] font-medium text-slate-400 mb-1.5">
              <span>{Math.round((progressData.percentage / 100) * allNavItems.length)} of {allNavItems.length} modules completed</span>
            </div>
            <div className="h-1 bg-slate-800 rounded-full overflow-hidden">
              <div className="h-full bg-[#1877F2] rounded-full transition-all duration-500" style={{ width: `${progressData.percentage}%` }} />
            </div>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto custom-scrollbar-dark p-2 space-y-1">
          {progressData.chapters.map((chap, idx) => {
            const isChapExpanded = expandedChapters[chap.id];
            return (
            <div key={chap.id} className="mb-1">
              <button 
                onClick={() => toggleChapter(chap.id)} 
                className={`w-full text-left transition-colors ${!chap.is_unlocked ? 'cursor-not-allowed opacity-60' : 'cursor-pointer hover:bg-white/5 bg-transparent'}`}
              >
                <div style={{ padding: '10px 16px', display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <span style={{ fontSize: '11px', fontWeight: '600', color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                    Chapter {idx + 1}
                  </span>
                  <span style={{ fontSize: '12px', fontWeight: '500', color: chap.all_lessons_completed ? '#00C896' : '#94a3b8', flex: 1 }}>
                    {chap.title}
                  </span>
                  <span style={{ fontSize: '10px', color: '#475569' }}>
                    {chap.lessons.filter(l => l.is_completed).length}/{chap.lessons.length}
                  </span>
                </div>
              </button>

              {/* LESSONS LIST INSIDE CHAPTER */}
              {isChapExpanded && chap.is_unlocked && (
                <div className="mt-0.5 space-y-0.5 mb-2">
                  {chap.lessons.map((lesson) => {
                    const isActive = viewState === 'lesson' && currentLessonId === lesson.id;
                    const isRef = isActive ? selectedLessonRef : null;

                    let rowClasses = `h-[52px] px-4 flex items-center gap-3 w-full text-left transition-colors `;
                    if (!chap.is_unlocked) rowClasses += 'opacity-50 cursor-not-allowed ';
                    else rowClasses += 'cursor-pointer hover:bg-white/5 ';
                    if (isActive) rowClasses += 'border-l-[3px] border-[#1877F2] bg-[rgba(24,119,242,0.1)] ';
                    else rowClasses += 'border-l-[3px] border-transparent ';

                    return (
                      <button key={lesson.id} ref={isRef} onClick={() => selectItem('lesson', chap.id, lesson.id)} className={rowClasses}>
                        {(() => {
                          if (lesson.is_completed) {
                            return (
                              <div style={{ width: '22px', height: '22px', borderRadius: '50%', background: '#00C896', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                                <span style={{ color: 'white', fontSize: '11px' }}>✓</span>
                              </div>
                            );
                          }
                          if (isActive) {
                            return (
                              <div style={{ width: '22px', height: '22px', borderRadius: '50%', border: '2px solid #1877F2', background: 'transparent', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                                <div style={{ width: '8px', height: '8px', background: '#1877F2', borderRadius: '50%' }}></div>
                              </div>
                            );
                          }
                          if (!chap.is_unlocked) {
                            return (
                              <div style={{ width: '22px', height: '22px', borderRadius: '50%', background: '#1e293b', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                                <Lock size={10} color="#475569" />
                              </div>
                            );
                          }
                          return (
                            <div style={{ width: '22px', height: '22px', borderRadius: '50%', border: '2px solid #475569', background: 'transparent', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                              <span style={{ fontSize: '11px', color: '#475569', fontWeight: 'bold' }}>{lesson.order_number}</span>
                            </div>
                          );
                        })()}

                        <div className="flex-1 pr-2">
                          <p style={{ fontSize: '13px', fontWeight: '500', display: '-webkit-box', WebkitLineClamp: 1, WebkitBoxOrient: 'vertical', overflow: 'hidden', color: lesson.is_completed ? '#64748b' : (isActive ? '#ffffff' : (!chap.is_unlocked ? '#374151' : '#94a3b8')) }}>
                            {lesson.title}
                          </p>
                        </div>
                      </button>
                    );
                  })}

                  {/* KNOWLEDGE CHECK ROW */}
                  {chap.knowledge_check_exists && (
                    <button 
                      ref={(viewState === 'knowledge_check' && currentChapterId === chap.id) ? selectedLessonRef : null}
                      onClick={() => selectItem('knowledge_check', chap.id)}
                      className={`h-[52px] px-4 flex items-center gap-3 w-full text-left transition-colors border-l-[3px]
                        ${!chap.all_lessons_completed ? 'opacity-50 cursor-not-allowed border-transparent' : 'cursor-pointer hover:bg-white/5'}
                        ${viewState === 'knowledge_check' && currentChapterId === chap.id ? 'border-[#1877F2] bg-[rgba(24,119,242,0.1)]' : 'border-transparent'}
                      `}
                    >
                      {(() => {
                          if (chap.knowledge_check_passed) {
                            return (
                              <div style={{ width: '22px', height: '22px', borderRadius: '50%', background: '#00C896', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                                <span style={{ color: 'white', fontSize: '11px' }}>✓</span>
                              </div>
                            );
                          }
                          if (viewState === 'knowledge_check' && currentChapterId === chap.id) {
                            return (
                              <div style={{ width: '22px', height: '22px', borderRadius: '50%', border: '2px solid #1877F2', background: 'transparent', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                                <div style={{ width: '8px', height: '8px', background: '#1877F2', borderRadius: '50%' }}></div>
                              </div>
                            );
                          }
                          if (!chap.all_lessons_completed) {
                            return (
                              <div style={{ width: '22px', height: '22px', borderRadius: '50%', background: '#1e293b', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                                <Lock size={10} color="#475569" />
                              </div>
                            );
                          }
                          return (
                            <div style={{ width: '22px', height: '22px', borderRadius: '50%', border: '2px solid #475569', background: 'transparent', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                              <Brain size={11} color="#475569" />
                            </div>
                          );
                      })()}
                      <div className="flex-1 pr-2">
                        <p style={{ fontSize: '13px', fontWeight: '500', color: chap.knowledge_check_passed ? '#64748b' : ((viewState === 'knowledge_check' && currentChapterId === chap.id) ? '#ffffff' : (!chap.all_lessons_completed ? '#374151' : '#94a3b8')) }}>
                          Knowledge Check
                        </p>
                      </div>
                    </button>
                  )}
                </div>
              )}
            </div>
            );
          })}

          {/* ── FINAL ASSESSMENT ROW ── */}
          <div className="mt-4 pt-2 border-t border-white/10">
            <button 
              onClick={() => {
                if (overallFullyDone && course.has_assessment) navigate(`/user/assessment/${courseId}`);
              }}
              className={`h-[52px] px-4 flex items-center gap-3 w-full text-left transition-colors border-l-[3px] border-transparent
                ${overallFullyDone ? (course.has_assessment ? 'cursor-pointer hover:bg-white/5' : 'cursor-default opacity-80') : 'opacity-40 cursor-not-allowed'}
              `}
            >
              <div className={`w-[24px] h-[24px] rounded-full flex items-center justify-center shrink-0 ${overallFullyDone ? (course.has_assessment ? 'bg-amber-500/20' : 'bg-slate-800') : 'bg-[#1e293b]'}`}>
                {overallFullyDone && course.has_assessment ? <ClipboardList size={12} className="text-amber-500" /> : <Lock size={10} className="text-slate-500" />}
              </div>
              <div className="flex-1 pr-2">
                <p className={`text-[13px] font-medium ${overallFullyDone ? (course.has_assessment ? 'text-amber-500' : 'text-slate-500') : 'text-slate-500'}`}>
                   Final Assessment
                </p>
                {!course.has_assessment && <p className="text-[10px] text-slate-600 mt-0.5">No assessment</p>}
              </div>
              {overallFullyDone && course.has_assessment && <span className="text-[10px] font-bold text-amber-500">Start →</span>}
            </button>
          </div>
        </div>
      </div>

      {/* ── MAIN CONTENT AREA ── */}
      <div className="flex-1 flex flex-col h-full bg-white relative mt-[4px]">
        {/* Header Bar (48px) */}
        {viewState !== 'completion_screen' && (
          <div className="h-[48px] px-6 flex items-center justify-between border-b border-slate-200 bg-white shrink-0">
            <div className="flex items-center gap-1.5 text-[13px] font-medium">
              <span className="text-slate-500">{progressData?.enrollments?.[0]?.batch_name || 'Batch'}</span>
              <ChevronRight size={12} className="text-slate-300 mx-1" />
              <span className="text-slate-500">{course?.title}</span>
              <ChevronRight size={12} className="text-slate-300 mx-1" />
              <span className="text-slate-800 font-semibold">{currentLesson?.title || currentChapter?.title || 'Lesson'}</span>
            </div>
            <div className="text-[12px] text-slate-500 font-medium">
              Module {currentIndex + 1} of {allNavItems.length}
            </div>
          </div>
        )}

        {/* Dynamic Content Area */}
        <div ref={contentAreaRef} className="flex-1 overflow-y-auto w-full custom-scrollbar flex flex-col">
          {viewState === 'lesson' && currentLesson && (
            <div className="w-full flex-1 flex flex-col items-center relative">
              <div className={`w-full flex-1 animate-in fade-in duration-500 ${currentLesson.type === 'pdf' ? 'p-0 w-full h-full flex flex-col' : 'max-w-[1200px] p-6 md:p-8'}`}>
                <LessonRenderer 
                  lesson={currentLesson} 
                  progress={readProgress} 
                  onVideoProgress={(played) => {
                    if (user?.role !== 'user') return;
                    if (currentLesson.is_completed) return;
                    const pct = Math.round(played * 100);
                    setReadProgress(pct);
                    if (played >= 0.95) {
                      markLessonComplete(currentLesson.id);
                    }
                  }} 
                  onScrollComplete={() => {
                    if (user?.role !== 'user') return;
                    if (!currentLesson.is_completed) {
                      setReadProgress(100);
                      markLessonComplete(currentLesson.id);
                    }
                  }}
                  onScrollProgress={(pct) => {
                    if (user?.role !== 'user') return;
                    if (!currentLesson.is_completed) {
                      setReadProgress(pct);
                    }
                  }}
                />
              </div>
            </div>
          )}

          {viewState === 'knowledge_check' && currentChapter && (
            <div className="max-w-3xl mx-auto w-full py-12 px-8 animate-in fade-in duration-500">
              <KnowledgeCheckView 
                chapterId={currentChapter.id} 
                onPass={() => {
                  fetchCourseAndProgress(false, true); // fetch fresh state and auto-advance
                }} 
              />
            </div>
          )}

          {viewState === 'completion_screen' && (
            <div className="h-full flex items-center justify-center p-8 bg-slate-50">
              <div className="max-w-[440px] w-full text-center bg-white rounded-3xl shadow-xl border border-slate-100 p-10">
                <motion.div 
                   initial={{ scale: 0, opacity: 0 }} 
                   animate={{ scale: 1, opacity: 1 }} 
                   transition={{ type: 'spring', bounce: 0.5, duration: 0.8 }}
                   className="w-20 h-20 bg-[#00C896] rounded-full flex items-center justify-center mx-auto mb-6 text-white shadow-lg shadow-[#00C896]/30"
                >
                  <CheckCircle2 size={40} strokeWidth={2.5} />
                </motion.div>
                
                <h1 className="text-[22px] font-bold text-slate-800 mb-3">All lessons complete! 🎉</h1>
                <p className="text-[14px] text-slate-500 mb-6 leading-relaxed">
                  You have finished every chapter. Take the final assessment to earn your certificate.
                </p>

                {/* --- Previous Attempt Card --- */}
                {attempts && attempts.length > 0 && (() => {
                  const lastAttempt = attempts[attempts.length - 1];
                  // Let's assume standard passing score is 80 if we don't have it directly here
                  const passScore = course?.passing_score || 80;
                  const isPassed = parseFloat(lastAttempt.score) >= passScore;
                  const isPending = lastAttempt.status === 'pending';
                  
                  const fmtMarks = (a) => {
                    const obt = a.obtained_marks !== null ? Math.round(parseFloat(a.obtained_marks)) : null;
                    const tot = a.total_marks !== null ? Math.round(parseFloat(a.total_marks)) : null;
                    return (obt !== null && tot !== null) ? `${obt}/${tot}` : null;
                  };

                  const formatTime = (seconds) => {
                    if (!seconds) return '00:00';
                    const m = Math.floor(seconds / 60);
                    const s = seconds % 60;
                    return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
                  };

                  return (
                    <div className={`mb-6 rounded-2xl border p-4 text-left ${
                      isPending ? 'bg-blue-50 border-blue-200 shadow-sm'
                      : isPassed ? 'bg-emerald-50 border-emerald-200 shadow-sm'
                      : 'bg-red-50 border-red-200 shadow-sm'
                    }`}>
                      <div className="flex items-start gap-3">
                        <div className="flex-1">
                          <div className="flex justify-between items-center mb-3">
                            <p className={`text-[10px] font-black uppercase tracking-wider ${
                              isPending ? 'text-blue-700' : isPassed ? 'text-emerald-700' : 'text-red-700'
                            }`}>
                              Attempt {lastAttempt.attempt_number} — {isPending ? 'Awaiting Review' : isPassed ? 'Passed ✅' : 'Failed ✗'}
                            </p>
                            <span className="text-[10px] text-slate-400 font-bold bg-white/50 px-2 py-0.5 rounded-full border border-slate-100">
                              {new Date(lastAttempt.submitted_at).toLocaleDateString()}
                            </span>
                          </div>

                          <div className="grid grid-cols-4 gap-2 mb-4">
                            <div>
                                <p className={`text-lg font-black leading-none ${
                                  isPending ? 'text-blue-600' : isPassed ? 'text-emerald-600' : 'text-red-600'
                                }`}>{isPending ? '--' : Math.round(parseFloat(lastAttempt.mcq_score ?? lastAttempt.score)) + '%'}</p>
                                <p className="text-[9px] text-slate-400 font-bold uppercase mt-1">MCQ Score</p>
                            </div>
                            <div>
                                <p className={`text-lg font-black leading-none ${
                                  isPending ? 'text-blue-600' : isPassed ? 'text-emerald-600' : 'text-red-600'
                                }`}>{isPending ? '--' : (lastAttempt.answered_count || 0)}</p>
                                <p className="text-[9px] text-slate-400 font-bold uppercase mt-1">Answered</p>
                            </div>
                            <div>
                                <p className={`text-lg font-black leading-none ${
                                  isPending ? 'text-blue-600' : isPassed ? 'text-emerald-600' : 'text-red-600'
                                }`}>{isPending ? '--' : (lastAttempt.not_attended_count || 0)}</p>
                                <p className="text-[9px] text-slate-400 font-bold uppercase mt-1">Skipped</p>
                            </div>
                            <div>
                                <p className={`text-lg font-black leading-none ${
                                  isPending ? 'text-blue-600' : isPassed ? 'text-emerald-600' : 'text-red-600'
                                }`}>{formatTime(lastAttempt.time_taken_seconds)}</p>
                                <p className="text-[9px] text-slate-400 font-bold uppercase mt-1">Time Taken</p>
                            </div>
                          </div>

                          <div className="flex gap-4 items-center pt-3 border-t border-black/5">
                            {fmtMarks(lastAttempt) && !isPending && (
                              <div>
                                <p className="text-xs font-bold text-slate-600">
                                  Total Marks: <span className="font-black">{fmtMarks(lastAttempt)}</span>
                                </p>
                              </div>
                            )}
                            <div className="ml-auto">
                               <span className={`text-[10px] font-black px-2 py-0.5 rounded-md ${
                                 isPending ? 'bg-blue-100 text-blue-700 shadow-sm' : isPassed ? 'bg-emerald-100 text-emerald-700' : 'bg-red-100 text-red-700'
                               }`}>
                                 {isPending ? 'AWAITING TRAINER REVIEW' : isPassed ? 'QUALIFIED' : 'NOT QUALIFIED'}
                               </span>
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })()}
                
                <div className="grid grid-cols-2 gap-4 mb-8">
                  <div className="bg-slate-50 p-4 rounded-xl border border-slate-100">
                    <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-1">Chapters</p>
                    <p className="text-2xl font-bold text-slate-700">{progressData?.chapters?.length || 0}</p>
                  </div>
                  <div className="bg-slate-50 p-4 rounded-xl border border-slate-100">
                    <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-1">Lessons</p>
                    <p className="text-2xl font-bold text-slate-700">{allNavItems.filter(i=>i.type==='lesson').length}</p>
                  </div>
                </div>
                
                {course.has_assessment ? (
                  <button onClick={() => navigate(`/user/assessment/${courseId}`)} className="btn-primary w-full shadow-lg shadow-[#1877F2]/25 py-4 text-[15px] font-semibold rounded-xl">
                    {attempts && attempts.length > 0 ? 'Retake Final Assessment →' : 'Take Final Assessment →'}
                  </button>
                ) : (
                  <button disabled className="w-full bg-[#00C896]/10 text-[#00C896] font-bold py-4 text-[15px] rounded-xl cursor-default">
                    Course Completed ✓
                  </button>
                )}
              </div>
            </div>
          )}
        </div>

        {/* ── BOTTOM BAR (64px) ── */}
        {viewState !== 'completion_screen' && (
          <div className="h-[64px] border-t border-slate-200 bg-white flex items-center justify-between px-6 shrink-0 shadow-[0_-4px_20px_rgba(0,0,0,0.02)] z-10">
             {/* LEFT */}
             <button onClick={goPrev} disabled={!hasPrev} className={`flex items-center gap-2 text-[13px] font-bold px-4 py-2 rounded-lg transition-colors ${hasPrev ? 'text-slate-600 hover:bg-slate-100' : 'text-slate-300 cursor-not-allowed opacity-50'}`}>
               <ArrowLeft size={16} /> Previous
             </button>
             
             {/* CENTER */}
             <div className="flex-1 flex justify-center text-center">
                {viewState === 'lesson' && currentLesson && (
                   currentLesson.is_completed ? (
                      <div style={{ display: 'flex', alignItems: 'center', gap: '6px', background: '#dcfce7', color: '#15803d', padding: '6px 16px', borderRadius: '20px', fontSize: '13px', fontWeight: '500' }}>
                         ✓ Completed
                      </div>
                   ) : null
                )}
             </div>
             
             {/* RIGHT */}
             <button onClick={goNextAction} disabled={!nextEnabled} 
               className={`flex items-center gap-2 text-[13px] font-bold px-5 py-2.5 rounded-lg transition-colors
               ${!nextEnabled ? 'bg-slate-100 text-slate-400 cursor-not-allowed' : 'btn-primary shadow-md'}`}
              >
               Next Lesson <ChevronRight size={16} />
             </button>
          </div>
        )}
      </div>
    </div>
  );
};

/* ── LESSON RENDERER ── */
const LessonRenderer = ({ lesson, progress, onVideoProgress, onScrollComplete, onScrollProgress }) => {
  const backendUrl = import.meta.env.VITE_API_URL || 'http://localhost:5001/api';
  const fileUrl = lesson.file_url ? lesson.file_url.replace('/api', '') : null;
  const fullUrl = fileUrl ? `${backendUrl.replace('/api', '')}${fileUrl}` : null;
  
  const bottomMarkerRef = useRef(null);
  const containerRef = useRef(null);

  useEffect(() => {
    if (lesson.is_completed) return;
    if (lesson.type === 'video') return; // tracked by onProgress

    const observer = new IntersectionObserver((entries) => {
      const entry = entries[0];
      if (entry.isIntersecting) {
        onScrollComplete();
      }
    }, { 
      root: null, // viewport
      threshold: 0.1 
    });

    if (bottomMarkerRef.current) {
      observer.observe(bottomMarkerRef.current);
    }

    // Attempt to track scroll percentage of the window/document to pass to progress bar
    const handleScroll = () => {
      if (!containerRef.current) return;
      const rect = containerRef.current.getBoundingClientRect();
      const windowHeight = window.innerHeight;
      
      // How much of the container has passed the bottom of the screen
      const totalScrollable = rect.height - windowHeight;
      if (totalScrollable <= 0) {
        onScrollProgress(100);
        return;
      }
      
      // Calculate percentage
      const scrolled = -rect.top;
      let pct = Math.min(100, Math.max(0, (scrolled / totalScrollable) * 100));
      onScrollProgress(Math.floor(pct));
    };

    const scrollContainer = document.querySelector('.custom-scrollbar') || window;
    scrollContainer.addEventListener('scroll', handleScroll);
    
    // Check immediately in case it fits on screen
    handleScroll();

    return () => {
      if (bottomMarkerRef.current) observer.unobserve(bottomMarkerRef.current);
      scrollContainer.removeEventListener('scroll', handleScroll);
      observer.disconnect();
    };
  }, [lesson.id, lesson.is_completed, lesson.type]);

  const renderProgressBar = (label, isTop = false) => {
    const isCompleted = lesson.is_completed || progress >= 100;
    return (
      <div className={`w-full ${isTop ? 'mb-4' : 'mt-4'}`}>
        <div className="flex justify-between items-center mb-1.5">
          <span className="text-[12px] font-bold text-slate-500 uppercase tracking-wider">{label}</span>
          <span className={`text-[12px] font-bold ${isCompleted ? 'text-[#00C896]' : 'text-slate-600'}`}>
            {isCompleted ? 'Completed! ✓' : `${Math.floor(progress)}%`}
          </span>
        </div>
        <div className="h-2 w-full bg-[#E5E7EB] rounded-full overflow-hidden">
          <div 
            className={`h-full transition-all duration-1000 ease-linear ${isCompleted ? 'bg-[#00C896]' : 'bg-[#1877F2]'}`} 
            style={{ width: `${isCompleted ? 100 : progress}%` }} 
          />
        </div>
      </div>
    );
  };

  if (lesson.type === 'video') {
    return (
      <div className="w-full">
        <div className="aspect-video w-full rounded-2xl overflow-hidden bg-black shadow-xl ring-1 ring-slate-900/5">
          {lesson.youtube_url ? (
            <ReactPlayer url={lesson.youtube_url} width="100%" height="100%" controls onProgress={({ played }) => onVideoProgress(played)} />
          ) : (
            <ReactPlayer url={fullUrl} width="100%" height="100%" controls onProgress={({ played }) => onVideoProgress(played)} />
          )}
        </div>
        {renderProgressBar('Watch progress', false)}
        
        <div className="mt-6 pl-1">
          <h2 className="text-xl font-bold text-slate-800 mb-1">{lesson.title}</h2>
          <p className="text-[14px] text-slate-500">Video Lesson</p>
        </div>
      </div>
    );
  }

  if (lesson.type === 'pdf') {
    return (
      <div ref={containerRef} style={{ width: '100%', flex: 1, display: 'flex', flexDirection: 'column', background: '#ffffff', overflow: 'hidden' }}>
        
        {/* FIX 3: READING PROGRESS BAR REDESIGN */}
        <div style={{ padding: '8px 20px', background: '#ffffff', borderBottom: '1px solid #E5E7EB' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <div style={{ flex: 1, height: '6px', background: '#E5E7EB', borderRadius: '3px', overflow: 'hidden' }}>
              <div style={{
                height: '100%',
                width: `${progress}%`,
                background: progress >= 100 ? '#00C896' : '#1877F2',
                borderRadius: '3px',
                transition: 'width 0.5s ease, background 0.3s'
              }} />
            </div>
            <span style={{
              fontSize: '12px',
              fontWeight: '500',
              color: progress >= 100 ? '#00C896' : '#1877F2',
              minWidth: '36px'
            }}>
              {progress >= 100 ? '✓ Done' : `${Math.round(progress)}%`}
            </span>
          </div>
        </div>

        {/* FIX 7: CONTENT AREA TOP BAR CLEANUP */}
        <div className="flex items-center justify-between bg-white px-4 py-3 border-b border-slate-200 shrink-0">
          <div className="flex items-center gap-2">
            <FileText size={16} className="text-blue-600" />
            <span className="text-[14px] font-semibold text-slate-800">{lesson.title}</span>
          </div>
          <a href={fullUrl} target="_blank" rel="noopener noreferrer" className="p-1.5 text-slate-400 hover:text-blue-600 hover:bg-blue-50 rounded-md transition-colors" title="Open in New Tab">
            <ExternalLink size={16} />
          </a>
        </div>
        
        {/* FIX 1 & FIX 2: PDF DISPLAY && FULL WIDTH */}
        <iframe 
          title="PDF Viewer"
          src={`${fullUrl}#toolbar=0&navpanes=0&scrollbar=1`}
          style={{ width: '100%', height: 'calc(100vh - 180px)', border: 'none', background: '#ffffff', display: 'block' }}
        />
        
        <div ref={bottomMarkerRef} className="h-4 w-full bg-white shrink-0" />
      </div>
    );
  }

  if (lesson.type === 'ppt' || lesson.type === 'doc') {
    const officeViewerUrl = `https://view.officeapps.live.com/op/embed.aspx?src=${encodeURIComponent(fullUrl)}`;
    return (
      <div ref={containerRef} style={{ width: '100%', flex: 1, display: 'flex', flexDirection: 'column', background: '#ffffff', overflow: 'hidden' }}>
        <div style={{ padding: '8px 20px', background: '#ffffff', borderBottom: '1px solid #E5E7EB' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <div style={{ flex: 1, height: '6px', background: '#E5E7EB', borderRadius: '3px', overflow: 'hidden' }}>
              <div style={{
                height: '100%',
                width: `${progress}%`,
                background: progress >= 100 ? '#00C896' : '#1877F2',
                borderRadius: '3px',
                transition: 'width 0.5s ease, background 0.3s'
              }} />
            </div>
            <span style={{
              fontSize: '12px',
              fontWeight: '500',
              color: progress >= 100 ? '#00C896' : '#1877F2',
              minWidth: '36px'
            }}>
              {progress >= 100 ? '✓ Done' : `${Math.round(progress)}%`}
            </span>
          </div>
        </div>

        <div className="flex items-center justify-between bg-white px-4 py-3 border-b border-slate-200 shrink-0">
          <div className="flex items-center gap-2">
            <FileText size={16} className="text-blue-600" />
            <span className="text-[14px] font-semibold text-slate-800">{lesson.title}</span>
          </div>
          <a href={fullUrl} target="_blank" rel="noopener noreferrer" className="p-1.5 text-slate-400 hover:text-blue-600 hover:bg-blue-50 rounded-md transition-colors" title="Open in New Tab">
            <ExternalLink size={16} />
          </a>
        </div>

        <iframe
          title="Document Viewer"
          src={officeViewerUrl}
          style={{ width: '100%', height: 'calc(100vh - 180px)', border: 'none', background: '#ffffff', display: 'block' }}
        />

        <div ref={bottomMarkerRef} className="h-4 w-full bg-white shrink-0" />
      </div>
    );
  }

  if (lesson.type === 'text') {
    return (
      <div ref={containerRef} className="w-full h-full flex flex-col min-h-[500px]">
        {renderProgressBar('Reading progress', true)}
        <div className="prose max-w-none w-full flex-1 bg-white p-8 md:p-12 rounded-2xl border border-slate-200 shadow-xl font-medium leading-relaxed text-slate-700 whitespace-pre-wrap">
          {lesson.content_text}
        </div>
        <p className="text-[12px] text-slate-400 text-center mt-8 mb-4">
          Scroll to the very bottom to complete this document.
        </p>
        <div ref={bottomMarkerRef} className="h-4 w-full" />
      </div>
    );
  }

  return <div className="text-center p-10 bg-slate-50 rounded-xl">Unknown content type</div>;
};

/* ── KNOWLEDGE CHECK VIEW ── */
const KnowledgeCheckView = ({ chapterId, onPass }) => {
  const { showToast } = useToast();
  const [questions, setQuestions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [answers, setAnswers] = useState({});
  const [result, setResult] = useState(null);
  
  // Single question display mode per User Additions
  const [currentQIndex, setCurrentQIndex] = useState(0);

  useEffect(() => {
    fetchQuestions();
  }, [chapterId]);

  const fetchQuestions = async () => {
    try {
      const res = await api.get(`/chapters/${chapterId}/knowledge-check`);
      setQuestions(res.data);
      setAnswers({});
      setResult(null);
      setCurrentQIndex(0);
    } catch(err) {
      showToast({ type: 'error', message: 'Failed to load checks' });
    } finally {
      setLoading(false);
    }
  };

  const handleSelect = (qId, optionKey) => {
    if (result) return;
    setAnswers({ ...answers, [qId]: optionKey });
  };
  
  const handleNextQ = () => {
    if (currentQIndex < questions.length - 1) {
      setCurrentQIndex(currentQIndex + 1);
    }
  };

  const handleSubmit = async () => {
    if (Object.keys(answers).length < questions.length) {
      return showToast({ type: 'error', message: 'Please answer all questions' });
    }
    
    try {
      const res = await api.post(`/chapters/${chapterId}/knowledge-check/submit`, { answers });
      setResult(res.data);
    } catch(err) {
      showToast({ type: 'error', message: 'Failed to submit' });
    }
  };

  if (loading) return <div className="text-center py-20 text-slate-500">Loading questions...</div>;
  if (!questions.length) return <div className="text-center py-20 font-medium text-slate-500">No questions found.</div>;

  if (result) {
    return (
      <div className="bg-white rounded-3xl shadow-xl border border-slate-100 p-10 text-center max-w-lg mx-auto animate-in zoom-in-95 duration-500">
        <div className={`w-24 h-24 rounded-full flex items-center justify-center mx-auto mb-6 ${result.is_passed ? 'bg-[#00C896]/10 text-[#00C896]' : 'bg-orange-100 text-orange-500'}`}>
          <Brain size={48} />
        </div>
        <h2 className="text-2xl font-black text-slate-800 mb-2">{result.is_passed ? 'Well done!' : 'Not quite — try again'}</h2>
        <p className="text-slate-500 mb-8 font-medium">You scored {result.score} out of {result.total} ({result.percentage}%)</p>
        
        {!result.is_passed && (
           <div className="text-left bg-slate-50 rounded-xl p-5 mb-8 max-h-[300px] overflow-y-auto">
             {questions.map((q, idx) => {
               const uAns = answers[q.id];
               const isCorrect = uAns === q.correct_answer;
               return (
                 <div key={q.id} className="mb-4 last:mb-0 pb-4 border-b last:border-0 border-slate-200">
                    <p className="text-[13px] font-bold text-slate-700 mb-2">{idx + 1}. {q.question_text}</p>
                    <p className={`text-[12px] font-medium ${isCorrect ? 'text-green-600' : 'text-red-500'}`}>Your answer: {q.options[uAns] || 'None'}</p>
                    {!isCorrect && <p className="text-[12px] font-medium text-green-600 mt-0.5">Correct answer: {q.options[q.correct_answer]}</p>}
                 </div>
               )
             })}
           </div>
        )}

        {result.is_passed ? (
          <button onClick={onPass} className="btn-primary w-full py-4 text-[15px] font-bold rounded-xl shadow-lg shadow-[#1877F2]/20">Next chapter is now unlocked →</button>
        ) : (
          <button onClick={() => {
            setResult(null);
            setAnswers({});
            setCurrentQIndex(0);
          }} className="btn-secondary w-full py-4 text-[15px] font-bold rounded-xl text-orange-600 border-orange-200 hover:bg-orange-50">Retry Questions</button>
        )}
      </div>
    );
  }

  const currentQ = questions[currentQIndex];
  const isSelected = !!answers[currentQ?.id];

  return (
    <div className="bg-white rounded-3xl shadow-xl shadow-slate-200/50 border border-slate-100 overflow-hidden flex flex-col min-h-[500px]">
      {/* Header */}
      <div className="bg-slate-50 border-b border-slate-100 p-8 flex items-center justify-between relative overflow-hidden">
         {/* Purple Progress Bar Top */}
         <div className="absolute top-0 left-0 h-1 bg-purple-500 transition-all duration-500" style={{ width: `${((currentQIndex + 1) / questions.length) * 100}%` }} />
         
         <div className="flex items-center gap-4">
           <div className="w-12 h-12 bg-white rounded-2xl shadow-sm flex items-center justify-center text-purple-600 border border-slate-100">
             <Brain size={24} />
           </div>
           <div>
             <h2 className="text-[18px] font-bold text-slate-800">Chapter Knowledge Check</h2>
             <p className="text-[13px] text-slate-500 mt-0.5 font-medium">Answer correctly to unlock the next chapter</p>
           </div>
         </div>
         <div className="bg-white px-4 py-2 rounded-lg border border-slate-200 text-[13px] font-bold text-slate-500 shadow-sm">
           Question {currentQIndex + 1} of {questions.length}
         </div>
      </div>
      
      {/* Question Content */}
      <div className="p-8 flex-1 flex flex-col">
        {currentQ && (
          <div className="animate-in slide-in-from-right-4 duration-300 flex-1">
             <p className="text-[16px] font-bold text-slate-800 mb-6">{currentQIndex + 1}. {currentQ.question_text}</p>
             <div className="space-y-3">
               {['A','B','C','D'].map(opt => {
                 const text = currentQ.options[opt];
                 if(!text) return null;
                 const active = answers[currentQ.id] === opt;
                 
                 return (
                   <button key={opt} onClick={() => handleSelect(currentQ.id, opt)}
                     className={`w-full text-left p-5 rounded-xl border-[2px] transition-all flex items-center gap-4 group
                       ${active ? 'border-purple-600 bg-purple-600 text-white shadow-md' : 'border-slate-200 hover:border-purple-300 text-slate-700 bg-white'}`}
                   >
                     <span className={`w-8 h-8 rounded-lg flex items-center justify-center text-[13px] font-bold transition-colors ${active ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-500 group-hover:bg-purple-100 group-hover:text-purple-600'}`}>{opt}</span>
                     <span className="font-semibold text-[15px]">{text}</span>
                   </button>
                 );
               })}
             </div>
          </div>
        )}
      </div>

      {/* Footer Nav */}
      <div className="p-6 border-t border-slate-100 bg-slate-50 flex justify-end">
        {currentQIndex < questions.length - 1 ? (
          <button 
            onClick={handleNextQ} 
            disabled={!isSelected} 
            className={`px-8 py-3.5 rounded-xl font-bold text-[14px] transition-all ${!isSelected ? 'bg-slate-200 text-slate-400 cursor-not-allowed' : 'btn-primary'}`}
          >
            Next Question →
          </button>
        ) : (
          <button 
            onClick={handleSubmit} 
            disabled={!isSelected} 
            className={`px-8 py-3.5 rounded-xl font-bold text-[14px] transition-all ${!isSelected ? 'bg-slate-200 text-slate-400 cursor-not-allowed' : 'bg-[#00C896] hover:bg-[#00a87d] text-white shadow-lg shadow-[#00C896]/20'}`}
          >
            Submit Answers
          </button>
        )}
      </div>
    </div>
  );
};

export default CourseViewer;
