import React, { useState, useEffect } from 'react';
import { collection, getDocs, updateDoc, deleteDoc, doc, query, orderBy } from 'firebase/firestore';
import { db } from '../../lib/firebase';
import { UserProfile, Unit, UserRole } from '../../types';
import { 
  Users, 
  Search, 
  Filter, 
  Shield, 
  Building2, 
  Mail, 
  CheckCircle2, 
  XCircle,
  MoreVertical,
  Edit2,
  Trash2,
  Save
} from 'lucide-react';
import { cn } from '../../lib/utils';

import { 
  isAdmin, 
  canManageUsers,
  ROLES
} from '../../lib/permissions';
import { useAuth } from '../../context/AuthContext';

export default function UserManager() {
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [units, setUnits] = useState<Unit[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [filterUnit, setFilterUnit] = useState('');
  const [editingUser, setEditingUser] = useState<UserProfile | null>(null);
  const { profile } = useAuth();

  const [userToDelete, setUserToDelete] = useState<string | null>(null);

  useEffect(() => {
    if (!profile || !canManageUsers(profile)) return;
    fetchData();
  }, [profile]);

  const fetchData = async () => {
    setLoading(true);
    setError(null);
    try {
      const [userSnap, unitSnap] = await Promise.all([
        getDocs(query(collection(db, 'users'), orderBy('createdAt', 'desc'))),
        getDocs(collection(db, 'units'))
      ]);
      setUsers(userSnap.docs.map(d => ({ uid: d.id, ...d.data() } as UserProfile)));
      setUnits(unitSnap.docs.map(d => ({ id: d.id, ...d.data() } as Unit)));
    } catch (err) {
      console.error(err);
      setError("Bạn không có quyền truy cập chức năng này.");
    } finally {
      setLoading(false);
    }
  };

  const handleUpdateUser = async (userId: string, data: Partial<UserProfile>) => {
    try {
      await updateDoc(doc(db, 'users', userId), data);
      setUsers(users.map(u => u.uid === userId ? { ...u, ...data } : u));
      setEditingUser(null);
    } catch (err) {
      console.error(err);
      alert('Lỗi khi cập nhật. Có thể bạn không có quyền.');
    }
  };

  const confirmDeleteUser = async () => {
    if (!userToDelete) return;
    try {
      await deleteDoc(doc(db, 'users', userToDelete));
      setUsers(users.filter(u => u.uid !== userToDelete));
      setUserToDelete(null);
    } catch (err: any) {
      console.error(err);
      alert('Lỗi xóa người dùng. Chi tiết: ' + err?.message);
    }
  };

  if (!profile || !canManageUsers(profile)) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[400px] gap-4">
        <Shield className="w-16 h-16 text-red-100" />
        <h2 className="text-xl font-bold text-slate-800">Quyền truy cập bị từ chối</h2>
        <p className="text-slate-500">Bạn không có quyền quản lý người dùng.</p>
      </div>
    );
  }

  const filteredUsers = users.filter(u => {
    const nameMatch = (u.fullName || '').toLowerCase().includes(searchTerm.toLowerCase());
    const emailMatch = (u.email || '').toLowerCase().includes(searchTerm.toLowerCase());
    const matchesUnit = !filterUnit || u.unitId === filterUnit;
    return (nameMatch || emailMatch) && matchesUnit;
  });

  const getRoleLabel = (role: UserRole) => {
    return ROLES[role] || role;
  };

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-2xl font-black text-slate-800">Quản lý Người dùng</h1>
          <p className="text-slate-500">Phân quyền và quản lý nhân sự trong hệ thống</p>
        </div>
      </div>

      <div className="flex flex-col md:flex-row gap-4 bg-white p-4 rounded-2xl border border-slate-200 shadow-sm">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
          <input 
            type="text"
            placeholder="Tìm theo tên hoặc email..."
            className="w-full pl-10 pr-4 py-2 border border-slate-200 rounded-xl outline-none focus:ring-2 focus:ring-blue-500 transition-all"
            value={searchTerm}
            onChange={e => setSearchTerm(e.target.value)}
          />
        </div>
        <div className="flex gap-2">
          <select 
            className="px-4 py-2 border border-slate-200 rounded-xl outline-none bg-white focus:ring-2 focus:ring-blue-500"
            value={filterUnit}
            onChange={e => setFilterUnit(e.target.value)}
          >
            <option value="">Tất cả đơn vị</option>
            {units.map(u => <option key={u.id} value={u.id}>{u.name}</option>)}
          </select>
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200">
                <th className="px-6 py-4 text-xs font-black text-slate-400 uppercase tracking-wider">Họ tên & Chức vụ</th>
                <th className="px-6 py-4 text-xs font-black text-slate-400 uppercase tracking-wider">Đơn vị</th>
                <th className="px-6 py-4 text-xs font-black text-slate-400 uppercase tracking-wider">Quyền hạn</th>
                <th className="px-6 py-4 text-xs font-black text-slate-400 uppercase tracking-wider">Trạng thái</th>
                <th className="px-6 py-4 text-xs font-black text-slate-400 uppercase tracking-wider text-right">Thao tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr><td colSpan={5} className="py-20 text-center"><div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto"></div></td></tr>
              ) : filteredUsers.map(user => (
                <tr key={user.uid} className="hover:bg-slate-50 transition-colors">
                  <td className="px-6 py-4">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-full bg-blue-100 flex items-center justify-center text-blue-600 font-bold">
                        {user.fullName ? user.fullName.charAt(0) : '?'}
                      </div>
                      <div>
                        <p className="font-bold text-slate-800">{user.fullName || 'Chưa đặt tên'}</p>
                        <p className="text-xs text-slate-500 flex items-center gap-1">
                          <Mail className="w-3 h-3" /> {user.email || 'N/A'}
                        </p>
                      </div>
                    </div>
                  </td>
                  <td className="px-6 py-4">
                    <div className="flex items-center gap-2 text-slate-600 text-sm font-medium">
                      <Building2 className="w-4 h-4 text-slate-400" />
                      {units.find(u => u.id === user.unitId)?.name || 'Chưa xếp'}
                    </div>
                  </td>
                  <td className="px-6 py-4">
                    <span className="flex items-center gap-1.5 text-xs font-bold text-slate-600">
                      <Shield className="w-4 h-4 text-amber-500" />
                      {getRoleLabel(user.role)}
                    </span>
                  </td>
                  <td className="px-6 py-4">
                    <span className={cn(
                      "inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-black uppercase tracking-wider",
                      user.status === 'active' ? "bg-green-100 text-green-700" : 
                      user.status === 'pending' ? "bg-amber-100 text-amber-700" : "bg-red-100 text-red-700"
                    )}>
                      {user.status === 'active' ? <CheckCircle2 className="w-3 h-3" /> : <XCircle className="w-3 h-3" />}
                      {user.status === 'active' ? 'Hoạt động' : user.status === 'pending' ? 'Chờ duyệt' : 'Đã khóa'}
                    </span>
                  </td>
                  <td className="px-6 py-4 text-right">
                    <div className="flex justify-end gap-2">
                      {user.status === 'pending' && (
                        <button 
                          onClick={() => handleUpdateUser(user.uid, { status: 'active' })}
                          className="p-2 text-green-500 hover:bg-green-50 rounded-lg transition-all"
                          title="Duyệt nhanh"
                        >
                          <CheckCircle2 className="w-4 h-4" />
                        </button>
                      )}
                      <button 
                        onClick={() => setEditingUser(user)}
                        className="p-2 text-slate-400 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-all"
                        title="Chỉnh sửa chi tiết"
                      >
                        <Edit2 className="w-4 h-4" />
                      </button>
                      <button 
                        onClick={() => setUserToDelete(user.uid)}
                        className="p-2 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-all"
                        title="Xóa tài khoản"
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
      </div>

      {userToDelete && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-3xl w-full max-w-sm shadow-2xl p-6 text-center">
            <Trash2 className="w-12 h-12 text-rose-500 mx-auto mb-4" />
            <h3 className="text-lg font-black text-slate-800 mb-2">Xác nhận xóa tài khoản</h3>
            <p className="text-slate-500 text-sm mb-6">Bạn có chắc chắn muốn xóa tài khoản này? Hành động này không thể hoàn tác.</p>
            <div className="flex gap-3">
              <button 
                onClick={() => setUserToDelete(null)}
                className="flex-1 px-4 py-3 bg-slate-100 text-slate-700 font-bold rounded-xl hover:bg-slate-200 transition-colors"
              >
                Hủy bỏ
              </button>
              <button 
                onClick={confirmDeleteUser}
                className="flex-1 px-4 py-3 bg-rose-500 text-white font-bold rounded-xl hover:bg-rose-600 transition-colors"
              >
                Xóa ngay
              </button>
            </div>
          </div>
        </div>
      )}

      {editingUser && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-3xl w-full max-w-lg shadow-2xl overflow-hidden border border-slate-200">
            <div className="px-8 py-6 border-b border-slate-100 flex justify-between items-center bg-slate-50/50">
              <div>
                <h3 className="font-black text-slate-800 text-xl">Chỉnh sửa nhân sự</h3>
                <p className="text-slate-500 text-sm">{editingUser.fullName}</p>
              </div>
              <button onClick={() => setEditingUser(null)} className="text-slate-400 hover:text-slate-900 text-2xl font-black">×</button>
            </div>
            <div className="p-8 space-y-6">
              <div className="grid grid-cols-2 gap-6">
                <div className="col-span-2">
                  <label className="block text-xs font-black text-slate-400 uppercase tracking-widest mb-2">Họ và tên</label>
                  <input 
                    type="text"
                    className="w-full px-4 py-3 border border-slate-200 rounded-xl outline-none focus:ring-2 focus:ring-blue-500"
                    value={editingUser.fullName}
                    onChange={e => setEditingUser({ ...editingUser, fullName: e.target.value })}
                  />
                </div>
                <div className="col-span-2">
                  <label className="block text-xs font-black text-slate-400 uppercase tracking-widest mb-2">Đơn vị công tác</label>
                  <select 
                    className="w-full px-4 py-3 border border-slate-200 rounded-xl outline-none focus:ring-2 focus:ring-blue-500 bg-white"
                    value={editingUser.unitId}
                    onChange={e => setEditingUser({ ...editingUser, unitId: e.target.value })}
                  >
                    {units.map(u => <option key={u.id} value={u.id}>{u.name}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-black text-slate-400 uppercase tracking-widest mb-2">Vai trò hệ thống</label>
                  <select 
                    className="w-full px-4 py-3 border border-slate-200 rounded-xl outline-none focus:ring-2 focus:ring-blue-500 bg-white"
                    value={editingUser.role}
                    onChange={e => setEditingUser({ ...editingUser, role: e.target.value as UserRole })}
                  >
                    <option value="officer">Cán bộ</option>
                    <option value="taskGiver">Người giao việc</option>
                    <option value="reviewer">Người thẩm định</option>
                    <option value="leader">Lãnh đạo</option>
                    <option value="admin">Quản trị viên</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-black text-slate-400 uppercase tracking-widest mb-2">Trạng thái tài khoản</label>
                  <select 
                    className="w-full px-4 py-3 border border-slate-200 rounded-xl outline-none focus:ring-2 focus:ring-blue-500 bg-white"
                    value={editingUser.status}
                    onChange={e => setEditingUser({ ...editingUser, status: e.target.value as any })}
                  >
                    <option value="active">Hoạt động</option>
                    <option value="pending">Chờ duyệt</option>
                    <option value="inactive">Đã khóa</option>
                  </select>
                </div>
                <div className="col-span-2">
                  <label className="block text-xs font-black text-slate-400 uppercase tracking-widest mb-2">Chức vụ</label>
                  <input 
                    type="text"
                    className="w-full px-4 py-3 border border-slate-200 rounded-xl outline-none focus:ring-2 focus:ring-blue-500"
                    value={editingUser.position}
                    onChange={e => setEditingUser({ ...editingUser, position: e.target.value })}
                  />
                </div>
              </div>
              <div className="pt-4">
                <button 
                  onClick={() => handleUpdateUser(editingUser.uid, { 
                    fullName: editingUser.fullName,
                    unitId: editingUser.unitId,
                    role: editingUser.role,
                    status: editingUser.status,
                    position: editingUser.position
                  })}
                  className="w-full bg-slate-800 text-white font-black py-4 rounded-2xl hover:bg-slate-900 active:scale-95 transition-all shadow-xl shadow-slate-200 flex items-center justify-center gap-2"
                >
                  <Save className="w-5 h-5" />
                  XÁC NHẬN THAY ĐỔI
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
