import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import Papa from 'papaparse';
import * as XLSX from 'xlsx';
import api from '../../api/api';
import { useToast } from '../../context/ToastContext';
import { Upload, Search, MoreVertical, FileText, Video, FileImage, File, BookOpen, X, Layers, UploadCloud, Plus, Trash2, Eye } from 'lucide-react';
import { SkeletonCourseCard } from '../../components/SkeletonLoader';
import { ButtonSpinner } from '../../components/SkeletonLoader';

// File type config
const fileTypeConfig = (type) => {
  const t = (type || '').toLowerCase();
  if (t.includes('pdf'))  return { icon: FileText, color: 'bg-red-100 dark:bg-red-900/20', iconColor: 'text-red-600', banner: 'bg-gradient-to-br from-red-500 to-red-700', label: 'PDF' };
  if (t.includes('mp4') || t.includes('video')) return { icon: Video, color: 'bg-blue-100 dark:bg-blue-900/20', iconColor: 'text-blue-600', banner: 'bg-gradient-to-br from-blue-500 to-blue-700', label: 'VIDEO' };
  if (t.includes('ppt') || t.includes('present')) return { icon: FileImage, color: 'bg-orange-100 dark:bg-orange-900/20', iconColor: 'text-orange-500', banner: 'bg-gradient-to-br from-orange-400 to-orange-600', label: 'PPT' };
  if (t.includes('doc') || t.includes('word')) return { icon: FileText, color: 'bg-indigo-100 dark:bg-indigo-900/20', iconColor: 'text-indigo-600', banner: 'bg-gradient-to-br from-indigo-500 to-indigo-700', label: 'DOC' };
  return { icon: File, color: 'bg-slate-100 dark:bg-slate-700', iconColor: 'text-slate-500', banner: 'bg-gradient-to-br from-slate-400 to-slate-600', label: 'FILE' };
};

const formatBytes = (b) => {
  if (!b) return '';
  if (b < 1024) return `${b} B`;
  if (b < 1048576) return `${(b / 1024).toFixed(1)} KB`;
  return `${(b / 1048576).toFixed(1)} MB`;
};

