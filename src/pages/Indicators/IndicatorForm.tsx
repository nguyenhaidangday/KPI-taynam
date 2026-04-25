import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { collection, getDocs, addDoc, updateDoc, doc, getDoc, serverTimestamp, Timestamp } from 'firebase/firestore';
import { db } from '../../lib/firebase';
import { useAuth } from '../../context/AuthContext';
import { Unit, UserProfile, Domain, Milestone, UnitOfMeasure } from '../../types';
import { Target, Save, X, Building2, Calendar, FileText, User, Plus, Trash2, Clock, Tags, Ruler } from 'lucide-react';
import { cn } from '../../lib/utils';

import { 
  isAdmin, 
  isLeader, 
  isTaskGiver, 
  canUpdateIndicator,
  canCreateIndicator 
} from '../../lib/permissions';

export default function IndicatorForm() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { profile } = useAuth();
  const [loading, setLoading] = useState(false);
  const [fetching, setFetching] = useState(!!id);
  const [units, setUnits] = useState<Unit[]>([]);
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [domains, setDomains] = useState<Domain[]>([]);
  const [uoms, setUoms] = useState<UnitOfMeasure[]>([]);
  const [canUserUpdate, setCanUserUpdate] = useState(false);

  const [formData, setFormData] = useState({
    title: '',
    content: '',
    target: '',
    type: 'Định lượng',
    domainId: '',
    unitId: '',
    assigneeId: '',
    assigneeEmail: '',
  });

  const [milestones, setMilestones] = useState<Milestone[]>([]);
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [selectedDate, setSelectedDate] = useState('');
  const [milestoneLabel, setMilestoneLabel] = useState('');

  useEffect(() => {
    const fetchData = async () => {
      try {
        const [unitSnap, userSnap, domainSnap] = await Promise.all([
          getDocs(collection(db, 'units')),
          getDocs(collection(db, 'users')),
          getDocs(collection(db, 'domains')),
        ]);
        setUnits(unitSnap.docs.map(d => ({ id: d.id, ...d.data() } as Unit)));
        setUsers(userSnap.docs.map(d => ({ uid: d.id, ...d.data() } as UserProfile)));
        setDomains(domainSnap.docs.map(d => ({ id: d.id, ...d.data() } as Domain)));
        
        if (id) {
          const indSnap = await getDoc(doc(db, 'indicators', id));
          if (indSnap.exists()) {
            const data = indSnap.data();
            const indicatorData = { id: indSnap.id, ...data } as any;
            setFormData({
              title: data.title || '',
              content: data.content || '',
              target: data.target || '',
              type: data.type || 'Định lượng',
              domainId: data.domainId || '',
              unitId: data.unitId || '',
              assigneeId: data.assigneeId || '',
              assigneeEmail: data.assigneeEmail || '',
            });
            if (data.milestones) {
              setMilestones(data.milestones.map((m: any) => ({
                ...m,
                date: m.date.toDate ? m.date.toDate().toISOString().split('T')[0] : m.date
              })));
            }
            if (profile) {
              setCanUserUpdate(canUpdateIndicator(profile, indicatorData));
            }
          }
        } else {
          if (profile) {
            setCanUserUpdate(canCreateIndicator(profile));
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

  const isPrivileged = profile ? (isAdmin(profile) || isLeader(profile) || isTaskGiver(profile)) : false;
  const readOnly = !isPrivileged;

  if (fetching) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  if (!canUserUpdate && !fetching) {
     return (
        <div className="max-w-4xl mx-auto p-12 text-center bg-white rounded-3xl border border-slate-200 mt-20">
           <Target className="w-16 h-16 text-amber-500 mx-auto mb-4" />
           <h2 className="text-2xl font-black text-slate-800">Quyền truy cập bị hạn chế</h2>
           <p className="text-slate-500 mt-2">Bạn không có quyền chỉnh sửa chỉ tiêu này.</p>
           <button onClick={() => navigate('/indicators')} className="mt-8 px-8 py-3 bg-slate-900 text-white rounded-2xl font-black">QUAY LẠI DANH SÁCH</button>
        </div>
     );
  }

  const toggleMilestone = (milestoneLabel: string, monthIndex: number) => {
    const exists = milestones.find(m => m.label === milestoneLabel);
    if (exists) {
      setMilestones(milestones.filter(m => m.label !== milestoneLabel));
    } else {
      const currentYear = new Date().getFullYear();
      const date = new Date(currentYear, monthIndex, 25);
      setMilestones([...milestones, { label: milestoneLabel, date: date.toISOString().split('T')[0], isCompleted: false }]);
    }
  };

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

      const dataToSave = {
        ...formData,
        milestones: savedMilestones,
        updatedAt: serverTimestamp(),
      };

      if (id) {
        await updateDoc(doc(db, 'indicators', id), dataToSave);
      } else {
        await addDoc(collection(db, 'indicators'), {
          ...dataToSave,
          status: 'pending',
          progress: 0,
          createdBy: profile.uid,
          createdAt: serverTimestamp(),
        });
      }
      navigate('/indicators');
    } catch (err) {
      console.error(err);
      alert('Có lỗi xảy ra khi lưu chỉ tiêu. Hãy kiểm tra lại quyền hạn hoặc kết nối.');
    } finally {
      setLoading(false);
    }
  };

  const addCustomMilestone = () => {
    if (!selectedDate || !milestoneLabel) return;
    setMilestones([...milestones, { label: milestoneLabel, date: selectedDate, isCompleted: false }]);
    setSelectedDate('');
    setMilestoneLabel('');
    setShowDatePicker(false);
  };

  const removeMilestone = (index: number) => {
    setMilestones(milestones.filter((_, i) => i !== index));
  };

  const updateMilestone = (index: number, field: keyof Milestone, value: any) => {
    const newMilestones = [...milestones];
    newMilestones[index] = { ...newMilestones[index], [field]: value };
    setMilestones(newMilestones);
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6 pb-20">
      <div className="flex justify-between items-center">
        <div className="flex items-center gap-3">
          <button onClick={() => navigate('/indicators')} className="p-2 hover:bg-slate-100 rounded-xl">
            <X className="w-6 h-6 text-slate-500" />
          </button>
          <div>
            <h1 className="text-2xl font-black text-slate-800">{id ? 'Cập nhật chỉ tiêu' : 'Thêm chỉ tiêu mới'}</h1>
            <p className="text-slate-500 text-sm">{id ? 'Chỉnh sửa thông tin chỉ tiêu hiện có' : 'Thiết lập mục tiêu KPI cho đơn vị'}</p>
          </div>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="md:col-span-2 space-y-6">
          <div className="bg-white p-8 rounded-3xl border border-slate-200 shadow-sm space-y-6">
            <h3 className="flex items-center gap-2 font-bold text-slate-800 text-lg">
              <FileText className="w-5 h-5 text-blue-600" /> Thông tin cơ bản
            </h3>
            
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-bold text-slate-700 mb-2">Tên chỉ tiêu</label>
                <input 
                  type="text" required
                  disabled={readOnly}
                  placeholder="VD: Tỷ lệ giải quyết hồ sơ đúng hạn..."
                  className="w-full px-4 py-3 border border-slate-200 rounded-xl focus:ring-2 focus:ring-blue-500 outline-none transition-all disabled:bg-slate-50"
                  value={formData.title}
                  onChange={e => setFormData({ ...formData, title: e.target.value })}
                />
              </div>

              <div>
                <label className="block text-sm font-bold text-slate-700 mb-2">Mô tả nội dung</label>
                <textarea 
                  rows={3} required
                  disabled={readOnly}
                  placeholder="Mô tả chi tiết cách thức đánh giá và phạm vi..."
                  className="w-full px-4 py-2 border border-slate-200 rounded-xl focus:ring-2 focus:ring-blue-500 outline-none transition-all resize-none disabled:bg-slate-50"
                  value={formData.content}
                  onChange={e => setFormData({ ...formData, content: e.target.value })}
                />
              </div>

              <div className="grid grid-cols-1 gap-4">
                <div>
                  <label className="flex items-center gap-2 text-sm font-bold text-slate-700 mb-2">
                    <Target className="w-4 h-4 text-blue-600" /> Mục tiêu cần đạt
                  </label>
                  <input 
                    type="text" required
                    disabled={readOnly}
                    placeholder="VD: Đạt trên 95%, Hoàn thành đúng hạn..."
                    className="w-full px-4 py-3 border border-slate-200 rounded-xl focus:ring-2 focus:ring-blue-500 outline-none transition-all font-bold disabled:bg-slate-50"
                    value={formData.target}
                    onChange={e => setFormData({ ...formData, target: e.target.value })}
                  />
                </div>
              </div>
            </div>
          </div>

          <div className="bg-white p-8 rounded-3xl border border-slate-200 shadow-sm space-y-6">
            <div className="flex justify-between items-center">
              <h3 className="flex items-center gap-2 font-bold text-slate-800 text-lg">
                <Clock className="w-5 h-5 text-blue-600" /> Thiết lập các mốc thời gian cập nhật
              </h3>
              <button 
                type="button" 
                onClick={() => setShowDatePicker(true)}
                className="flex items-center gap-1 bg-blue-50 text-blue-600 px-3 py-1.5 rounded-xl font-bold text-xs hover:bg-blue-100 transition-all"
              >
                <Plus className="w-4 h-4" /> THÊM MỐC
              </button>
            </div>
            
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {milestones.length === 0 && (
                <div className="col-span-full text-center py-12 border-2 border-dashed border-slate-100 rounded-3xl">
                  <Calendar className="w-12 h-12 text-slate-200 mx-auto mb-3" />
                  <p className="text-slate-400 text-sm font-medium italic">Chưa có mốc thời gian nào được chọn.</p>
                  <p className="text-slate-300 text-[10px] uppercase tracking-widest mt-1">Bấm thêm mốc để xác định lịch cập nhật</p>
                </div>
              )}
              {milestones.sort((a,b) => new Date(a.date).getTime() - new Date(b.date).getTime()).map((m, idx) => (
                <div key={idx} className="group relative bg-slate-50 border border-slate-100 p-4 rounded-2xl hover:border-blue-200 hover:bg-white transition-all shadow-sm hover:shadow-md">
                   <div className="flex items-center gap-3 mb-2">
                     <div className="w-10 h-10 rounded-xl bg-white shadow-sm flex flex-col items-center justify-center text-blue-600 font-bold border border-slate-100 font-mono">
                       <span className="text-[10px] leading-tight uppercase font-black">{new Date(m.date).toLocaleDateString('vi-VN', { month: 'short' })}</span>
                       <span className="text-lg leading-tight">{new Date(m.date).getDate()}</span>
                     </div>
                     <div className="flex-1 overflow-hidden">
                       <p className="font-bold text-slate-700 text-sm truncate">{m.label}</p>
                       <p className="text-[10px] text-slate-400 uppercase tracking-tighter">Hạn: {new Date(m.date).getFullYear()}</p>
                     </div>
                   </div>
                   <button 
                    type="button"
                    onClick={() => removeMilestone(idx)}
                    className="absolute -top-2 -right-2 bg-white border border-slate-200 text-slate-400 hover:text-red-500 p-1 rounded-full shadow-sm opacity-0 group-hover:opacity-100 transition-all scale-75 group-hover:scale-100"
                   >
                     <X className="w-3 h-3" />
                   </button>
                </div>
              ))}
            </div>

            {showDatePicker && (
              <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-md flex items-center justify-center p-4 z-[60]">
                <div className="bg-white rounded-[2rem] w-full max-w-sm shadow-2xl overflow-hidden border border-slate-100 animate-in fade-in zoom-in duration-200">
                  <div className="px-8 py-6 border-b border-slate-100 flex justify-between items-center bg-slate-50/50">
                    <h4 className="font-black text-slate-800 uppercase tracking-widest text-sm">Thêm mốc mới</h4>
                    <button onClick={() => setShowDatePicker(false)} className="text-slate-400 hover:text-slate-600">
                      <X className="w-5 h-5" />
                    </button>
                  </div>
                  <div className="p-8 space-y-6">
                    <div>
                      <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2">Chọn ngày cập nhật</label>
                      <input 
                        type="date"
                        className="w-full px-4 py-3 border border-slate-200 rounded-xl focus:ring-4 focus:ring-blue-100 outline-none transition-all font-bold text-slate-700"
                        value={selectedDate}
                        onChange={e => setSelectedDate(e.target.value)}
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2">Tên mốc thời gian</label>
                      <input 
                        type="text"
                        placeholder="VD: Báo cáo tháng 6..."
                        className="w-full px-4 py-3 border border-slate-200 rounded-xl focus:ring-4 focus:ring-blue-100 outline-none transition-all font-bold text-slate-700"
                        value={milestoneLabel}
                        onChange={e => setMilestoneLabel(e.target.value)}
                      />
                    </div>
                    <button 
                      type="button"
                      disabled={!selectedDate || !milestoneLabel}
                      onClick={addCustomMilestone}
                      className="w-full bg-blue-600 text-white font-black py-4 rounded-2xl hover:bg-blue-700 disabled:opacity-50 transition-all shadow-xl shadow-blue-100"
                    >
                      XÁC NHẬN THÊM
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>

        <div className="space-y-6">
          <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-sm space-y-4">
            <h3 className="flex items-center gap-2 font-bold text-slate-800 text-lg mb-2">
               Phân công & Thiết lập
            </h3>

            <div>
              <label className="flex items-center gap-2 text-sm font-bold text-slate-700 mb-2">
                <Building2 className="w-4 h-4 text-slate-400" /> Đơn vị thực hiện
              </label>
              <select 
                required
                disabled={readOnly}
                className="w-full px-4 py-2 border border-slate-200 rounded-xl focus:ring-2 focus:ring-blue-500 outline-none bg-white transition-all disabled:bg-slate-50"
                value={formData.unitId}
                onChange={e => setFormData({ ...formData, unitId: e.target.value, assigneeId: '' })}
              >
                <option value="">Chọn đơn vị</option>
                {units.map(u => <option key={u.id} value={u.id}>{u.name}</option>)}
              </select>
            </div>

            <div>
              <label className="flex items-center gap-2 text-sm font-bold text-slate-700 mb-2">
                <User className="w-4 h-4 text-slate-400" /> Người phụ trách
              </label>
              <select 
                required
                disabled={readOnly || !formData.unitId}
                className="w-full px-4 py-2 border border-slate-200 rounded-xl focus:ring-2 focus:ring-blue-500 outline-none bg-white transition-all disabled:opacity-50"
                value={formData.assigneeId}
                onChange={e => {
                  const selectedUser = users.find(u => u.uid === e.target.value);
                  setFormData({ 
                    ...formData, 
                    assigneeId: e.target.value,
                    assigneeEmail: selectedUser?.email || ''
                  });
                }}
              >
                <option value="">Chọn cán bộ</option>
                {users.filter(u => u.unitId === formData.unitId).map(u => (
                  <option key={u.uid} value={u.uid}>{u.fullName}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="flex items-center gap-2 text-sm font-bold text-slate-700 mb-2">
                <Tags className="w-4 h-4 text-slate-400" /> Lĩnh vực
              </label>
              <select 
                required
                disabled={readOnly}
                className="w-full px-4 py-2 border border-slate-200 rounded-xl focus:ring-2 focus:ring-blue-500 outline-none bg-white transition-all disabled:bg-slate-50"
                value={formData.domainId}
                onChange={e => setFormData({ ...formData, domainId: e.target.value })}
              >
                <option value="">Chọn lĩnh vực</option>
                {domains.map(d => <option key={d.id} value={d.id}>{d.name}</option>)}
              </select>
            </div>

            <div>
              <label className="block text-sm font-bold text-slate-700 mb-2">Loại chỉ tiêu</label>
              <select 
                disabled={readOnly}
                className="w-full px-4 py-2 border border-slate-200 rounded-xl focus:ring-2 focus:ring-blue-500 outline-none bg-white transition-all disabled:bg-slate-50"
                value={formData.type}
                onChange={e => setFormData({ ...formData, type: e.target.value })}
              >
                <option value="Định lượng">Định lượng (Số liệu)</option>
                <option value="Định tính">Định tính (Trạng thái)</option>
                <option value="Sự kiện">Sự kiện (Thời điểm)</option>
              </select>
            </div>
          </div>

          <div className="pt-4 space-y-3">
            <button 
              type="submit"
              disabled={loading}
              className="w-full bg-blue-600 text-white font-black py-4 rounded-2xl hover:bg-blue-700 active:scale-95 transition-all shadow-xl shadow-blue-100 flex items-center justify-center gap-2"
            >
              <Save className="w-5 h-5" />
              {loading ? 'Đang lưu...' : (id ? 'CẬP NHẬT CHỈ TIÊU' : 'LƯU CHỈ TIÊU')}
            </button>
            <button 
              type="button" 
              onClick={() => navigate('/indicators')}
              className="w-full bg-white border border-slate-200 text-slate-600 font-bold py-3 rounded-2xl hover:bg-slate-50 transition-all font-bold"
            >
              Hủy bỏ
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}
