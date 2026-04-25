import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { collection, getDocs, updateDoc, doc } from 'firebase/firestore';
import { db } from '../../lib/firebase';
import { useAuth } from '../../context/AuthContext';
import { Unit } from '../../types';
import { UserPlus, Building, Briefcase } from 'lucide-react';

export default function CompleteProfile() {
  const { profile } = useAuth();
  const [units, setUnits] = useState<Unit[]>([]);
  const [formData, setFormData] = useState({
    unitId: '',
    position: '',
    proposedRole: 'officer'
  });
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);
  const navigate = useNavigate();

  useEffect(() => {
    if (profile && profile.unitId) {
      if (profile.status !== 'pending') {
        navigate('/');
      } else if (!success) {
        setSuccess(true);
      }
    }
    const fetchUnits = async () => {
      const snap = await getDocs(collection(db, 'units'));
      setUnits(snap.docs.map(d => ({ id: d.id, ...d.data() } as Unit)));
    };
    if (!success) {
      fetchUnits();
    }
  }, [profile, navigate, success]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile) return;
    setLoading(true);
    try {
      await updateDoc(doc(db, 'users', profile.uid), {
        ...formData,
        status: 'pending' // Re-confirm pending after profile update
      });
      setSuccess(true);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  if (success) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
        <div className="bg-white p-8 rounded-3xl shadow-xl w-full max-w-md border border-slate-100 text-center">
          <div className="flex justify-center mb-6">
            <div className="w-16 h-16 bg-green-500 rounded-full flex items-center justify-center shadow-lg">
              <UserPlus className="text-white w-8 h-8" />
            </div>
          </div>
          <h1 className="text-2xl font-black text-slate-800 mb-2">Thành công!</h1>
          <p className="text-slate-600 mb-8">
            Tài khoản đang chờ duyệt, hãy vào lại sau vài phút.
          </p>
          <button
            onClick={() => window.location.href = '/'}
            className="w-full bg-blue-600 text-white font-bold py-4 rounded-2xl hover:bg-blue-700 transition-all"
          >
            Về trang chủ
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
      <div className="bg-white p-8 rounded-3xl shadow-xl w-full max-w-md border border-slate-100">
        <div className="flex justify-center mb-6">
          <div className="w-16 h-16 bg-blue-600 rounded-2xl flex items-center justify-center shadow-lg transform rotate-6">
            <UserPlus className="text-white w-8 h-8 -rotate-6" />
          </div>
        </div>
        
        <h1 className="text-2xl font-black text-slate-800 text-center mb-2">Hoàn thiện hồ sơ</h1>
        <p className="text-slate-500 text-center mb-8">Vui lòng cung cấp thông tin đơn vị để tham gia hệ thống</p>
        
        <form onSubmit={handleSubmit} className="space-y-5">
          <div>
            <label className="flex items-center gap-2 text-sm font-bold text-slate-700 mb-2">
              <Building className="w-4 h-4" /> Đơn vị công tác
            </label>
            <select
              required
              className="w-full px-4 py-3 border border-slate-200 rounded-xl focus:ring-2 focus:ring-blue-500 outline-none bg-white transition-all"
              value={formData.unitId}
              onChange={(e) => setFormData({ ...formData, unitId: e.target.value })}
            >
              <option value="">Chọn đơn vị</option>
              {units.map(u => <option key={u.id} value={u.id}>{u.name}</option>)}
            </select>
          </div>

          <div>
            <label className="flex items-center gap-2 text-sm font-bold text-slate-700 mb-2">
              <Briefcase className="w-4 h-4" /> Chức vụ
            </label>
            <input
              type="text"
              required
              className="w-full px-4 py-3 border border-slate-200 rounded-xl focus:ring-2 focus:ring-blue-500 outline-none transition-all"
              placeholder="Ví dụ: Chuyên viên, Phó phòng..."
              value={formData.position}
              onChange={(e) => setFormData({ ...formData, position: e.target.value })}
            />
          </div>

          <div>
            <label className="text-sm font-bold text-slate-700 mb-2 block">Vai trò đề xuất</label>
            <select
              className="w-full px-4 py-3 border border-slate-200 rounded-xl focus:ring-2 focus:ring-blue-500 outline-none bg-white transition-all"
              value={formData.proposedRole}
              onChange={(e) => setFormData({ ...formData, proposedRole: e.target.value })}
            >
              <option value="officer">Cán bộ</option>
              <option value="taskGiver">Người giao việc</option>
              <option value="reviewer">Người thẩm định</option>
              <option value="leader">Lãnh đạo</option>
            </select>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full bg-blue-600 text-white font-bold py-4 rounded-2xl hover:bg-blue-700 active:scale-95 transition-all shadow-lg shadow-blue-100 disabled:opacity-50"
          >
            {loading ? 'Đang lưu...' : 'Gửi yêu cầu tham gia'}
          </button>
        </form>
      </div>
    </div>
  );
}
