import React, { useState, useEffect } from 'react';
import { collection, query, where, getDocs, updateDoc, doc } from 'firebase/firestore';
import { db } from '../../lib/firebase';
import { useAuth } from '../../context/AuthContext';
import { UserProfile, Unit, UserRole } from '../../types';
import { Check, X, UserCheck, Shield, Building } from 'lucide-react';
import { cn } from '../../lib/utils';

export default function ApproveUsers() {
  const [pendingUsers, setPendingUsers] = useState<UserProfile[]>([]);
  const [units, setUnits] = useState<Unit[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const { profile } = useAuth();

  useEffect(() => {
    const fetchData = async () => {
      setLoading(true);
      setError(null);
      try {
        const [userSnap, unitSnap] = await Promise.allSettled([
          getDocs(query(collection(db, 'users'), where('status', '==', 'pending'))),
          getDocs(collection(db, 'units'))
        ]);

        if (userSnap.status === 'fulfilled') {
          setPendingUsers(userSnap.value.docs.map(d => ({ uid: d.id, ...d.data() } as UserProfile)));
        } else {
          console.error(userSnap.reason);
          setError("Không thể tải danh sách người dùng chờ duyệt. Quyền truy cập bị từ chối.");
        }

        if (unitSnap.status === 'fulfilled') {
          setUnits(unitSnap.value.docs.map(d => ({ id: d.id, ...d.data() } as Unit)));
        }
      } catch (err) {
        console.error(err);
        setError("Lỗi hệ thống khi tải dữ liệu.");
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, []);

  const handleApprove = async (userId: string, data: Partial<UserProfile>) => {
    try {
      await updateDoc(doc(db, 'users', userId), {
        status: 'active',
        role: data.role || 'officer',
        unitId: data.unitId
      });
      setPendingUsers(prev => prev.filter(u => u.uid !== userId));
    } catch (err) {
      console.error(err);
    }
  };

  const handleReject = async (userId: string) => {
    try {
      await updateDoc(doc(db, 'users', userId), { status: 'rejected' });
      setPendingUsers(prev => prev.filter(u => u.uid !== userId));
    } catch (err) {
      console.error(err);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-800">Duyệt tài khoản</h1>
        <p className="text-slate-500">Phê duyệt người dùng mới đăng ký tham gia hệ thống</p>
      </div>

      {error && (
        <div className="p-4 bg-red-50 border border-red-100 rounded-2xl flex items-center gap-3 text-red-700 font-medium">
          <Shield className="w-5 h-5 flex-shrink-0" />
          <p>{error}</p>
        </div>
      )}

      <div className="grid grid-cols-1 gap-4">
        {loading ? (
          <div className="flex justify-center py-12">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
          </div>
        ) : pendingUsers.length > 0 ? (
          pendingUsers.map(user => (
            <UserCard 
              key={user.uid} 
              user={user} 
              units={units} 
              onApprove={handleApprove} 
              onReject={handleReject} 
            />
          ))
        ) : (
          <div className="text-center py-20 bg-white rounded-2xl border-2 border-dashed border-slate-200">
             <UserCheck className="w-12 h-12 text-slate-200 mx-auto mb-4" />
             <p className="text-slate-500">Hiện không có yêu cầu nào chờ duyệt</p>
          </div>
        )}
      </div>
    </div>
  );
}

interface UserCardProps {
  user: UserProfile;
  units: Unit[];
  onApprove: (userId: string, data: Partial<UserProfile>) => Promise<void>;
  onReject: (userId: string) => Promise<void>;
}

const UserCard: React.FC<UserCardProps> = ({ user, units, onApprove, onReject }) => {
  const [selectedUnit, setSelectedUnit] = useState(user.unitId || '');
  const [selectedRole, setSelectedRole] = useState<UserRole>(user.proposedRole || 'officer');

  return (
    <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-200 flex flex-col md:flex-row gap-6 items-start md:items-center">
      <div className="flex-1 space-y-2">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 rounded-full bg-slate-100 flex items-center justify-center text-slate-400">
            <UserCheck className="w-6 h-6" />
          </div>
          <div>
            <h3 className="text-lg font-bold text-slate-800">{user.fullName}</h3>
            <p className="text-sm text-slate-500">{user.email}</p>
          </div>
        </div>
        <div className="flex flex-wrap gap-4 pt-2">
          <div className="flex items-center gap-1.5 text-xs font-medium text-slate-500 bg-slate-50 px-2 py-1 rounded">
             <Building className="w-3.5 h-3.5" />
             Đơn vị đề xuất: {units.find(u => u.id === user.unitId)?.name || 'Chưa rõ'}
          </div>
          <div className="flex items-center gap-1.5 text-xs font-medium text-slate-500 bg-slate-50 px-2 py-1 rounded">
             <Shield className="w-3.5 h-3.5" />
             Vai trò đề xuất: {user.proposedRole}
          </div>
        </div>
      </div>

      <div className="flex flex-col sm:flex-row gap-4 w-full md:w-auto">
        <div className="flex-1 min-w-[160px]">
          <label className="block text-[10px] font-bold text-slate-400 uppercase mb-1">Gán đơn vị</label>
          <select 
            className="w-full text-sm border border-slate-200 rounded-lg px-3 py-2 outline-none focus:ring-2 focus:ring-blue-500"
            value={selectedUnit}
            onChange={(e) => setSelectedUnit(e.target.value)}
          >
            <option value="">Chọn đơn vị chính thức</option>
            {units.map(u => <option key={u.id} value={u.id}>{u.name}</option>)}
          </select>
        </div>
        <div className="flex-1 min-w-[160px]">
          <label className="block text-[10px] font-bold text-slate-400 uppercase mb-1">Gán vai trò</label>
          <select 
            className="w-full text-sm border border-slate-200 rounded-lg px-3 py-2 outline-none focus:ring-2 focus:ring-blue-500"
            value={selectedRole}
            onChange={(e) => setSelectedRole(e.target.value as UserRole)}
          >
            <option value="officer">Cán bộ thực hiện</option>
            <option value="taskGiver">Người giao nhiệm vụ</option>
            <option value="reviewer">Người thẩm định</option>
            <option value="leader">Lãnh đạo</option>
            <option value="admin">Quản trị viên</option>
          </select>
        </div>
      </div>

      <div className="flex gap-2 w-full md:w-auto">
        <button 
          onClick={() => onReject(user.uid)}
          className="flex-1 md:flex-none p-2.5 text-red-500 hover:bg-red-50 rounded-xl transition-colors border border-transparent hover:border-red-100"
        >
          <X className="w-6 h-6 mx-auto" />
        </button>
        <button 
          disabled={!selectedUnit}
          onClick={() => onApprove(user.uid, { role: selectedRole, unitId: selectedUnit })}
          className="flex-1 md:flex-none bg-blue-600 text-white p-2.5 rounded-xl hover:bg-blue-700 transition-all shadow-lg shadow-blue-100 disabled:opacity-50 disabled:shadow-none"
        >
          <Check className="w-6 h-6 mx-auto" />
        </button>
      </div>
    </div>
  );
}