// ── Upload Modal ─────────────────────────────────────────────────────────────
const UploadModal = ({ onClose, onUploaded }) => {
  const { showToast } = useToast();
  const [form, setForm] = useState({ title: '', description: '', category: '' });
  
  // Each module has a title and its own array of files
  const [modules, setModules] = useState([
    { id: Date.now(), title: 'Level 1', files: [] }
  ]);

  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [done, setDone] = useState(false);
  const [currentStatus, setCurrentStatus] = useState('');

  const addModule = () => {
    setModules([...modules, { id: Date.now(), title: `Level ${modules.length + 1}`, files: [] }]);
  };

  const removeModule = (id) => {
    if (modules.length > 1) {
      setModules(modules.filter(m => m.id !== id));
    }
  };

  const updateModuleTitle = (id, title) => {
    setModules(modules.map(m => m.id === id ? { ...m, title } : m));
  };

  const onFilesSelected = (moduleId, selectedFiles) => {
    if (!selectedFiles) return;
    setModules(modules.map(m => 
      m.id === moduleId ? { ...m, files: [...m.files, ...Array.from(selectedFiles)] } : m
    ));
  };

  const removeFile = (moduleId, fileIdx) => {
    setModules(modules.map(m => 
      m.id === moduleId ? { ...m, files: m.files.filter((_, j) => j !== fileIdx) } : m
    ));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    
    // Validation
    if (!form.title.trim()) { showToast({ type: 'error', message: 'Course title is required' }); return; }
    
    const allFiles = modules.flatMap(m => m.files);
    if (allFiles.length === 0) { 
      showToast({ type: 'error', message: 'Please upload at least one file in a module' }); 
      return; 
    }

    setUploading(true);
    setProgress(0);
    setCurrentStatus('Creating course...');

    try {
      // 1. Create Course
      const courseFd = new FormData();
      Object.entries(form).forEach(([k, v]) => courseFd.append(k, v));
      // Backend expects a 'courseFile' for thumbnail/reference, even if we add modules later
      courseFd.append('courseFile', allFiles[0]); 
      
      const courseRes = await api.post('/courses', courseFd, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });
      const courseId = courseRes.data.id;
      
      let totalFiles = allFiles.length;
      let filesUploaded = 0;

      // 2. Iterate through modules
      for (let i = 0; i < modules.length; i++) {
        const mod = modules[i];
        if (mod.files.length === 0) continue;

        setCurrentStatus(`Creating ${mod.title}...`);
        
        // Create Chapter (Module)
        const chapRes = await api.post(`/courses/${courseId}/chapters`, {
          title: mod.title,
          order_number: i + 1,
        });
        const chapterId = chapRes.data.id;

        // Upload lessons for this module
        for (let j = 0; j < mod.files.length; j++) {
          const file = mod.files[j];
          setCurrentStatus(`Uploading ${file.name} to ${mod.title}...`);
          
          const lessonFd = new FormData();
          lessonFd.append('title', file.name.replace(/\.[^.]+$/, ''));
          const ext = file.name.split('.').pop().toLowerCase();
          const lessonType = file.type.includes('video') ? 'video'
            : ['ppt', 'pptx'].includes(ext) ? 'ppt'
            : ['doc', 'docx'].includes(ext) ? 'doc'
            : 'pdf';
          lessonFd.append('type', lessonType);
          lessonFd.append('order_number', j + 1);
          lessonFd.append('file', file);

          await api.post(`/chapters/${chapterId}/lessons`, lessonFd, {
            headers: { 'Content-Type': 'multipart/form-data' },
            onUploadProgress: (ev) => {
              const fileProgress = ev.total ? (ev.loaded / ev.total) : 0;
              const overall = Math.round(((filesUploaded + fileProgress) / totalFiles) * 100);
              setProgress(overall);
            },
          });
          filesUploaded++;
        }
      }

      setProgress(100);
      setDone(true);
      setCurrentStatus('Upload complete!');
      showToast({ type: 'success', message: `Course created with ${modules.length} levels!` });
      setTimeout(() => { onUploaded(); onClose(); }, 1200);
    } catch (err) {
      console.error(err);
      showToast({ type: 'error', message: err.response?.data?.message || 'Upload failed' });
      setUploading(false);
      setProgress(0);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm modal-backdrop">
      <div className="bg-white dark:bg-[#1A1D27] rounded-2xl w-full max-w-2xl shadow-2xl modal-content max-h-[90vh] flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between p-5 border-b border-[#E5E7EB] dark:border-slate-700 shrink-0">
          <div>
            <h3 className="section-title text-lg">Create Structured Course</h3>
            <p className="text-xs text-slate-500 mt-1">Organize your course into multiple levels</p>
          </div>
          <button onClick={onClose} disabled={uploading} className="p-2 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-full transition-colors">
            <X size={20} className="text-[#6B7280]" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto custom-scrollbar p-6 space-y-8">
          {/* COURSE DETAILS SECTION */}
          <div className="space-y-4">
            <h4 className="text-xs font-bold text-[#1877F2] uppercase tracking-wider">Step 1: Course Info</h4>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="md:col-span-2">
                <label className="label-text mb-1.5 block text-xs font-semibold">Course Title <span className="text-red-500">*</span></label>
                <input
                  type="text" className="input-field"
                  placeholder="eg. Advanced Web Development"
                  value={form.title}
                  onChange={e => setForm(p => ({ ...p, title: e.target.value }))}
                  required disabled={uploading}
                />
              </div>
              <div>
                <label className="label-text mb-1.5 block text-xs font-semibold">Category</label>
                <input
                  type="text" className="input-field"
                  placeholder="eg. Software, Engineering"
                  value={form.category}
                  onChange={e => setForm(p => ({ ...p, category: e.target.value }))}
                  disabled={uploading}
                />
              </div>
              <div>
                <label className="label-text mb-1.5 block text-xs font-semibold">Description</label>
                <input
                  type="text" className="input-field"
                  placeholder="Brief overview..."
                  value={form.description}
                  onChange={e => setForm(p => ({ ...p, description: e.target.value }))}
                  disabled={uploading}
                />
              </div>
            </div>
          </div>

          <hr className="border-[#E5E7EB] dark:border-slate-700" />

          {/* MODULES SECTION */}
          <div className="space-y-6">
            <div className="flex items-center justify-between">
              <h4 className="text-xs font-bold text-[#1877F2] uppercase tracking-wider">Step 2: Course Levels</h4>
              <button 
                type="button" 
                onClick={addModule}
                disabled={uploading}
                className="flex items-center gap-1.5 px-3 py-1.5 bg-[#1877F2]/10 text-[#1877F2] rounded-lg text-xs font-bold hover:bg-[#1877F2]/20 transition-all border border-[#1877F2]/20"
              >
                <Plus size={14} /> Add Level
              </button>
            </div>

            <div className="space-y-6">
              {modules.map((mod, mIdx) => (
                <div key={mod.id} className="relative p-5 border border-[#E5E7EB] dark:border-slate-700 rounded-xl bg-slate-50/50 dark:bg-slate-800/30">
                  {/* Module Header */}
                  <div className="flex items-center justify-between mb-4 gap-4">
                    <div className="flex-1">
                      <div className="flex items-center gap-2 mb-1.5">
                        <span className="flex items-center justify-center w-5 h-5 rounded bg-slate-200 dark:bg-slate-700 text-[10px] font-bold text-slate-600 dark:text-slate-400">
                          {mIdx + 1}
                        </span>
                        <label className="text-[11px] font-bold text-slate-500 uppercase">Level Title</label>
                      </div>
                      <input 
                        type="text"
                        className="w-full bg-white dark:bg-slate-900 border border-[#E5E7EB] dark:border-slate-700 rounded-lg px-3 py-2 text-sm focus:ring-1 focus:ring-[#1877F2] outline-none"
                        value={mod.title}
                        onChange={(e) => updateModuleTitle(mod.id, e.target.value)}
                        placeholder="Enter level name..."
                        disabled={uploading}
                      />
                    </div>
                    {modules.length > 1 && !uploading && (
                      <button 
                        type="button" 
                        onClick={() => removeModule(mod.id)}
                        className="mt-6 p-2 text-red-400 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-900/10 rounded-lg transition-colors"
                      >
                        <Trash2 size={18} />
                      </button>
                    )}
                  </div>

                  {/* Dropzone for this module */}
                  <div 
                    onClick={() => !uploading && document.getElementById(`file-input-${mod.id}`).click()}
                    className={`border-2 border-dashed rounded-lg p-6 text-center transition-all cursor-pointer bg-white dark:bg-slate-900/50
                      ${mod.files.length > 0 ? 'border-emerald-200 bg-emerald-50/30' : 'border-slate-200 dark:border-slate-700 hover:border-[#1877F2]/50'}`}
                  >
                    <input 
                      id={`file-input-${mod.id}`}
                      type="file" 
                      accept=".pdf,.ppt,.pptx,.mp4,.doc,.docx"
                      multiple 
                      className="hidden"
                      onChange={(e) => onFilesSelected(mod.id, e.target.files)}
                    />
                    <UploadCloud size={24} className={`mx-auto mb-2 ${mod.files.length > 0 ? 'text-emerald-500' : 'text-slate-400'}`} />
                    <p className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                      {mod.files.length > 0 
                        ? `${mod.files.length} Files Selected` 
                        : 'Click to upload files for this level (PDF, PPT, MP4, Word)'}
                    </p>
                  </div>

                  {/* Selected Files List for this module */}
                  {mod.files.length > 0 && (
                    <div className="mt-4 grid grid-cols-1 gap-2">
                      {mod.files.map((file, fIdx) => (
                        <div key={fIdx} className="flex items-center justify-between text-xs bg-white dark:bg-slate-900 px-3 py-2 rounded-lg border border-slate-100 dark:border-slate-800 shadow-sm">
                          <div className="flex items-center gap-2 truncate">
                            {file.type.includes('video') ? <Video size={12} className="text-blue-500" /> : <FileText size={12} className="text-red-500" />}
                            <span className="truncate max-w-[200px]">{file.name}</span>
                          </div>
                          <div className="flex items-center gap-3">
                            <span className="text-slate-400 hidden sm:block">{formatBytes(file.size)}</span>
                            {!uploading && (
                              <button type="button" onClick={() => removeFile(mod.id, fIdx)} className="text-slate-400 hover:text-red-500">
                                <Trash2 size={12} />
                              </button>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        </form>

        {/* Footer with Progress & Progress bar */}
        <div className="p-5 border-t border-[#E5E7EB] dark:border-slate-700 bg-slate-50/50 dark:bg-slate-800/50 rounded-b-2xl">
          {uploading && (
            <div className="mb-4">
              <div className="flex justify-between text-xs text-slate-500 mb-2">
                <span className="font-medium">{currentStatus}</span>
                <span className="font-bold">{progress}%</span>
              </div>
              <div className="h-2 bg-slate-200 dark:bg-slate-700 rounded-full overflow-hidden">
                <div 
                  className={`h-full transition-all duration-300 ${done ? 'bg-emerald-500' : 'bg-[#1877F2]'}`}
                  style={{ width: `${progress}%` }}
                />
              </div>
            </div>
          )}

          <div className="flex gap-3">
            <button type="button" onClick={onClose} disabled={uploading} className="btn-secondary flex-1">
              Cancel
            </button>
            <button 
              type="button" 
              onClick={handleSubmit} 
              disabled={uploading || modules.every(m => m.files.length === 0)} 
              className="btn-primary flex-1 shadow-lg shadow-blue-500/20"
            >
              {uploading ? (
                <div className="flex items-center gap-2">
                  <ButtonSpinner /> <span>Uploading...</span>
                </div>
              ) : (
                <div className="flex items-center gap-2">
                  <UploadCloud size={18} />
                  <span>Create Course</span>
                </div>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

// ── Course Card ───────────────────────────────────────────────────────────────
const CourseCard = ({ course, onManageAssessment, onDelete }) => {
  const navigate = useNavigate();
  const cfg     = fileTypeConfig(course.file_type);
  const Icon    = cfg.icon;
  const [menuOpen, setMenuOpen] = useState(false);

  return (
    <div className="card p-0 hover:shadow-lg transition-all rounded-xl relative">
      {/* Banner */}
      <div className={`h-24 ${cfg.banner} rounded-t-xl flex items-center justify-center relative`}>
        <Icon size={36} className="text-white/80" />
        <span className="absolute top-3 right-3 px-2 py-0.5 rounded text-[9px] font-black bg-white/20 text-white uppercase tracking-wider">
          {cfg.label}
        </span>
      </div>

      {/* Body */}
      <div className="p-4">
        <div className="flex items-start justify-between gap-2 mb-2">
          <h4 className="text-[14px] font-semibold text-[#1A1A2E] dark:text-slate-100 line-clamp-2">{course.title}</h4>
          <div className="relative shrink-0">
            <button onClick={() => setMenuOpen(o => !o)} className="p-1 hover:bg-slate-100 dark:hover:bg-slate-700 rounded-md">
              <MoreVertical size={15} className="text-[#6B7280]" />
            </button>
            {menuOpen && (
              <div className="absolute right-0 top-7 bg-white dark:bg-[#1A1D27] border border-[#E5E7EB] dark:border-slate-700 rounded-xl shadow-xl z-50 w-44 overflow-hidden">
                {['View Course', 'Rename', 'Manage Assessment', 'Delete'].map(item => (
                  <button key={item} onClick={() => {
                        setMenuOpen(false);
                        if (item === 'View Course') navigate(`/user/course/${course.id}`);
                        if (item === 'Manage Assessment') onManageAssessment(course);
                        if (item === 'Delete') onDelete(course);
                    }}
                    className={`w-full text-left px-4 py-2 text-xs transition-colors
                      ${item === 'Delete' ? 'text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20' : 'text-[#1A1A2E] dark:text-slate-200 hover:bg-[#F5F7FA] dark:hover:bg-slate-800'}`}>
                    {item}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        {course.category && (
          <span className="badge-blue text-[10px] mb-2">{course.category}</span>
        )}

        <div className="mt-2 mb-3 space-y-0.5">
          {parseInt(course.chapter_count) > 0 ? (
            <>
              <p className="text-xs text-slate-600 font-semibold">{course.chapter_count} Chapters</p>
              <p className="text-[11px] text-slate-500">{course.lesson_count} Lessons</p>
            </>
          ) : (
            <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-orange-100 text-orange-700 uppercase">No content yet</span>
          )}
        </div>

        <div className="flex gap-2 mt-4 pt-4 border-t border-[#E5E7EB] dark:border-slate-700">
          <button onClick={() => navigate(`/user/course/${course.id}`)} className="btn-secondary flex-1 px-0 flex items-center justify-center gap-2 text-[11px]">
            <Eye size={14} /> View
          </button>
          <button onClick={() => navigate(`/sme/courses/${course.id}/build`)} className="btn-primary flex-1 text-xs">
            Manage
          </button>
        </div>
      </div>
    </div>
  );
};

// ── Assessment Upload Modal ──────────────────────────────────────────────────
const AssessmentUploadModal = ({ course, onClose }) => {
  const { showToast } = useToast();
  const [uploading, setUploading] = useState(false);
  
  const [parsedQuestions, setParsedQuestions] = useState(null);
  const [typeMarkCounts, setTypeMarkCounts] = useState({}); // Stores totals for each type-mark
  const [detectedSubjects, setDetectedSubjects] = useState([]);
  
  // Maps a key like "mcq-0.5" -> count. null means "All"
  const [selectedRuleCounts, setSelectedRuleCounts] = useState({});

  // SME-defined time limit
  const [durationHours, setDurationHours] = useState(0);
  const [durationMinutes, setDurationMins] = useState(30);

  const downloadTemplate = () => {
    const csvContent = [
      'Subject,Question,Option A,Option B,Option C,Option D,Correct Answer,Score',
      'Python,What is Python?,A high-level language,A database,A CSS framework,A hardware tool,A,',
      'Python,Which keyword defines a function in Python?,func,def,function,define,B,',
      'SQL,What does SQL stand for?,Structured Query Language,Simple Query Logic,Standard Query Lookup,Sequential Query List,A,',
      'SQL,Which SQL clause filters rows?,WHERE,HAVING,GROUP BY,ORDER BY,A,',
      'Algorithm,What is an algorithm?,Step-by-step procedure,A database,A programming language,A framework,A,',
      'Python,Describe Object-Oriented Programming in Python.,,,,,,',
      'SQL,Explain the concept of a SQL JOIN with an example.,,,,,,'
    ].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.setAttribute('download', 'Assessment_Template.csv');
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const processFile = (file) => {
    setUploading(true);

    const handleParsedData = (data) => {
      try {
        let lastSeenSubject = 'General';

        const questions = data.map(r => {
          const question_text = (r.Question || r.question || '').trim();
          if (!question_text || question_text.toUpperCase().includes('TOTAL MARKS')) return null;

          const marks = parseFloat(r['Score'] || r['score'] || '0') || 0;
          
          const rawOptions = [r['Option A'], r['Option B'], r['Option C'], r['Option D']]
            .map(o => o !== null && o !== undefined ? String(o).trim() : '')
            .filter(Boolean);

          const correctAnswer = String(r['Correct Answer'] || r['correct_answer'] || '').trim();
          
          // Determine type based on existence of options and correct answer
          const type = (rawOptions.length > 0 && correctAnswer) ? 'mcq' : 'descriptive';

          // Read the Subject column and propagate down for merged cells
          let subject = (r['Subject'] || r['subject'] || '').trim();
          if (subject) {
            lastSeenSubject = subject;
          } else {
            subject = lastSeenSubject;
          }

          return {
            question_text,
            options: type === 'descriptive' ? [] : rawOptions,
            correct_answer: type === 'descriptive' ? '' : correctAnswer,
            type,
            marks,
            subject,
          };
        }).filter(Boolean);

        if (questions.length === 0) throw new Error('No valid questions found. Use exact template headers.');

        // Dynamically compute totals
        const counts = {};
        questions.forEach(q => {
          const key = `${q.type}-${q.marks}`;
          if (!counts[key]) counts[key] = 0;
          counts[key]++;
        });

        const initialSelection = {};
        Object.keys(counts).forEach(k => { initialSelection[k] = counts[k]; });

        // Collect unique subjects for display
        const uniqueSubjects = [...new Set(questions.map(q => q.subject).filter(Boolean))];

        setTypeMarkCounts(counts);
        setSelectedRuleCounts(initialSelection);
        setDetectedSubjects(uniqueSubjects);

        setParsedQuestions(questions);
      } catch (err) {
        showToast({ type: 'error', message: err.message });
      } finally {
        setUploading(false);
      }
    };

    if (file.name.toLowerCase().endsWith('.xlsx')) {
      const reader = new FileReader();
      reader.onload = (e) => {
        try {
          const buffer = new Uint8Array(e.target.result);
          const workbook = XLSX.read(buffer, { type: 'array' });
          const firstSheetName = workbook.SheetNames[0];
          const worksheet = workbook.Sheets[firstSheetName];
          const json = XLSX.utils.sheet_to_json(worksheet, { defval: '' });
          handleParsedData(json);
        } catch (error) {
          showToast({ type: 'error', message: 'Failed to read XLSX file.' });
          setUploading(false);
        }
      };
      reader.onerror = () => {
        showToast({ type: 'error', message: 'Failed to read file.' });
        setUploading(false);
      };
      reader.readAsArrayBuffer(file);
    } else {
      Papa.parse(file, {
        header: true,
        skipEmptyLines: true,
        complete: (results) => handleParsedData(results.data),
        error: () => {
          showToast({ type: 'error', message: 'Failed to read CSV file' });
          setUploading(false);
        }
      });
    }
  };

  const handleFinalSubmit = async () => {
    setUploading(true);
    try {
      // Convert state rules to payload (null implies 'All')
      const finalRules = {};
      Object.keys(typeMarkCounts).forEach(key => {
        const selected = Number(selectedRuleCounts[key]); // ensure number not string
        const max = typeMarkCounts[key];
        finalRules[key] = (selected === max || selected === 0 || selected === null) ? null : selected;
      });

      const totalDurationMinutes = (parseInt(durationHours, 10) || 0) * 60 + (parseInt(durationMinutes, 10) || 0);

      await api.post(`/assessments/course/${course.id}`, {
        title: `${course.title} Assessment`,
        questions: parsedQuestions,
        rule_counts: finalRules,
        duration_minutes: totalDurationMinutes > 0 ? totalDurationMinutes : 30,
      });

      showToast({ type: 'success', message: 'Assessment configured and randomized auto-scorer ready!' });
      onClose();
    } catch (err) {
      showToast({ type: 'error', message: err.response?.data?.message || err.message });
      setUploading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm modal-backdrop">
      <div className="bg-white dark:bg-[#1A1D27] rounded-2xl w-full max-w-xl shadow-2xl modal-content flex flex-col max-h-[90vh]">
        <div className="flex items-center justify-between p-5 border-b border-[#E5E7EB] dark:border-slate-700 shrink-0">
          <h3 className="section-title">Manage Assessment</h3>
          <button onClick={onClose} disabled={uploading}><X size={20} className="text-[#6B7280]" /></button>
        </div>
        
        <div className="p-6 space-y-6 overflow-y-auto custom-scrollbar">
          
          {!parsedQuestions ? (
            <>
              <div className="flex items-start gap-4 p-5 bg-blue-50/50 dark:bg-slate-800 rounded-xl border border-blue-100 dark:border-slate-700">
                <div className="p-2.5 bg-blue-100 text-blue-600 rounded-xl shrink-0">
                  <FileText size={22} />
                </div>
                <div>
                  <h4 className="text-sm font-bold text-slate-800 dark:text-slate-100">Step 1: Download Template</h4>
                  <p className="text-xs text-slate-500 mt-1 mb-3 leading-relaxed">Download the required CSV template. Add all possible questions to build a Question Bank Pool.</p>
                  <button type="button" onClick={downloadTemplate} className="btn-secondary text-xs px-4 border-blue-200 text-blue-700 font-semibold hover:bg-blue-100 hover:border-blue-300">
                    Download CSV Template
                  </button>
                </div>
              </div>

              <div className="flex items-start gap-4 p-5 bg-emerald-50/50 dark:bg-slate-800 rounded-xl border border-emerald-100 dark:border-slate-700">
                <div className="p-2.5 bg-emerald-100 text-emerald-600 rounded-xl shrink-0">
                  <UploadCloud size={22} />
                </div>
                <div className="flex-1">
                  <h4 className="text-sm font-bold text-slate-800 dark:text-slate-100">Step 2: Upload Assessment Pool</h4>
                  <p className="text-xs text-slate-500 mt-1 mb-3 leading-relaxed">Upload your CSV or XLSX with all questions. We'll parse it and ask you how many to randomly show per attempt.</p>
                  <input id="assessment-upload" type="file" accept=".csv,.xlsx" className="hidden" onChange={e => { if(e.target.files[0]) processFile(e.target.files[0]); }} />
                  <button type="button" onClick={() => !uploading && document.getElementById('assessment-upload').click()} disabled={uploading} className="btn-primary w-full shadow-md hover:shadow-lg transition-all">
                    {uploading ? <ButtonSpinner /> : 'Upload Question Pool'}
                  </button>
                </div>
              </div>
            </>
          ) : (
            <>
              {/* Configuration Step */}
              <div className="p-5 bg-indigo-50/50 dark:bg-slate-800 rounded-xl border border-indigo-100 dark:border-slate-700">
                <h4 className="text-sm font-bold text-slate-800 dark:text-slate-100 mb-2">Step 3: Configure Randomization</h4>
                <p className="text-xs text-slate-500 mb-4 leading-relaxed">
                  You uploaded varying combinations of question types and marks.
                  <br />Select exactly how many questions to randomly pull from this bank for each learner attempt.
                </p>

                {/* Detected Subjects preview */}
                {detectedSubjects.length > 0 && (
                  <div className="mb-5 p-3 bg-white dark:bg-slate-900 rounded-lg border border-indigo-100 dark:border-slate-700">
                    <p className="text-[11px] font-bold text-indigo-600 uppercase tracking-wider mb-2">Detected Subjects — Equal Distribution Enabled</p>
                    <div className="flex flex-wrap gap-1.5">
                      {detectedSubjects.map(s => (
                        <span key={s} className="px-2.5 py-1 bg-indigo-100 dark:bg-indigo-900/30 text-indigo-700 dark:text-indigo-300 rounded-full text-[11px] font-semibold">{s}</span>
                      ))}
                    </div>
                    <p className="text-[10px] text-slate-400 mt-2">Questions will be picked equally from each subject on every attempt.</p>
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
                  {Object.entries(typeMarkCounts).map(([key, maxCount]) => {
                    const [type, marks] = key.split('-');
                    const label = type === 'mcq' ? `${marks}-Mark MCQ` : `${marks}-Mark Descriptive`;
                    return (
                      <div key={key} className="space-y-1.5">
                        <label className="text-xs font-bold text-slate-700 dark:text-slate-300">{label}:</label>
                        <select 
                          className="w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg px-3 py-2 text-sm focus:ring-1 focus:ring-indigo-500 outline-none"
                          value={selectedRuleCounts[key] ?? ''}
                          onChange={(e) => setSelectedRuleCounts(p => ({ ...p, [key]: e.target.value }))}
                        >
                          {Array.from({ length: maxCount }, (_, i) => i + 1).map(num => (
                            <option key={num} value={num}>{num} {num === maxCount ? '(All)' : ''}</option>
                          ))}
                          {maxCount === 0 && <option value="0">0</option>}
                        </select>
                      </div>
                    );
                  })}
                </div>

                {/* Time Limit Picker */}
                <div className="mt-5 p-4 bg-white dark:bg-slate-900 rounded-xl border border-indigo-100 dark:border-slate-700">
                  <p className="text-xs font-bold text-slate-700 dark:text-slate-300 mb-3">⏱ Time Limit for Each Attempt:</p>
                  <div className="flex items-center gap-3">
                    <div className="flex-1 space-y-1">
                      <label className="text-[11px] text-slate-500">Hours</label>
                      <input
                        type="number" min="0" max="5"
                        value={durationHours}
                        onChange={(e) => setDurationHours(Math.max(0, parseInt(e.target.value) || 0))}
                        className="w-full bg-[#F5F7FA] dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-3 py-2 text-sm text-center font-bold focus:ring-1 focus:ring-indigo-500 outline-none"
                        placeholder="00"
                      />
                    </div>
                    <span className="text-xl font-black text-slate-400 mt-5">:</span>
                    <div className="flex-1 space-y-1">
                      <label className="text-[11px] text-slate-500">Minutes</label>
                      <input
                        type="number" min="0" max="59"
                        value={durationMinutes}
                        onChange={(e) => setDurationMins(Math.min(59, Math.max(0, parseInt(e.target.value) || 0)))}
                        className="w-full bg-[#F5F7FA] dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-3 py-2 text-sm text-center font-bold focus:ring-1 focus:ring-indigo-500 outline-none"
                        placeholder="30"
                      />
                    </div>
                    <div className="flex-1 space-y-1">
                      <label className="text-[11px] text-slate-500">Total</label>
                      <div className="w-full bg-indigo-50 dark:bg-indigo-900/20 border border-indigo-200 dark:border-indigo-800 rounded-lg px-3 py-2 text-sm text-center font-bold text-indigo-700 dark:text-indigo-300">
                        {((parseInt(durationHours) || 0) * 60) + (parseInt(durationMinutes) || 0)} min
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              <div className="flex gap-3">
                <button type="button" onClick={() => setParsedQuestions(null)} disabled={uploading} className="btn-secondary flex-1">
                  Cancel / Re-upload
                </button>
                <button type="button" onClick={handleFinalSubmit} disabled={uploading} className="btn-primary flex-1">
                  {uploading ? <ButtonSpinner /> : 'Save Assesment Rules'}
                </button>
              </div>
            </>
          )}

        </div>
      </div>
    </div>
  );
};

// ── Main Component ────────────────────────────────────────────────────────────
const CourseLibrary = () => {
  const { showToast } = useToast();
  const [courses, setCourses]   = useState([]);
  const [loading, setLoading]   = useState(true);
  const [search, setSearch]     = useState('');
  const [uploadModal, setUploadModal] = useState(false);
  const [assessmentModal, setAssessmentModal] = useState(null);

  const fetchCourses = async () => {
    try {
      const res = await api.get('/courses');
      setCourses(res.data);
    } catch {
      showToast({ type: 'error', message: 'Failed to load courses' });
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async (course) => {
    if (!window.confirm(`Are you sure you want to delete "${course.title}"? This cannot be undone.`)) return;
    try {
      await api.delete(`/courses/${course.id}`);
      showToast({ type: 'success', message: 'Course deleted successfully' });
      fetchCourses();
    } catch (err) {
      showToast({ type: 'error', message: err.response?.data?.message || 'Failed to delete course' });
    }
  };

  useEffect(() => { fetchCourses(); }, []);

  // Header search
  useEffect(() => {
    const handler = (e) => setSearch(e.detail || '');
    window.addEventListener('lms-search', handler);
    return () => window.removeEventListener('lms-search', handler);
  }, []);

  const filtered = courses.filter(c => !search || [c.title, c.category, c.description].join(' ').toLowerCase().includes(search.toLowerCase()));

  return (
    <div className="space-y-5 max-w-7xl mx-auto">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="page-title">Course Library</h1>
        </div>
        <button onClick={() => setUploadModal(true)} className="btn-primary shrink-0">
          <Upload size={16} /> Upload New Course
        </button>
      </div>

      {/* Search */}
      <div className="relative max-w-sm">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-[#6B7280]" size={15} />
        <input className="input-field pl-9" placeholder="Search courses…"
          value={search} onChange={e => setSearch(e.target.value)} />
      </div>

      {/* Grid */}
      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {[1,2,3].map(i => <SkeletonCourseCard key={i} />)}
        </div>
      ) : filtered.length === 0 ? (
        <div className="card py-20 flex flex-col items-center gap-4 text-center">
          <BookOpen size={52} className="text-[#E5E7EB]" />
          <p className="text-[16px] font-semibold text-[#1A1A2E] dark:text-slate-100">
            {courses.length === 0 ? 'No courses uploaded yet' : 'No courses match your search'}
          </p>
          <p className="text-sm text-[#6B7280]">
            {courses.length === 0 ? 'Upload your first course material to get started' : 'Try a different search term'}
          </p>
          {courses.length === 0 && (
            <button onClick={() => setUploadModal(true)} className="btn-primary">
              <Upload size={16} /> Upload your first course
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {filtered.map(c => <CourseCard key={c.id} course={c} onManageAssessment={(course) => setAssessmentModal(course)} onDelete={handleDelete} />)}
        </div>
      )}

      {uploadModal && (
        <UploadModal
          onClose={() => setUploadModal(false)}
          onUploaded={fetchCourses}
        />
      )}

      {assessmentModal && (
        <AssessmentUploadModal
          course={assessmentModal}
          onClose={() => setAssessmentModal(null)}
        />
      )}
    </div>
  );
};

export default CourseLibrary;
