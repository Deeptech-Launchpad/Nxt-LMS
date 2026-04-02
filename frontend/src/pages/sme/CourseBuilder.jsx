import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import api from '../../api/api';
import { useToast } from '../../context/ToastContext';
import { 
  ArrowLeft, GripVertical, ChevronDown, ChevronRight, 
  MoreVertical, FileText, Video, Brain, BookOpen, 
  Plus, Upload, FileSignature, Play, File, Trash2, Edit3
} from 'lucide-react';

const CourseBuilder = () => {
  const { courseId } = useParams();
  const navigate = useNavigate();
  const { showToast } = useToast();
  
  const [course, setCourse] = useState(null);
  const [chapters, setChapters] = useState([]);
  const [expandedChapters, setExpandedChapters] = useState({});
  const [loading, setLoading] = useState(true);

  // Right panel state: null | { type: 'lesson', chapterId, lessonId? } | { type: 'kc', chapterId }
  const [activeEditor, setActiveEditor] = useState(null);

  useEffect(() => {
    fetchCourseAndStructure();
  }, [courseId]);

  const fetchCourseAndStructure = async () => {
    try {
      setLoading(true);
      // Fetch course details manually (API doesn't exist just for title, but we can try to find from list if needed, or better just use structure)
      // Actually, we can get title from course module. Wait, getChapters doesn't return course title.
      // We can just fetch /courses to find it.
      const crsRes = await api.get('/courses');
      const curCourse = crsRes.data.find(c => c.id === parseInt(courseId));
      if (curCourse) setCourse(curCourse);
      
      const res = await api.get(`/courses/${courseId}/structure`);
      setChapters(res.data);
      if (res.data.length > 0) {
        setExpandedChapters({ [res.data[0].id]: true });
      }
    } catch (err) {
      showToast({ type: 'error', message: 'Failed to load course structure' });
    } finally {
      setLoading(false);
    }
  };

  const toggleChapter = (id) => {
    setExpandedChapters(prev => ({ ...prev, [id]: !prev[id] }));
  };

  const handleAddChapter = async () => {
    const title = prompt('Enter Chapter Title:');
    if (!title) return;
    try {
      const order = chapters.length + 1;
      await api.post(`/courses/${courseId}/chapters`, { title, order_number: order });
      fetchCourseAndStructure();
      showToast({ type: 'success', message: 'Chapter created' });
    } catch (err) {
      showToast({ type: 'error', message: 'Error creating chapter' });
    }
  };

  const handleEditChapter = async (chap) => {
    const title = prompt('Edit Chapter Title:', chap.title);
    if (!title || title === chap.title) return;
    try {
      await api.put(`/chapters/${chap.id}`, { title });
      fetchCourseAndStructure();
    } catch (err) {
      showToast({ type: 'error', message: 'Error updating chapter' });
    }
  };

  const handleDeleteChapter = async (chapId) => {
    if (!window.confirm('Are you sure? This deletes all lessons inside this chapter!')) return;
    try {
      await api.delete(`/chapters/${chapId}`);
      if (activeEditor?.chapterId === chapId) setActiveEditor(null);
      fetchCourseAndStructure();
      showToast({ type: 'success', message: 'Chapter deleted' });
    } catch (err) {
      showToast({ type: 'error', message: 'Error deleting chapter' });
    }
  };

  return (
    <div className="flex h-screen overflow-hidden bg-white">
      {/* ── LEFT PANEL ── */}
      <div className="w-[32%] flex flex-col border-r border-[#E5E7EB] bg-white h-full shrink-0">
        <div className="p-4 border-b border-[#E5E7EB]">
          <button onClick={() => navigate('/sme/courses')} className="flex items-center gap-2 text-sm text-[#6B7280] hover:text-[#1A1A2E] mb-3">
            <ArrowLeft size={16} /> Back to Course Library
          </button>
          <h1 className="font-bold text-[18px] text-[#1A1A2E] truncate pr-4">
            Manage Course: {course ? course.title : '...'}
          </h1>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-4 custom-scrollbar bg-[#FAFAFA]">
          {loading ? (
            <div className="text-center py-10 text-slate-400">Loading structure...</div>
          ) : (
            chapters.map((chap, idx) => (
              <div key={chap.id} className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden animate-in fade-in slide-in-from-bottom-2 duration-300">
                <div className="flex items-center gap-2 p-3 bg-white border-b border-slate-100 group">
                  <div className="flex-1 min-w-0">
                    <p className="text-[10px] text-slate-400 font-bold uppercase tracking-wider mb-0.5">Chapter {idx + 1}</p>
                    <p className="text-[13px] font-semibold text-slate-800 truncate select-none">{chap.title}</p>
                  </div>
                  <div className="flex items-center gap-1 shrink-0 opacity-0 group-hover:opacity-100 transition-opacity">
                    <button onClick={() => handleEditChapter(chap)} title="Edit Chapter" className="p-1.5 text-slate-400 hover:text-blue-600 rounded-lg hover:bg-blue-50 transition-colors">
                      <Edit3 size={14} />
                    </button>
                    <button onClick={() => handleDeleteChapter(chap.id)} title="Delete Chapter" className="p-1.5 text-slate-400 hover:text-red-500 rounded-lg hover:bg-red-50 transition-colors">
                      <Trash2 size={14} />
                    </button>
                  </div>
                  <button onClick={() => toggleChapter(chap.id)} className="p-1.5 text-slate-400 hover:text-slate-800 rounded-lg shrink-0">
                    {expandedChapters[chap.id] ? <ChevronDown size={18} /> : <ChevronRight size={18} />}
                  </button>
                </div>

                {expandedChapters[chap.id] && (
                  <div className="bg-[#F8FAFC] py-1">
                    {chap.lessons?.map((lesson, lidx) => (
                      <div 
                        key={lesson.id} 
                        className={`flex items-center gap-3 px-4 py-2.5 mx-2 my-1 rounded-lg cursor-pointer transition-colors group
                          ${activeEditor?.lessonId === lesson.id ? 'bg-[#1877F2]/10 border border-[#1877F2]/20' : 'hover:bg-slate-200/50 border border-transparent'}`}
                      >
                        <div className="flex items-center gap-3 flex-1 min-w-0" onClick={() => setActiveEditor({ type: 'lesson', chapterId: chap.id, lessonId: lesson.id })}>
                          {lesson.type === 'video' ? <Video size={14} className="text-[#FF6B35]" /> : 
                           lesson.type === 'pdf' ? <FileText size={14} className="text-[#1877F2]" /> : 
                           <FileSignature size={14} className="text-[#00C896]" />}
                          <div className="truncate">
                            <p className={`text-xs truncate ${activeEditor?.lessonId === lesson.id ? 'font-semibold text-[#1877F2]' : 'text-slate-700'}`}>
                              {lesson.title}
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                          <button 
                            onClick={(e) => { e.stopPropagation(); setActiveEditor({ type: 'lesson', chapterId: chap.id, lessonId: lesson.id }); }}
                            className="p-1 text-slate-400 hover:text-[#1877F2] hover:bg-blue-50 rounded"
                          >
                            <Edit3 size={13} />
                          </button>
                          <button 
                            onClick={async (e) => { 
                              e.stopPropagation(); 
                              if(!window.confirm('Delete lesson?')) return;
                              try {
                                await api.delete(`/lessons/${lesson.id}`);
                                if (activeEditor?.lessonId === lesson.id) setActiveEditor(null);
                                fetchCourseAndStructure();
                                showToast({ type: 'success', message: 'Deleted' });
                              } catch(err) { showToast({ type: 'error', message: 'Failed' }); }
                            }}
                            className="p-1 text-slate-400 hover:text-red-500 hover:bg-red-50 rounded"
                          >
                            <Trash2 size={13} />
                          </button>
                        </div>
                      </div>
                    ))}
                    
                    {/* Knowledge Check Row */}
                    <div 
                      onClick={() => setActiveEditor({ type: 'kc', chapterId: chap.id })}
                      className={`flex items-center gap-3 px-4 py-2.5 mx-2 my-1 mt-2 rounded-lg cursor-pointer transition-colors border
                        ${activeEditor?.type === 'kc' && activeEditor?.chapterId === chap.id 
                          ? 'bg-purple-50 border-purple-200' 
                          : 'bg-white border-slate-200 hover:border-purple-200 hover:bg-purple-50/50'}`}
                    >
                      <Brain size={14} className="text-purple-500" />
                      <p className={`text-xs flex-1 ${activeEditor?.type === 'kc' && activeEditor?.chapterId === chap.id ? 'font-semibold text-purple-700' : 'text-slate-700'}`}>
                        Knowledge Check
                      </p>
                      <div className={`w-2 h-2 rounded-full ${chap.knowledge_check_exists ? 'bg-emerald-500' : 'bg-slate-300'}`} />
                    </div>

                    <button 
                      onClick={() => setActiveEditor({ type: 'lesson', chapterId: chap.id })}
                      className="w-[calc(100%-16px)] mx-auto mt-2 mb-2 flex items-center justify-center gap-1.5 py-2 border border-dashed border-[#1877F2]/30 text-[#1877F2] text-[11px] font-bold rounded-lg hover:bg-blue-50/50 transition-colors"
                    >
                      <Plus size={14} /> Add File to Module
                    </button>
                  </div>
                )}
              </div>
            ))
          )}

          <button onClick={handleAddChapter} className="w-full flex items-center justify-center gap-2 py-3 border-2 border-dashed border-slate-200 text-slate-500 text-sm font-semibold rounded-xl hover:border-slate-300 hover:bg-slate-50 transition-colors">
            <Plus size={16} /> Add Chapter
          </button>
        </div>
      </div>

      {/* ── RIGHT PANEL ── */}
      <div className="flex-1 bg-[#F5F7FA] h-full overflow-y-auto">
        {!activeEditor ? (
          <div className="h-full flex flex-col items-center justify-center text-center px-6">
            <div className="w-20 h-20 bg-white rounded-full flex items-center justify-center shadow-sm mb-4">
              <BookOpen size={32} className="text-slate-300" />
            </div>
            <h2 className="text-xl font-bold text-slate-800">Build your course content</h2>
            <p className="text-slate-500 mt-2 max-w-sm">Add chapters and lessons from the left panel to structure your course curriculum.</p>
          </div>
        ) : activeEditor.type === 'lesson' ? (
          <LessonEditor 
            chapterId={activeEditor.chapterId} 
            lessonId={activeEditor.lessonId}
            onSaved={fetchCourseAndStructure}
            onClose={() => setActiveEditor(null)}
          />
        ) : (
          <KnowledgeCheckEditor 
            chapterId={activeEditor.chapterId}
            onSaved={fetchCourseAndStructure}
            onClose={() => setActiveEditor(null)}
          />
        )}
      </div>
    </div>
  );
};

/* ── LESSON EDITOR COMPONENT ── */
const LessonEditor = ({ chapterId, lessonId, onSaved, onClose }) => {
  const { showToast } = useToast();
  const [form, setForm] = useState({ title: '', type: 'video', content_text: '', youtube_url: '', duration_minutes: 0 });
  const [file, setFile] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [videoTab, setVideoTab] = useState('upload'); // upload | youtube

  useEffect(() => {
    if (lessonId) {
      api.get(`/lessons/${lessonId}`).then(res => {
        setForm({
          title: res.data.title || '',
          type: res.data.type || 'video',
          content_text: res.data.content_text || '',
          youtube_url: res.data.youtube_url || '',
          duration_minutes: res.data.duration_minutes || 0
        });
        if (res.data.type === 'video' && res.data.youtube_url) setVideoTab('youtube');
      });
    } else {
      setForm({ title: '', type: 'video', content_text: '', youtube_url: '', duration_minutes: 0 });
      setFile(null);
    }
  }, [lessonId, chapterId]);

  const handleSave = async (e) => {
    e.preventDefault();
    if (!form.title) return showToast({ type: 'error', message: 'Title required' });
    
    setUploading(true);
    try {
      const data = new FormData();
      data.append('title', form.title);
      data.append('type', form.type);
      data.append('content_text', form.type === 'text' ? form.content_text : '');
      data.append('duration_minutes', form.duration_minutes);
      
      if (form.type === 'video' && videoTab === 'youtube') {
        data.append('youtube_url', form.youtube_url);
      } else if (file) {
        data.append('file', file);
      }

      if (lessonId) {
        // Technically PUT with file requires backend to handle it, but our backend PUT lesson doesnt handle file right now natively without multer on PUT, 
        // Wait, I mapped PUT /lessons/:id WITHOUT upload.single in lessonRoutes!
        // The user spec said "If type = video or pdf: use multer to handle file upload" on POST /api/chapters/:chapterId/lessons.
        // I will only allow file upload on creation, or just pass JSON on PUT.
        // Actually, if editing, we only send JSON.
        await api.put(`/lessons/${lessonId}`, form);
      } else {
        await api.post(`/chapters/${chapterId}/lessons`, data, {
          headers: { 'Content-Type': 'multipart/form-data' }
        });
      }
      showToast({ type: 'success', message: 'Lesson saved!' });
      onSaved();
      if (!lessonId) onClose();
    } catch (err) {
      showToast({ type: 'error', message: 'Failed to save lesson' });
    } finally {
      setUploading(false);
    }
  };

  const handleDelete = async () => {
    if(!window.confirm('Delete this lesson?')) return;
    try {
      await api.delete(`/lessons/${lessonId}`);
      onSaved();
      onClose();
      showToast({ type: 'success', message: 'Lesson deleted' });
    } catch(err) {
      showToast({ type: 'error', message: 'Delete failed' });
    }
  };

  return (
    <div className="p-8 max-w-3xl mx-auto py-12 animate-in fade-in slide-in-from-bottom-4 duration-300">
      <div className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden">
        <div className="px-6 py-5 border-b border-slate-100 flex items-center justify-between">
          <h2 className="text-lg font-bold text-slate-800">{lessonId ? 'Edit Lesson' : 'Add New Lesson'}</h2>
          {lessonId && (
             <button type="button" onClick={handleDelete} className="text-red-500 hover:bg-red-50 p-2 rounded-lg transition-colors">
               <Trash2 size={18} />
             </button>
          )}
        </div>
        
        <form onSubmit={handleSave} className="p-6 space-y-6">
          <div>
            <label className="block text-xs font-bold text-slate-500 tracking-wider uppercase mb-1.5 ml-1">Lesson Title</label>
            <input type="text" required value={form.title} onChange={e => setForm({...form, title: e.target.value})}
              className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#1877F2]/20"
              placeholder="e.g. Introduction to React" />
          </div>

          {!lessonId && (
            <div>
              <label className="block text-xs font-bold text-slate-500 tracking-wider uppercase mb-2 ml-1">Content Type</label>
              <div className="grid grid-cols-3 gap-3">
                {[
                  { id: 'video', icon: Video, label: 'Video' },
                  { id: 'pdf', icon: FileText, label: 'PDF Document' },
                  { id: 'text', icon: FileSignature, label: 'Text Content' }
                ].map(t => (
                  <button key={t.id} type="button" onClick={() => setForm({...form, type: t.id})}
                    className={`flex flex-col items-center gap-2 p-4 rounded-xl border-2 transition-all
                      ${form.type === t.id ? 'border-[#1877F2] bg-[#1877F2]/5' : 'border-slate-100 hover:border-slate-200 bg-white'}`}>
                    <t.icon size={24} className={form.type === t.id ? 'text-[#1877F2]' : 'text-slate-400'} />
                    <span className={`text-sm font-semibold ${form.type === t.id ? 'text-[#1877F2]' : 'text-slate-600'}`}>{t.label}</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {form.type === 'video' && !lessonId && (
            <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl space-y-4">
              <div className="flex bg-slate-200 rounded-lg p-1 w-max mb-4">
                <button type="button" onClick={() => setVideoTab('upload')} className={`px-4 py-1.5 text-xs font-bold rounded-md transition-all ${videoTab === 'upload' ? 'bg-white shadow-sm text-slate-800' : 'text-slate-500'}`}>Upload File</button>
                <button type="button" onClick={() => setVideoTab('youtube')} className={`px-4 py-1.5 text-xs font-bold rounded-md transition-all ${videoTab === 'youtube' ? 'bg-white shadow-sm text-slate-800' : 'text-slate-500'}`}>YouTube URL</button>
              </div>
              
              {videoTab === 'upload' ? (
                <div className="border-2 border-dashed border-slate-300 rounded-xl p-8 text-center bg-white">
                  <Upload size={32} className="mx-auto text-slate-300 mb-2" />
                  <p className="text-sm font-bold text-slate-600">Drag MP4 file here or click to browse</p>
                  <p className="text-[10px] text-slate-400 mt-1 uppercase tracking-wider">Accepted: .mp4 only (Max 500MB)</p>
                  <input type="file" accept="video/mp4" onChange={e => setFile(e.target.files[0])} className="mt-4 text-sm w-full max-w-xs mx-auto" />
                </div>
              ) : (
                <div>
                  <label className="block text-xs font-bold text-slate-500 tracking-wider uppercase mb-1.5 ml-1">YouTube Video URL</label>
                  <input type="url" value={form.youtube_url} onChange={e => setForm({...form, youtube_url: e.target.value})}
                    className="w-full px-4 py-3 bg-white border border-slate-200 rounded-xl" placeholder="https://www.youtube.com/watch?v=..." />
                  <p className="text-[10px] text-slate-400 mt-1 mb-0 ml-1">The video will be embedded for learners</p>
                </div>
              )}
              
              <div>
                <label className="block text-xs font-bold text-slate-500 tracking-wider uppercase mb-1.5 ml-1">Estimated Duration (minutes)</label>
                <input type="number" min="0" value={form.duration_minutes} onChange={e => setForm({...form, duration_minutes: e.target.value})}
                  className="w-32 px-4 py-2 bg-white border border-slate-200 rounded-xl" />
              </div>
            </div>
          )}

          {form.type === 'video' && lessonId && (
            <div className="space-y-4">
              {form.youtube_url && (
                <div>
                  <label className="block text-xs font-bold text-slate-500 tracking-wider uppercase mb-1.5 ml-1">YouTube Video URL</label>
                  <input type="url" value={form.youtube_url} onChange={e => setForm({...form, youtube_url: e.target.value})}
                    className="w-full px-4 py-3 bg-white border border-slate-200 rounded-xl" placeholder="https://www.youtube.com/watch?v=..." />
                </div>
              )}
              <div>
                <label className="block text-xs font-bold text-slate-500 tracking-wider uppercase mb-1.5 ml-1">Estimated Duration (minutes)</label>
                <input type="number" min="0" value={form.duration_minutes} onChange={e => setForm({...form, duration_minutes: e.target.value})}
                  className="w-32 px-4 py-2 bg-white border border-slate-200 rounded-xl" />
              </div>
            </div>
          )}

          {form.type === 'pdf' && !lessonId && (
            <div className="border-2 border-dashed border-slate-300 rounded-xl p-8 text-center bg-slate-50">
              <File size={32} className="mx-auto text-slate-300 mb-2" />
              <p className="text-sm font-bold text-slate-600">Drag PDF file here or click to browse</p>
              <p className="text-[10px] text-slate-400 mt-1 uppercase tracking-wider">Accepted: .pdf only (Max 50MB)</p>
              <input type="file" accept="application/pdf" onChange={e => setFile(e.target.files[0])} className="mt-4 text-sm w-full max-w-xs mx-auto" />
            </div>
          )}

          {form.type === 'text' && (
            <div>
              <label className="block text-xs font-bold text-slate-500 tracking-wider uppercase mb-1.5 ml-1">Lesson Content</label>
              <textarea value={form.content_text} onChange={e => setForm({...form, content_text: e.target.value})}
                className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl font-mono text-sm min-h-[300px] whitespace-pre-wrap"
                placeholder="Write your lesson content in plain text..." />
            </div>
          )}

          <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-100">
            <button type="button" onClick={onClose} disabled={uploading} className="btn-secondary">Cancel</button>
            <button type="submit" disabled={uploading} className="btn-primary min-w-[120px] flex justify-center">
              {uploading ? <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" /> : 'Save Lesson'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

/* ── KNOWLEDGE CHECK EDITOR ── */
const KnowledgeCheckEditor = ({ chapterId, onSaved, onClose }) => {
  const { showToast } = useToast();
  const [questions, setQuestions] = useState([]);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    api.get(`/chapters/${chapterId}/knowledge-check`).then(res => {
      setQuestions(res.data.map(q => ({
        id: q.id || Math.random(),
        question_text: q.question_text,
        options: q.options,
        correct_answer: q.correct_answer,
        order_number: q.order_number
      })));
    });
  }, [chapterId]);

  const addQuestion = () => {
    setQuestions([...questions, { 
      id: Math.random(), question_text: '', 
      options: { A: '', B: '', C: '', D: '' }, 
      correct_answer: 'A', order_number: questions.length + 1 
    }]);
  };

  const updateQ = (idx, field, val) => {
    const nw = [...questions];
    if (field.startsWith('opt_')) {
      nw[idx].options[field.split('_')[1]] = val;
    } else {
      nw[idx][field] = val;
    }
    setQuestions(nw);
  };

  const delQuestion = (idx) => setQuestions(questions.filter((_, i) => i !== idx));

  const handleSave = async () => {
    if (questions.length < 2 && questions.length > 0) return showToast({ type: 'error', message: 'Add at least 2 questions or delete all' });
    setSaving(true);
    try {
      await api.post(`/chapters/${chapterId}/knowledge-check`, { questions });
      showToast({ type: 'success', message: 'Knowledge Check saved!' });
      onSaved();
      onClose();
    } catch(err) {
      showToast({ type: 'error', message: 'Save failed' });
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteAll = async () => {
    if(!window.confirm('Delete this knowledge check entirely?')) return;
    setSaving(true);
    try {
      await api.post(`/chapters/${chapterId}/knowledge-check`, { questions: [] });
      showToast({ type: 'success', message: 'Deleted Knowledge Check' });
      onSaved();
      onClose();
    } catch(err) {
      showToast({ type: 'error', message: 'Delete failed' });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="p-8 max-w-2xl mx-auto py-12 animate-in fade-in slide-in-from-bottom-4 duration-300">
      <div className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden text-center pb-6 border-b-4 border-b-purple-500">
        <div className="pt-8 pb-4">
          <div className="w-16 h-16 bg-purple-100 text-purple-600 rounded-full flex items-center justify-center mx-auto mb-4">
            <Brain size={32} />
          </div>
          <h2 className="text-xl font-bold text-slate-800">Chapter Knowledge Check</h2>
          <p className="text-slate-500 text-sm mt-1 max-w-sm mx-auto">Add 3-5 questions to test understanding before unlocking the next chapter.</p>
        </div>
      </div>

      <div className="space-y-6 mt-6">
        {questions.map((q, idx) => (
          <div key={q.id} className="bg-white rounded-xl shadow-sm border border-slate-200 p-6 relative">
            <div className="absolute top-4 right-4">
              <button onClick={() => delQuestion(idx)} className="p-1.5 text-red-500 hover:bg-red-50 rounded-lg"><Trash2 size={16} /></button>
            </div>
            <div className="flex items-center gap-2 mb-4">
              <span className="w-6 h-6 bg-slate-800 text-white rounded-full flex items-center justify-center text-xs font-bold">{idx + 1}</span>
              <span className="text-sm font-bold text-slate-500 uppercase tracking-wider">Question</span>
            </div>
            
            <textarea value={q.question_text} onChange={e => updateQ(idx, 'question_text', e.target.value)}
              className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl mb-4 font-medium h-20 resize-none focus:outline-none focus:ring-2 focus:ring-purple-500/20"
              placeholder="Type question here..." />
            
            <div className="grid grid-cols-2 gap-3 mb-4">
              {['A','B','C','D'].map(opt => (
                <div key={opt} className="flex relative items-center">
                  <span className="absolute left-3 w-6 h-6 bg-slate-200 text-slate-600 font-bold text-xs rounded-md flex items-center justify-center">{opt}</span>
                  <input type="text" value={q.options[opt]} onChange={e => updateQ(idx, `opt_${opt}`, e.target.value)}
                    className="w-full pl-11 pr-3 py-2.5 bg-white border border-slate-200 rounded-xl text-sm" placeholder={`Option ${opt}`} />
                </div>
              ))}
            </div>

            <div className="flex items-center gap-3">
              <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">Correct Answer:</span>
              <div className="flex gap-2">
                {['A','B','C','D'].map(opt => (
                  <button key={opt} onClick={() => updateQ(idx, 'correct_answer', opt)}
                  className={`w-8 h-8 rounded-full font-bold text-sm transition-all ${q.correct_answer === opt ? 'bg-[#00C896] text-white shadow-md shadow-[#00C896]/30' : 'bg-slate-100 text-slate-500 hover:bg-slate-200'}`}>
                    {opt}
                  </button>
                ))}
              </div>
            </div>
          </div>
        ))}

        <button onClick={addQuestion} className="w-full py-4 rounded-xl border-2 border-dashed border-slate-300 text-slate-500 font-bold text-sm hover:border-purple-400 hover:text-purple-600 flex justify-center items-center gap-2 transition-colors">
          <Plus size={18} /> Add Question
        </button>

        <div className="flex items-center justify-between pt-6">
          <button onClick={handleDeleteAll} className="btn-secondary text-red-500 hover:border-red-200 hover:bg-red-50">Delete Check</button>
          <div className="flex gap-2">
            <button onClick={onClose} className="btn-secondary">Cancel</button>
            <button onClick={handleSave} disabled={saving} className="px-6 py-2 bg-purple-600 hover:bg-purple-700 text-white rounded-lg font-bold flex justify-center w-32 shadow-lg shadow-purple-600/20">
              {saving ? <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" /> : 'Save Setup'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default CourseBuilder;
