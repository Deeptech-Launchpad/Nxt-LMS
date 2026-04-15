import React, { useState, useEffect } from 'react';
import api from '../../api/api';
import { 
  Plus, 
  Layers, 
  ChevronRight, 
  ChevronLeft, 
  Users, 
  BookOpen, 
  CheckCircle2,
  Trash2,
  GripVertical,
  AlertCircle
} from 'lucide-react';

const BatchCreation = ({ editId }) => {
  const [step, setStep] = useState(1);
  const [courses, setCourses] = useState([]);
  const [users, setUsers] = useState([]);
  const [assignedUsers, setAssignedUsers] = useState([]);
  const [userFilters, setUserFilters] = useState({ search: '', department: '', role: '' });
  const [departments, setDepartments] = useState([]);
  const [designations, setDesignations] = useState([]);
  const [locations, setLocations] = useState([]);
  const [batchData, setBatchData] = useState({
    name: '',
    description: '',
    start_date: '',
    end_date: '',
    criteria: { department: '', designation: '', location: '' }
  });
  const [selectedCourses, setSelectedCourses] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');

  useEffect(() => {
    fetchCourses();
    fetchUsers();
    if (editId) {
      fetchBatchForEdit();
    }
  }, [editId]);

  const fetchBatchForEdit = async () => {
    try {
      const res = await api.get(`/batches/${editId}`);
      const batch = res.data;
      setBatchData({
        name: batch.name || '',
        description: batch.description || '',
        start_date: batch.start_date ? batch.start_date.split('T')[0] : '',
        end_date: batch.end_date ? batch.end_date.split('T')[0] : '',
        criteria: batch.criteria_json || { department: '', designation: '', location: '' }
      });
      if (batch.courses) {
        setSelectedCourses(batch.courses.map(c => ({
          ...c, order: c.order_number
        })));
      }
      if (batch.users) {
        setAssignedUsers(batch.users);
      }
    } catch (err) {
      console.error('Failed to fetch batch details for edit', err);
    }
  };

  const fetchUsers = async () => {
    try {
      const res = await api.get('/users');
      const sortedUsers = res.data.sort((a, b) => a.name.localeCompare(b.name));
      setUsers(sortedUsers);
      const uniqueDepts = [...new Set(sortedUsers.map(u => (u.department || '').trim()).filter(Boolean))];
      const uniqueDesigs = [...new Set(sortedUsers.map(u => (u.designation || '').trim()).filter(Boolean))];
      const uniqueLocs = [...new Set(sortedUsers.map(u => (u.location || '').trim()).filter(Boolean))];
      setDepartments(uniqueDepts.sort());
      setDesignations(uniqueDesigs.sort());
      setLocations(uniqueLocs.sort());
    } catch (err) {
      console.error(err);
    }
  };

  const fetchCourses = async () => {
    try {
      const res = await api.get('/courses');
      setCourses(res.data);
    } catch (err) {
      console.error(err);
    } finally {
      setIsLoading(false);
    }
  };

  const toggleCourse = (course) => {
    if (selectedCourses.find(c => c.id === course.id)) {
      setSelectedCourses(selectedCourses.filter(c => c.id !== course.id));
    } else {
      setSelectedCourses([...selectedCourses, { ...course, order: selectedCourses.length + 1 }]);
    }
  };

  const handleCreateBatch = async () => {
    if (!batchData.name || !batchData.start_date) {
      alert("Batch Name and Start Date are required.");
      return;
    }
    setIsSubmitting(true);
    try {
      let batchId = editId;
      if (editId) {
        // 1. Update Batch
        await api.put(`/batches/${editId}`, batchData);
      } else {
        // 1. Create Batch
        const batchRes = await api.post('/batches', batchData);
        batchId = batchRes.data.id;
      }

      // 2. Map Courses
      const courseMappings = selectedCourses.map((c, i) => ({
        courseId: c.id,
        orderNumber: i + 1
      }));
      await api.post(`/batches/${batchId}/courses`, { courseMappings });

      // 3. Trigger Auto-enrollment & Manual Assignment
      await api.post(`/batches/${batchId}/enroll`, {
        manualUserIds: assignedUsers.map(u => u.id)
      });

      alert(`Batch ${editId ? 'updated' : 'created'} and users enrolled successfully!`);
      window.location.href = '/sme/dashboard';
    } catch (err) {
      alert('Error creating batch: ' + (err.response?.data?.message || err.message));
    } finally {
      setIsSubmitting(false);
    }
  };

  if (isLoading) return <div className="h-96 flex items-center justify-center"><div className="animate-spin rounded-full h-12 w-12 border-4 border-primary-500 border-t-transparent"></div></div>;

  return (
    <div className="max-w-4xl mx-auto py-6 animate-in slide-in-from-bottom-4 duration-500">
      {/* Stepper */}
      <div className="flex items-center justify-between mb-12 relative px-8">
        {[1, 2, 3, 4].map((s) => (
          <div key={s} className="flex flex-col items-center relative z-10">
            <div className={`w-10 h-10 rounded-full flex items-center justify-center font-bold transition-all ${
              step >= s ? 'bg-primary-600 text-white' : 'bg-slate-200 text-slate-500'
            }`}>
              {step > s ? <CheckCircle2 size={20} /> : s}
            </div>
            <span className={`text-[10px] mt-2 font-bold uppercase tracking-widest text-center ${
              step >= s ? 'text-primary-600' : 'text-slate-400'
            }`}>
              {s === 1 ? 'Batch Info' : s === 2 ? 'Eligibility' : s === 3 ? 'Course Selection' : 'Assign'}
            </span>
          </div>
        ))}
        <div className="absolute left-8 right-8 top-5 h-0.5 bg-slate-100 -z-0">
          <div 
            className="h-full bg-primary-600 transition-all duration-300" 
            style={{ width: `${((step - 1) / 3) * 100}%` }}
          />
        </div>
      </div>

      <div className="card shadow-xl border-slate-100 p-8">
        {step === 1 && (
          <div className="space-y-6 animate-in fade-in duration-300">
            <div>
              <h3 className="text-xl font-bold text-slate-800">Batch Information</h3>
              <p className="text-slate-500 text-sm">Define the name and timeframe for this training batch.</p>
            </div>
            <div className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-500 uppercase tracking-widest mb-1.5 ml-1">Batch Name</label>
                <input 
                  type="text" 
                  value={batchData.name}
                  onChange={(e) => setBatchData({...batchData, name: e.target.value})}
                  className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary-500/20"
                  placeholder="e.g. Q1 Engineering Onboarding 2024"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-500 uppercase tracking-widest mb-1.5 ml-1">Description</label>
                <textarea 
                  value={batchData.description}
                  onChange={(e) => setBatchData({...batchData, description: e.target.value})}
                  className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary-500/20 h-24 resize-none"
                />
              </div>
              <div className="grid grid-cols-2 gap-6">
                <div>
                  <label className="block text-xs font-bold text-slate-500 uppercase tracking-widest mb-1.5 ml-1">Start Date</label>
                  <input 
                    type="date" 
                    value={batchData.start_date}
                    onChange={(e) => setBatchData({...batchData, start_date: e.target.value})}
                    className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-500 uppercase tracking-widest mb-1.5 ml-1">End Date</label>
                  <input 
                    type="date" 
                    value={batchData.end_date}
                    onChange={(e) => setBatchData({...batchData, end_date: e.target.value})}
                    className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl"
                  />
                </div>
              </div>
            </div>
          </div>
        )}

        {step === 2 && (
          <div className="space-y-6 animate-in fade-in duration-300">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-indigo-50 text-indigo-600 rounded-lg"><Users size={20} /></div>
              <div>
                <h3 className="text-xl font-bold text-slate-800">Eligibility Criteria</h3>
                <p className="text-slate-500 text-sm">Target specific departments or roles for automatic enrollment.</p>
              </div>
            </div>
            <div className="p-6 bg-slate-50 rounded-2xl border border-slate-200 space-y-5">
              <div className="grid grid-cols-2 gap-6">
                <div>
                  <label className="block text-xs font-bold text-slate-500 uppercase mb-1.5">Department</label>
                  <select 
                    value={batchData.criteria.department}
                    onChange={(e) => setBatchData({...batchData, criteria: {...batchData.criteria, department: e.target.value}})}
                    className="w-full px-4 py-2 bg-white border border-slate-200 rounded-lg focus:ring-2 focus:ring-primary-500/20"
                  >
                    <option value="">Any Department</option>
                    {departments.map(d => <option key={d} value={d}>{d}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-500 uppercase mb-1.5">Designation</label>
                  <select 
                    value={batchData.criteria.designation}
                    onChange={(e) => setBatchData({...batchData, criteria: {...batchData.criteria, designation: e.target.value}})}
                    className="w-full px-4 py-2 bg-white border border-slate-200 rounded-lg focus:ring-2 focus:ring-primary-500/20"
                  >
                    <option value="">Any Designation</option>
                    {designations.map(d => <option key={d} value={d}>{d}</option>)}
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-500 uppercase mb-1.5">Division</label>
                <select 
                  value={batchData.criteria.location}
                  onChange={(e) => setBatchData({...batchData, criteria: {...batchData.criteria, location: e.target.value}})}
                  className="w-full px-4 py-2 bg-white border border-slate-200 rounded-lg focus:ring-2 focus:ring-primary-500/20"
                >
                  <option value="">Any Division</option>
                  {locations.map(l => <option key={l} value={l}>{l}</option>)}
                </select>
              </div>
              <div className="pt-4 border-t border-slate-200 flex items-center gap-3 text-slate-500 bg-white/50 p-4 rounded-xl">
                <AlertCircle size={18} className="text-primary-500 shrink-0" />
                <p className="text-xs">These criteria are used to filter the user pool in Step 4. You must manually select the users you wish to enroll and email.</p>
              </div>
            </div>
          </div>
        )}

        {step === 3 && (
          <div className="space-y-6 animate-in fade-in duration-300">
            <div>
              <h3 className="text-xl font-bold text-slate-800">Course</h3>
              <p className="text-slate-500 text-sm">Add courses from library and set their completion order.</p>
            </div>
            
            <div className="grid grid-cols-2 gap-8">
              {/* Library */}
              <div className="space-y-3">
                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest px-1">Available Material</p>
                <div className="px-1 mb-2">
                  <input type="text" placeholder="Search materials..." value={searchTerm} onChange={e => setSearchTerm(e.target.value)} className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-primary-500/20" />
                </div>
                <div className="space-y-2 max-h-[400px] overflow-auto pr-2 custom-scrollbar">
                  {courses.filter(c => c.title.toLowerCase().includes(searchTerm.toLowerCase())).map(course => (
                    <div 
                      key={course.id} 
                      onClick={() => toggleCourse(course)}
                      className={`p-3 rounded-xl border-2 cursor-pointer transition-all ${
                        selectedCourses.find(c => c.id === course.id) 
                          ? 'border-green-500 bg-green-50' 
                          : 'border-slate-100 hover:border-slate-200 bg-white'
                      }`}
                    >
                      <h4 className="text-sm font-bold text-slate-800">{course.title}</h4>
                      <p className="text-[10px] text-slate-500 uppercase">{course.category}</p>
                    </div>
                  ))}
                </div>
              </div>

              {/* Selected List - Sequence */}
              <div className="space-y-3">
                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest px-1">Mapping Flow (Drag to reorder)</p>
                <div className="space-y-2">
                  {selectedCourses.map((course, idx) => (
                    <div key={course.id} className="flex items-center gap-3 p-3 bg-white border border-slate-200 rounded-xl shadow-sm group">
                      <div className="w-6 h-6 rounded-full bg-slate-900 text-white text-[10px] flex items-center justify-center font-bold">
                        {idx + 1}
                      </div>
                      <div className="flex-1">
                        <p className="text-sm font-bold text-slate-800 truncate">{course.title}</p>
                      </div>
                      <GripVertical size={16} className="text-slate-300 cursor-grab" />
                      <button onClick={() => toggleCourse(course)} className="text-slate-300 hover:text-red-500 transition-colors">
                        <Trash2 size={16} />
                      </button>
                    </div>
                  ))}
                  {selectedCourses.length === 0 && (
                    <div className="py-20 text-center border-2 border-dashed border-slate-100 rounded-2xl">
                      <BookOpen size={32} className="mx-auto text-slate-200 mb-2" />
                      <p className="text-xs text-slate-400">Select courses from the left</p>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}

        {step === 4 && (
          <div className="space-y-6 animate-in fade-in duration-300">
            <div>
              <h3 className="text-xl font-bold text-slate-800">Assign Users</h3>
              <p className="text-slate-500 text-sm">Manually select specific users to enroll in this batch alongside auto-enrollment.</p>
            </div>
            
            <div className="grid grid-cols-2 gap-8">
              {/* User Pool */}
              <div className="space-y-3 flex flex-col h-[500px]">
                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest px-1">Available Users</p>
                <div className="px-1 space-y-2 shrink-0">
                  <input type="text" placeholder="Search by name or email..." value={userFilters.search} onChange={e => setUserFilters({...userFilters, search: e.target.value})} className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-primary-500/20" />
                  <div className="flex gap-2">
                    <select value={userFilters.department} onChange={e => setUserFilters({...userFilters, department: e.target.value})} className="flex-1 px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg">
                      <option value="">All Departments</option>
                      {departments.map(d => <option key={d} value={d}>{d}</option>)}
                    </select>
                    <select value={userFilters.role} onChange={e => setUserFilters({...userFilters, role: e.target.value})} className="flex-1 px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg">
                      <option value="">All Roles</option>
                      <option value="user">Learner</option>
                      <option value="sme">SME</option>
                      <option value="hr">HR Admin</option>
                      <option value="trainer">Trainer</option>
                    </select>
                  </div>
                </div>
                <div className="space-y-2 flex-1 overflow-auto pr-2 custom-scrollbar">
                  {users.filter(u => {
                    if (userFilters.search && !u.name.toLowerCase().includes(userFilters.search.toLowerCase()) && !u.email.toLowerCase().includes(userFilters.search.toLowerCase())) return false;
                    if (userFilters.department && u.department !== userFilters.department) return false;
                    if (userFilters.role && u.role !== userFilters.role) return false;
                    return true;
                  }).map(user => (
                    <div 
                      key={user.id} 
                      onClick={() => {
                        if (assignedUsers.find(u => u.id === user.id)) {
                          setAssignedUsers(assignedUsers.filter(u => u.id !== user.id));
                        } else {
                          setAssignedUsers([...assignedUsers, user]);
                        }
                      }}
                      className={`p-3 rounded-xl border-2 cursor-pointer transition-all ${
                        assignedUsers.find(u => u.id === user.id) 
                          ? 'border-green-500 bg-green-50' 
                          : 'border-slate-100 hover:border-slate-200 bg-white'
                      }`}
                    >
                      <h4 className="text-sm font-bold text-slate-800">{user.name}</h4>
                      <p className="text-[10px] text-slate-500 uppercase">{user.department || 'No Dept'} • {user.role}</p>
                    </div>
                  ))}
                </div>
              </div>

              {/* Assigned List */}
              <div className="space-y-3 flex flex-col h-[500px]">
                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest px-1">Selected Users ({assignedUsers.length})</p>
                <div className="space-y-2 flex-1 overflow-auto pr-2 custom-scrollbar">
                  {assignedUsers.map((user) => (
                    <div key={user.id} className="flex items-center justify-between p-3 bg-white border border-slate-200 rounded-xl shadow-sm group">
                      <div className="min-w-0 pr-4">
                        <p className="text-sm font-bold text-slate-800 truncate">{user.name}</p>
                        <p className="text-[10px] text-slate-500 uppercase truncate">{user.email}</p>
                      </div>
                      <button onClick={() => setAssignedUsers(assignedUsers.filter(u => u.id !== user.id))} className="text-slate-300 hover:text-red-500 transition-colors shrink-0">
                        <Trash2 size={16} />
                      </button>
                    </div>
                  ))}
                  {assignedUsers.length === 0 && (
                    <div className="py-20 text-center border-2 border-dashed border-slate-100 rounded-2xl">
                      <Users size={32} className="mx-auto text-slate-200 mb-2" />
                      <p className="text-xs text-slate-400">Select users from the left to manually assign them</p>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}

        <div className="flex items-center justify-between mt-12 pt-8 border-t border-slate-100">
          <button 
            disabled={step === 1}
            onClick={() => setStep(step - 1)}
            className="flex items-center gap-2 px-6 py-2.5 text-slate-500 font-bold hover:text-slate-800 transition-colors disabled:opacity-0"
          >
            <ChevronLeft size={20} /> Back
          </button>
          {step < 4 ? (
            <button 
              onClick={() => setStep(step + 1)}
              className="btn-primary"
            >
              Continue to Step {step + 1} <ChevronRight size={20} />
            </button>
          ) : (
            <button 
              onClick={handleCreateBatch}
              disabled={isSubmitting || selectedCourses.length === 0}
              className="px-8 py-3 bg-slate-900 hover:bg-black text-white rounded-xl font-bold flex items-center gap-2 shadow-xl transition-all disabled:opacity-50"
            >
              {isSubmitting ? <div className="animate-spin h-5 w-5 border-2 border-white border-t-transparent rounded-full" /> : <><CheckCircle2 size={20} /> {editId ? 'Update Batch' : 'Launch Batch'}</>}
            </button>
          )}
        </div>
      </div>
    </div>
  );
};

export default BatchCreation;
