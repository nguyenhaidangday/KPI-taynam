import React, { useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { 
  collection, 
  getDocs, 
  addDoc, 
  updateDoc, 
  doc, 
  getDoc,
  serverTimestamp,
  Timestamp 
} from 'firebase/firestore';
import { db } from '../../lib/firebase';
import { useAuth } from '../../context/AuthContext';
import { Task, Period, Unit, UserProfile, TaskStatus } from '../../types';
import { 
  Save, 
  X, 
  Calendar, 
  User, 
  FileText, 
  Briefcase,
  AlertCircle,
  Plus,
  Trash2,
  Clock,
  Mail
} from 'lucide-react';
import { format } from 'date-fns';
import { Milestone } from '../../types';
import { cn } from '../../lib/utils';

import { 
  isAdmin, 
  isLeader, 
  isTaskGiver, 
  canUpdateTask,
  canCreateTask
} from '../../lib/permissions';

export default function TaskForm() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { profile } = useAuth();
  const [loading, setLoading] = useState(false);
  const [fetching, setFetching] = useState(!!id);

  const [periods, setPeriods] = useState<Period[]>([]);
  const [units, setUnits] = useState<Unit[]>([]);
  const [users, setUsers] = useState<UserProfile[]>([]);

  const [formData, setFormData] = useState({
    title: '',
    content: '',
    basis: '',
    resultRequired: '',
    unitId: '',
    assigneeId: '',
    reviewerId: '',
    assignedDate: format(new Date(), 'yyyy-MM-dd'),
    deadline: '',
    status: 'pending' as TaskStatus,
    progress: 0,
    emailOnCreation: false,
    emailOnMilestone: false,
  });

  const [milestones, setMilestones] = useState<Milestone[]>([]);
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [selectedDate, setSelectedDate] = useState('');
  const [milestoneLabel, setMilestoneLabel] = useState('');

  // Can current user update THIS specific task?
  const [canUserUpdate, setCanUserUpdate] = useState(false);

  useEffect(() => {
    const fetchData = async () => {
      try {
        const [unitSnap, userSnap] = await Promise.all([
          getDocs(collection(db, 'units')),
          getDocs(collection(db, 'users'))
        ]);

        setUnits(unitSnap.docs.map(d => ({ id: d.id, ...d.data() } as Unit)));
        setUsers(userSnap.docs.map(d => ({ uid: d.id, ...d.data() } as UserProfile)).filter(u => u.status === 'active'));

        if (id) {
          const taskDoc = await getDoc(doc(db, 'tasks', id));
          if (taskDoc.exists()) {
            const data = taskDoc.data() as Task;
            setFormData({
              title: data.title,
              content: data.content,
              basis: data.basis || '',
              resultRequired: data.resultRequired || '',
              unitId: data.unitId,
              assigneeId: data.assigneeId,
              reviewerId: data.reviewerId || '',
              assignedDate: data.assignedDate ? format(data.assignedDate.toDate(), 'yyyy-MM-dd') : format(new Date(), 'yyyy-MM-dd'),
              deadline: data.deadline ? format(data.deadline.toDate(), 'yyyy-MM-dd') : '',
              status: data.status,
              progress: data.progress,
              emailOnCreation: !!data.emailOnCreation,
              emailOnMilestone: !!data.emailOnMilestone,
            });
            if (data.milestones) {
              setMilestones(data.milestones.map((m: any) => ({
                ...m,
                date: m.date.toDate ? m.date.toDate().toISOString().split('T')[0] : m.date
              })));
            }

            if (profile) {
              setCanUserUpdate(canUpdateTask(profile, data));
            }
          }
        } else {
           if (profile) {
              setCanUserUpdate(canCreateTask(profile));
           }
        }
      } catch (err) {
        console.error(err);
      } finally {
        setFetching(false);
      }
    };
    fetchData();
  }, [id, profile]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile || !canUserUpdate) {
      alert('Bạn không có quyền thực hiện thao tác này');
      return;
    };
    setLoading(true);

    try {
      const savedMilestones = milestones.map(m => ({
        ...m,
        date: Timestamp.fromDate(new Date(m.date))
      }));

      const assigneeObj = users.find(u => u.uid === formData.assigneeId);
      
      const taskData: any = {
        ...formData,
        deadline: formData.deadline ? Timestamp.fromDate(new Date(formData.deadline)) : null,
        assignedDate: formData.assignedDate ? Timestamp.fromDate(new Date(formData.assignedDate)) : serverTimestamp(),
        milestones: savedMilestones,
        updatedAt: serverTimestamp(),
      };

      if (assigneeObj) {
        taskData.assigneeEmail = assigneeObj.email || '';
        taskData.assigneeName = assigneeObj.fullName || '';
      }

      if (id) {
        await updateDoc(doc(db, 'tasks', id), taskData);
      } else {
        await addDoc(collection(db, 'tasks'), {
          ...taskData,
          creatorId: profile.uid,
          createdAt: serverTimestamp(),
        });
      }
      navigate('/tasks');
    } catch (err) {
      console.error(err);
      alert('Có lỗi xảy ra khi lưu nhiệm vụ. Hãy kiểm tra lại quyền hạn hoặc kết nối.');
    } finally {
      setLoading(false);
    }
  };

  const isPrivileged = profile ? (isAdmin(profile) || isLeader(profile) || isTaskGiver(profile)) : false;
  const isAssignee = profile?.uid === formData.assigneeId;
  const canEditMainFields = isPrivileged; 
  const canEditProgress = isPrivileged || isAssignee;

  if (fetching) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <button 
            onClick={() => navigate('/tasks')}
            className="p-2 hover:bg-slate-100 rounded-lg transition-colors"
          >
            <X className="w-6 h-6 text-slate-500" />
          </button>
          <div>
            <h1 className="text-2xl font-black text-slate-800">
              {id ? 'Chỉnh sửa nhiệm vụ' : 'Giao nhiệm vụ mới'}
            </h1>
            <p className="text-slate-500 text-sm">Điền đầy đủ thông tin để theo dõi tiến độ</p>
          </div>
        </div>
      </div>

      {!canUserUpdate && !fetching ? (
        <div className="max-w-4xl mx-auto p-12 text-center bg-white rounded-3xl border border-slate-200 mt-20">
           <AlertCircle className="w-16 h-16 text-amber-500 mx-auto mb-4" />
           <h2 className="text-2xl font-black text-slate-800">Quyền truy cập bị hạn chế</h2>
           <p className="text-slate-500 mt-2">Bạn không có quyền chỉnh sửa nhiệm vụ này.</p>
           <button onClick={() => navigate('/tasks')} className="mt-8 px-8 py-3 bg-slate-900 text-white rounded-2xl font-black">QUAY LẠI DANH SÁCH</button>
        </div>
      ) : (
      <form onSubmit={handleSubmit} className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="md:col-span-2 space-y-6">
          <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm space-y-4">
            <h3 className="flex items-center gap-2 font-bold text-slate-800 text-lg mb-2">
              <FileText className="w-5 h-5 text-blue-600" /> Nội dung chính
            </h3>
            
            <div>
              <label className="block text-sm font-bold text-slate-700 mb-1">Tiêu đề nhiệm vụ</label>
              <input 
                type="text" required
                disabled={!canEditMainFields}
                placeholder="Nhập tiêu đề công việc..."
                className="w-full px-4 py-3 border border-slate-200 rounded-xl focus:ring-2 focus:ring-blue-500 outline-none transition-all font-medium disabled:bg-slate-50"
                value={formData.title}
                onChange={e => setFormData({ ...formData, title: e.target.value })}
              />
            </div>

            <div>
              <label className="block text-sm font-bold text-slate-700 mb-1">Căn cứ (Quyết định, Kế hoạch...)</label>
              <input 
                type="text" required
                disabled={!canEditMainFields}
                placeholder="VD: Kế hoạch 123/KH-UBND ngày 01/01/2024"
                className="w-full px-4 py-2 border border-slate-200 rounded-xl focus:ring-2 focus:ring-blue-500 outline-none transition-all disabled:bg-slate-50"
                value={formData.basis}
                onChange={e => setFormData({ ...formData, basis: e.target.value })}
              />
            </div>

            <div>
              <label className="block text-sm font-bold text-slate-700 mb-1">Mô tả chi tiết</label>
              <textarea 
                rows={4}
                disabled={!canEditMainFields}
                placeholder="Mô tả các bước thực hiện cụ thể..."
                className="w-full px-4 py-2 border border-slate-200 rounded-xl focus:ring-2 focus:ring-blue-500 outline-none transition-all resize-none disabled:bg-slate-50"
                value={formData.content}
                onChange={e => setFormData({ ...formData, content: e.target.value })}
              />
            </div>

            <div>
              <label className="block text-sm font-bold text-slate-700 mb-1">Kết quả cần đạt</label>
              <textarea 
                rows={2}
                disabled={!canEditMainFields}
                placeholder="VD: Báo cáo tổng kết, Văn bản đóng góp ý kiến..."
                className="w-full px-4 py-2 border border-slate-200 rounded-xl focus:ring-2 focus:ring-blue-500 outline-none transition-all resize-none disabled:bg-slate-50"
                value={formData.resultRequired}
                onChange={e => setFormData({ ...formData, resultRequired: e.target.value })}
              />
            </div>
          </div>

          <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm space-y-6">
            <div className="flex justify-between items-center">
              <h3 className="flex items-center gap-2 font-bold text-slate-800 text-lg">
                <Clock className="w-5 h-5 text-blue-600" /> Các mốc báo cáo kết quả
              </h3>
              {canEditMainFields && (
                <button 
                  type="button" 
                  onClick={() => setShowDatePicker(true)}
                  className="flex items-center gap-1 bg-blue-50 text-blue-600 px-3 py-1.5 rounded-xl font-bold text-xs hover:bg-blue-100 transition-all"
                >
                  <Plus className="w-4 h-4" /> THÊM MỐC
                </button>
              )}
            </div>
            
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {milestones.length === 0 && (
                <div className="col-span-full text-center py-8 border-2 border-dashed border-slate-100 rounded-2xl">
                  <p className="text-slate-400 text-sm italic">Chưa có mốc thời gian báo cáo nào.</p>
                </div>
              )}
              {milestones.sort((a,b) => new Date(a.date).getTime() - new Date(b.date).getTime()).map((m, idx) => (
                <div key={idx} className="group relative bg-slate-50 border border-slate-100 p-4 rounded-xl flex items-center gap-3">
                   <div className="w-10 h-10 rounded-lg bg-white shadow-sm flex flex-col items-center justify-center text-blue-600 font-bold border border-slate-100 font-mono">
                     <span className="text-[10px] leading-tight uppercase font-black">{new Date(m.date).toLocaleDateString('vi-VN', { month: 'short' })}</span>
                     <span className="text-lg leading-tight">{new Date(m.date).getDate()}</span>
                   </div>
                   <div className="flex-1 min-w-0">
                     <p className="font-bold text-slate-700 text-sm truncate">{m.label}</p>
                     <p className="text-[10px] text-slate-400 uppercase tracking-tighter">{format(new Date(m.date), 'dd/MM/yyyy')}</p>
                   </div>
                   {canEditMainFields && (
                    <button 
                      type="button"
                      onClick={() => setMilestones(milestones.filter((_, i) => i !== idx))}
                      className="p-1.5 text-slate-400 hover:text-red-500 rounded-lg hover:bg-red-50 transition-all"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                   )}
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="space-y-6">
          <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm space-y-4">
            <h3 className="flex items-center gap-2 font-bold text-slate-800 text-lg mb-2">
              <Briefcase className="w-5 h-5 text-blue-600" /> Quản lý thực hiện
            </h3>

            <div>
              <label className="block text-sm font-bold text-slate-700 mb-1">Ngày giao nhiệm vụ</label>
              <div className="relative">
                <Calendar className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                <input 
                  type="date" required
                  disabled={!canEditMainFields}
                  className="w-full pl-10 pr-4 py-2 border border-slate-200 rounded-xl focus:ring-2 focus:ring-blue-500 outline-none transition-all disabled:bg-slate-50"
                  value={formData.assignedDate}
                  onChange={e => setFormData({ ...formData, assignedDate: e.target.value })}
                />
              </div>
            </div>

            <div>
              <label className="block text-sm font-bold text-slate-700 mb-1">Đơn vị chủ trì</label>
              <select 
                required
                disabled={!canEditMainFields}
                className="w-full px-4 py-2 border border-slate-200 rounded-xl focus:ring-2 focus:ring-blue-500 outline-none bg-white transition-all disabled:opacity-50"
                value={formData.unitId}
                onChange={e => {
                    const val = e.target.value;
                    setFormData({ ...formData, unitId: val, assigneeId: '' });
                }}
              >
                <option value="">Chọn đơn vị</option>
                {units.map(u => <option key={u.id} value={u.id}>{u.name}</option>)}
              </select>
            </div>

            <div>
              <label className="block text-sm font-bold text-slate-700 mb-1">Người nhận nhiệm vụ</label>
              <select 
                required
                disabled={!canEditMainFields}
                className="w-full px-4 py-2 border border-slate-200 rounded-xl focus:ring-2 focus:ring-blue-500 outline-none bg-white transition-all disabled:opacity-50"
                value={formData.assigneeId}
                onChange={e => setFormData({ ...formData, assigneeId: e.target.value })}
              >
                <option value="">Chọn cán bộ</option>
                {users
                    .filter(u => u.unitId === formData.unitId)
                    .map(u => <option key={u.uid} value={u.uid}>{u.fullName} ({u.email})</option>)
                }
              </select>
              {!formData.unitId && !canEditMainFields && <p className="text-[10px] text-amber-600 mt-1 flex items-center gap-1"><AlertCircle className="w-3 h-3"/> Hãy chọn đơn vị trước</p>}
            </div>

            <div>
              <label className="block text-sm font-bold text-slate-700 mb-1">Người thẩm định (Reviewer)</label>
              <select 
                disabled={!canEditMainFields}
                className="w-full px-4 py-2 border border-slate-200 rounded-xl focus:ring-2 focus:ring-blue-500 outline-none bg-white transition-all disabled:opacity-50"
                value={formData.reviewerId}
                onChange={e => setFormData({ ...formData, reviewerId: e.target.value })}
              >
                <option value="">Không bắt buộc</option>
                {users
                    .filter(u => u.unitId === formData.unitId && u.role === 'reviewer')
                    .map(u => <option key={u.uid} value={u.uid}>{u.fullName} ({u.email})</option>)
                }
              </select>
            </div>

            <div>
              <label className="block text-sm font-bold text-slate-700 mb-1">Hạn hoàn thành</label>
              <div className="relative">
                <Calendar className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                <input 
                  type="date" required
                  disabled={!canEditMainFields}
                  className="w-full pl-10 pr-4 py-2 border border-slate-200 rounded-xl focus:ring-2 focus:ring-blue-500 outline-none transition-all disabled:bg-slate-50"
                  value={formData.deadline}
                  onChange={e => setFormData({ ...formData, deadline: e.target.value })}
                />
              </div>
            </div>

            {id && (
               <div>
                  <label className="block text-sm font-bold text-slate-700 mb-1">Tiến độ ({formData.progress}%)</label>
                  <input 
                    type="range" min="0" max="100" step="5"
                    disabled={!canEditProgress}
                    className="w-full h-2 bg-slate-100 rounded-lg appearance-none cursor-pointer accent-blue-600 disabled:opacity-50"
                    value={formData.progress}
                    onChange={e => setFormData({ ...formData, progress: parseInt(e.target.value) })}
                  />
               </div>
            )}
            
            {canEditMainFields && (
              <div className="pt-2 border-t border-slate-100 space-y-3">
                <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Tùy chọn thông báo</p>
                <label className="flex items-center gap-3 cursor-pointer group">
                  <div className="relative">
                    <input 
                      type="checkbox" 
                      className="peer sr-only"
                      checked={formData.emailOnCreation}
                      onChange={e => setFormData({ ...formData, emailOnCreation: e.target.checked })}
                    />
                    <div className="w-10 h-6 bg-slate-200 rounded-full peer peer-checked:bg-blue-600 transition-all"></div>
                    <div className="absolute left-1 top-1 w-4 h-4 bg-white rounded-full transition-all peer-checked:translate-x-4"></div>
                  </div>
                  <span className="text-xs font-bold text-slate-600 group-hover:text-blue-600 transition-colors">Gửi mail khi giao việc</span>
                </label>
                <label className="flex items-center gap-3 cursor-pointer group">
                  <div className="relative">
                    <input 
                      type="checkbox" 
                      className="peer sr-only"
                      checked={formData.emailOnMilestone}
                      onChange={e => setFormData({ ...formData, emailOnMilestone: e.target.checked })}
                    />
                    <div className="w-10 h-6 bg-slate-200 rounded-full peer peer-checked:bg-blue-600 transition-all"></div>
                    <div className="absolute left-1 top-1 w-4 h-4 bg-white rounded-full transition-all peer-checked:translate-x-4"></div>
                  </div>
                  <span className="text-xs font-bold text-slate-600 group-hover:text-blue-600 transition-colors">Gửi mail khi đến mốc báo cáo</span>
                </label>
              </div>
            )}
          </div>

          <div className="pt-4 space-y-3">
            <button 
              type="submit"
              disabled={loading}
              className="w-full bg-blue-600 text-white font-black py-4 rounded-2xl hover:bg-blue-700 active:scale-95 transition-all shadow-xl shadow-blue-100 flex items-center justify-center gap-2 disabled:opacity-50"
            >
              <Save className="w-5 h-5" />
              {id ? 'CẬP NHẬT NHIỆM VỤ' : 'GIAO NHIỆM VỤ'}
            </button>
            <button 
              type="button"
              onClick={() => navigate('/tasks')}
              className="w-full bg-white border border-slate-200 text-slate-600 font-bold py-3 rounded-2xl hover:bg-slate-50 transition-all"
            >
              Hủy bỏ
            </button>
          </div>
        </div>
      </form>
      )}

      {showDatePicker && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-3xl w-full max-w-sm shadow-2xl overflow-hidden border border-slate-200">
            <div className="px-6 py-4 border-b border-slate-100 flex justify-between items-center bg-slate-50/50">
              <h4 className="font-black text-slate-800 uppercase tracking-widest text-xs">Thêm mốc báo cáo</h4>
              <button onClick={() => setShowDatePicker(false)} className="text-slate-400 hover:text-slate-600">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-6 space-y-4">
              <div>
                <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1.5">Ngày báo cáo</label>
                <input 
                  type="date"
                  className="w-full px-4 py-3 border border-slate-200 rounded-xl outline-none focus:ring-2 focus:ring-blue-500 font-bold"
                  value={selectedDate}
                  onChange={e => setSelectedDate(e.target.value)}
                />
              </div>
              <div>
                <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1.5">Nội dung báo cáo</label>
                <input 
                  type="text"
                  placeholder="VD: Báo cáo kết quả đợt 1..."
                  className="w-full px-4 py-3 border border-slate-200 rounded-xl outline-none focus:ring-2 focus:ring-blue-500 font-bold"
                  value={milestoneLabel}
                  onChange={e => setMilestoneLabel(e.target.value)}
                />
              </div>
              <button 
                type="button"
                disabled={!selectedDate || !milestoneLabel}
                onClick={() => {
                  setMilestones([...milestones, { label: milestoneLabel, date: selectedDate, isCompleted: false }]);
                  setSelectedDate('');
                  setMilestoneLabel('');
                  setShowDatePicker(false);
                }}
                className="w-full bg-blue-600 text-white font-black py-3 rounded-xl hover:bg-blue-700 disabled:opacity-50 transition-all shadow-lg shadow-blue-100"
              >
                XÁC NHẬN THÊM
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
