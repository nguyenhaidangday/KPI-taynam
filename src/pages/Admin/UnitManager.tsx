import React, { useState, useEffect } from 'react';
import { collection, getDocs, addDoc, updateDoc, doc, deleteDoc } from 'firebase/firestore';
import { db } from '../../lib/firebase';
import { useAuth } from '../../context/AuthContext';
import { Unit } from '../../types';
import { Plus, Building2, Edit2, Trash2, ChevronRight } from 'lucide-react';
import { cn } from '../../lib/utils';
import { canManageSystem } from '../../lib/permissions';

export default function UnitManager() {
  const { profile } = useAuth();
  const [units, setUnits] = useState<Unit[]>([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [editing, setEditing] = useState<Unit | null>(null);
  const [unitToDelete, setUnitToDelete] = useState<string | null>(null);

  const [formData, setFormData] = useState({
    name: '',
    level: 1,
    parentId: '',
    status: 'active' as 'active' | 'inactive'
  });

  useEffect(() => {
    if (profile && canManageSystem(profile)) {
      fetchUnits();
    }
  }, [profile]);

  if (!profile || !canManageSystem(profile)) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[400px] gap-4">
        <h2 className="text-xl font-bold text-slate-800">Quyen truy cap bi tu choi</h2>
        <p className="text-slate-500">Ban khong co quyen truy cap chuc nang quan ly don vi.</p>
      </div>
    );
  }

  const fetchUnits = async () => {
    setLoading(true);
    try {
      const snap = await getDocs(collection(db, 'units'));
      setUnits(snap.docs.map(d => ({ id: d.id, ...d.data() } as Unit)));
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      if (editing) {
        await updateDoc(doc(db, 'units', editing.id), formData);
      } else {
        await addDoc(collection(db, 'units'), formData);
      }
      setShowModal(false);
      setEditing(null);
      setFormData({ name: '', level: 1, parentId: '', status: 'active' });
      fetchUnits();
    } catch (err) {
      console.error(err);
    }
  };

  const confirmDelete = async () => {
    if (!unitToDelete) return;
    try {
      await deleteDoc(doc(db, 'units', unitToDelete));
      setUnitToDelete(null);
      fetchUnits();
    } catch (err: any) {
      console.error(err);
      alert('Lỗi xóa đơn vị. Chi tiết: ' + err?.message);
    }
  };

  const getParentName = (parentId?: string) => {
    if (!parentId) return 'Cấp cao nhất';
    return units.find(u => u.id === parentId)?.name || 'N/A';
  };

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-2xl font-bold text-slate-800">Quản lý Đơn vị</h1>
          <p className="text-slate-500">Thiết lập cơ cấu tổ chức của cơ quan</p>
        </div>
        <button 
          onClick={() => { setEditing(null); setShowModal(true); }}
          className="flex items-center gap-2 bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 transition-all shadow-lg font-bold"
        >
          <Plus className="w-5 h-5" />
          Thêm đơn vị
        </button>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-sm">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="bg-slate-50 border-b border-slate-200">
              <th className="px-6 py-4 text-xs font-bold text-slate-500 uppercase">Tên đơn vị</th>
              <th className="px-6 py-4 text-xs font-bold text-slate-500 uppercase">Cấp</th>
              <th className="px-6 py-4 text-xs font-bold text-slate-500 uppercase">Đơn vị cha</th>
              <th className="px-6 py-4 text-xs font-bold text-slate-500 uppercase text-center">Trạng thái</th>
              <th className="px-6 py-4 text-xs font-bold text-slate-500 uppercase text-right">Thao tác</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {loading ? (
              <tr><td colSpan={5} className="py-20 text-center"><div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto"></div></td></tr>
            ) : units.map(unit => (
              <tr key={unit.id} className="hover:bg-slate-50 transition-colors">
                <td className="px-6 py-4">
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-lg bg-blue-50 flex items-center justify-center text-blue-600">
                      <Building2 className="w-4 h-4" />
                    </div>
                    <span className="font-bold text-slate-700">{unit.name}</span>
                  </div>
                </td>
                <td className="px-6 py-4 text-sm text-slate-500 font-medium">Cấp {unit.level}</td>
                <td className="px-6 py-4 text-sm text-slate-500">{getParentName(unit.parentId)}</td>
                <td className="px-6 py-4 text-center">
                  <span className={cn(
                    "px-2 py-1 rounded-full text-[10px] font-black uppercase",
                    unit.status === 'active' ? "bg-green-100 text-green-700" : "bg-slate-100 text-slate-500"
                  )}>
                    {unit.status === 'active' ? 'Hoạt động' : 'Khóa'}
                  </span>
                </td>
                <td className="px-6 py-4 text-right">
                  <div className="flex justify-end gap-2">
                    <button 
                      onClick={() => { setEditing(unit); setFormData({ name: unit.name, level: unit.level, parentId: unit.parentId || '', status: unit.status }); setShowModal(true); }}
                      className="p-2 text-slate-400 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
                    >
                      <Edit2 className="w-4 h-4" />
                    </button>
                    <button 
                      onClick={() => setUnitToDelete(unit.id)}
                      className="p-2 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {unitToDelete && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-3xl w-full max-w-sm shadow-2xl p-6 text-center">
            <Trash2 className="w-12 h-12 text-rose-500 mx-auto mb-4" />
            <h3 className="text-lg font-black text-slate-800 mb-2">Xác nhận xóa đơn vị</h3>
            <p className="text-slate-500 text-sm mb-6">Bạn có chắc chắn muốn xóa đơn vị này? Hành động này không thể hoàn tác.</p>
            <div className="flex gap-3">
              <button 
                onClick={() => setUnitToDelete(null)}
                className="flex-1 px-4 py-3 bg-slate-100 text-slate-700 font-bold rounded-xl hover:bg-slate-200 transition-colors"
              >
                Hủy bỏ
              </button>
              <button 
                onClick={confirmDelete}
                className="flex-1 px-4 py-3 bg-rose-500 text-white font-bold rounded-xl hover:bg-rose-600 transition-colors"
              >
                Xóa ngay
              </button>
            </div>
          </div>
        </div>
      )}

      {showModal && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-2xl w-full max-w-md shadow-2xl overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 flex justify-between items-center">
              <h3 className="font-bold text-slate-800">{editing ? 'Sửa đơn vị' : 'Thêm đơn vị mới'}</h3>
              <button onClick={() => setShowModal(false)} className="text-slate-400 hover:text-slate-600 text-xl font-bold">×</button>
            </div>
            <form onSubmit={handleSubmit} className="p-6 space-y-4">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Tên đơn vị</label>
                <input 
                  type="text" required
                  className="w-full px-4 py-2 border border-slate-200 rounded-lg outline-none focus:ring-2 focus:ring-blue-500"
                  value={formData.name} onChange={e => setFormData({ ...formData, name: e.target.value })}
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">Cấp đơn vị</label>
                  <input 
                    type="number" required min="1"
                    className="w-full px-4 py-2 border border-slate-200 rounded-lg outline-none focus:ring-2 focus:ring-blue-500"
                    value={formData.level} onChange={e => setFormData({ ...formData, level: parseInt(e.target.value) })}
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">Trạng thái</label>
                  <select 
                    className="w-full px-4 py-2 border border-slate-200 rounded-lg outline-none focus:ring-2 focus:ring-blue-500 bg-white shadow-sm"
                    value={formData.status} onChange={e => setFormData({ ...formData, status: e.target.value as any })}
                  >
                    <option value="active">Hoạt động</option>
                    <option value="inactive">Khóa</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Đơn vị cha</label>
                <select 
                  className="w-full px-4 py-2 border border-slate-200 rounded-lg outline-none focus:ring-2 focus:ring-blue-500 bg-white shadow-sm"
                  value={formData.parentId} onChange={e => setFormData({ ...formData, parentId: e.target.value })}
                >
                  <option value="">Cấp cao nhất</option>
                  {units.filter(u => u.id !== editing?.id).map(u => (
                    <option key={u.id} value={u.id}>{u.name}</option>
                  ))}
                </select>
              </div>
              <div className="pt-4 flex gap-3">
                <button type="button" onClick={() => setShowModal(false)} className="flex-1 py-2 border border-slate-200 rounded-lg font-bold text-slate-600 hover:bg-slate-50">Hủy</button>
                <button type="submit" className="flex-1 py-2 bg-blue-600 text-white rounded-lg font-bold hover:bg-blue-700 shadow-lg shadow-blue-100">Lưu thông tin</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
