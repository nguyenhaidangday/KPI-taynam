import React, { useState, useEffect } from 'react';
import { collection, getDocs, addDoc, updateDoc, doc, serverTimestamp, deleteDoc } from 'firebase/firestore';
import { db } from '../../lib/firebase';
import { Period } from '../../types';
import { Plus, Calendar, Lock, Unlock, Edit2, Trash2 } from 'lucide-react';
import { cn } from '../../lib/utils';
import { format } from 'date-fns';

export default function PeriodManager() {
  const [periods, setPeriods] = useState<Period[]>([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [editing, setEditing] = useState<Period | null>(null);

  const [formData, setFormData] = useState({
    name: '',
    year: new Date().getFullYear(),
    status: 'open' as 'open' | 'locked',
    startDate: '',
    endDate: ''
  });

  useEffect(() => {
    fetchPeriods();
  }, []);

  const fetchPeriods = async () => {
    setLoading(true);
    const snap = await getDocs(collection(db, 'periods'));
    setPeriods(snap.docs.map(d => ({ id: d.id, ...d.data() } as Period)));
    setLoading(false);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const data = {
        ...formData,
        startDate: new Date(formData.startDate),
        endDate: new Date(formData.endDate)
      };
      
      if (editing) {
        await updateDoc(doc(db, 'periods', editing.id), data);
      } else {
        await addDoc(collection(db, 'periods'), data);
      }
      setShowModal(false);
      setEditing(null);
      fetchPeriods();
    } catch (err) {
      console.error(err);
    }
  };

  const toggleLock = async (p: Period) => {
    try {
      await updateDoc(doc(db, 'periods', p.id), {
        status: p.status === 'open' ? 'locked' : 'open'
      });
      fetchPeriods();
    } catch (err) {
      console.error(err);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-2xl font-bold text-slate-800">Quản lý kỳ đánh giá</h1>
          <p className="text-slate-500">Thiết lập các mốc thời gian đánh giá KPI</p>
        </div>
        <button 
          onClick={() => { setEditing(null); setShowModal(true); }}
          className="flex items-center gap-2 bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 transition-all font-bold"
        >
          <Plus className="w-5 h-5" />
          Thêm kỳ mới
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {loading ? (
          <div className="col-span-full text-center py-12">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto"></div>
          </div>
        ) : periods.map(p => (
          <div key={p.id} className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm hover:shadow-md transition-shadow">
            <div className="flex justify-between items-start mb-4">
              <div className="p-3 bg-blue-50 rounded-xl text-blue-600">
                <Calendar className="w-6 h-6" />
              </div>
              <span className={cn(
                "px-2.5 py-1 rounded-full text-[10px] font-black uppercase tracking-wider",
                p.status === 'open' ? "bg-green-100 text-green-700" : "bg-red-100 text-red-700"
              )}>
                {p.status === 'open' ? 'Đang mở' : 'Đã khóa'}
              </span>
            </div>
            <h3 className="text-lg font-bold text-slate-800 mb-1">{p.name}</h3>
            <p className="text-sm text-slate-400 font-medium mb-6">Năm {p.year}</p>
            
            <div className="space-y-3 mb-6">
              <div className="flex justify-between text-sm">
                <span className="text-slate-400">Bắt đầu:</span>
                <span className="font-semibold text-slate-700">{format(p.startDate.toDate ? p.startDate.toDate() : new Date(p.startDate), 'dd/MM/yyyy')}</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-slate-400">Kết thúc:</span>
                <span className="font-semibold text-slate-700">{format(p.endDate.toDate ? p.endDate.toDate() : new Date(p.endDate), 'dd/MM/yyyy')}</span>
              </div>
            </div>

            <div className="flex gap-2">
              <button 
                onClick={() => toggleLock(p)}
                className={cn(
                  "flex-1 flex items-center justify-center gap-2 py-2 rounded-lg font-bold text-sm transition-colors border",
                  p.status === 'open' ? "border-slate-200 text-slate-600 hover:bg-slate-50" : "border-red-200 bg-red-50 text-red-600 hover:bg-red-100"
                )}
              >
                {p.status === 'open' ? <Lock className="w-4 h-4" /> : <Unlock className="w-4 h-4" />}
                {p.status === 'open' ? 'Khóa kỳ' : 'Mở kỳ'}
              </button>
              <button 
                onClick={() => { setEditing(p); setFormData({ name: p.name, year: p.year, status: p.status, startDate: '', endDate: '' }); setShowModal(true); }}
                className="p-2 border border-slate-200 text-slate-400 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
              >
                <Edit2 className="w-4 h-4" />
              </button>
            </div>
          </div>
        ))}
      </div>

      {showModal && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-2xl w-full max-w-md shadow-2xl overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 flex justify-between items-center">
              <h3 className="font-bold text-slate-800">{editing ? 'Sửa kỳ đánh giá' : 'Thêm kỳ đánh giá mới'}</h3>
              <button onClick={() => setShowModal(false)} className="text-slate-400 hover:text-slate-600"><Plus className="rotate-45" /></button>
            </div>
            <form onSubmit={handleSubmit} className="p-6 space-y-4">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Tên kỳ</label>
                <input 
                  type="text" required
                  className="w-full px-4 py-2 border border-slate-200 rounded-lg outline-none focus:ring-2 focus:ring-blue-500"
                  value={formData.name} onChange={e => setFormData({ ...formData, name: e.target.value })}
                  placeholder="Ví dụ: Quý III / 2024"
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                 <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">Năm</label>
                  <input 
                    type="number" required
                    className="w-full px-4 py-2 border border-slate-200 rounded-lg outline-none focus:ring-2 focus:ring-blue-500"
                    value={formData.year} onChange={e => setFormData({ ...formData, year: parseInt(e.target.value) })}
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">Trạng thái</label>
                  <select 
                    className="w-full px-4 py-2 border border-slate-200 rounded-lg outline-none focus:ring-2 focus:ring-blue-500 bg-white"
                    value={formData.status} onChange={e => setFormData({ ...formData, status: e.target.value as any })}
                  >
                    <option value="open">Đang mở</option>
                    <option value="locked">Khóa</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Ngày bắt đầu</label>
                <input 
                  type="date" required
                  className="w-full px-4 py-2 border border-slate-200 rounded-lg outline-none focus:ring-2 focus:ring-blue-500"
                  value={formData.startDate} onChange={e => setFormData({ ...formData, startDate: e.target.value })}
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Ngày kết thúc</label>
                <input 
                  type="date" required
                  className="w-full px-4 py-2 border border-slate-200 rounded-lg outline-none focus:ring-2 focus:ring-blue-500"
                  value={formData.endDate} onChange={e => setFormData({ ...formData, endDate: e.target.value })}
                />
              </div>
              <div className="pt-4 flex gap-3">
                <button 
                  type="button" onClick={() => setShowModal(false)}
                  className="flex-1 px-4 py-2 border border-slate-200 rounded-lg font-bold text-slate-600 hover:bg-slate-50 transition-colors"
                >
                  Hủy
                </button>
                <button 
                  type="submit"
                  className="flex-1 px-4 py-2 bg-blue-600 text-white rounded-lg font-bold hover:bg-blue-700 transition-all shadow-lg shadow-blue-100"
                >
                  Lưu thay đổi
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
