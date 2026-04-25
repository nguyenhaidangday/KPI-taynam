import React, { useState } from 'react';
import { collection, getDocs, deleteDoc, doc, query, where } from 'firebase/firestore';
import { db } from '../../lib/firebase';
import { useAuth } from '../../context/AuthContext';
import { ShieldAlert, Trash2, Loader2, CheckCircle2 } from 'lucide-react';

export default function SystemMaintenance() {
  const { profile } = useAuth();
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<string[]>([]);
  const [showConfirm, setShowConfirm] = useState(false);

  const isAdmin = profile?.role === 'admin';

  const resetSystem = async () => {
    setShowConfirm(false);
    setLoading(true);
    const logs: string[] = [];
    
    try {
      // 1. Delete Tasks
      const tasksSnap = await getDocs(collection(db, 'tasks'));
      for (const d of tasksSnap.docs) {
        await deleteDoc(doc(db, 'tasks', d.id));
      }
      logs.push(`Đã xóa ${tasksSnap.size} nhiệm vụ.`);

      // 2. Delete Indicators
      const indicatorsSnap = await getDocs(collection(db, 'indicators'));
      for (const d of indicatorsSnap.docs) {
        await deleteDoc(doc(db, 'indicators', d.id));
      }
      logs.push(`Đã xóa ${indicatorsSnap.size} chỉ tiêu.`);

      // 3. Delete Users (Except current admin)
      const usersSnap = await getDocs(collection(db, 'users'));
      let deletedUsers = 0;
      for (const d of usersSnap.docs) {
        if (d.data().email !== profile?.email) {
          await deleteDoc(doc(db, 'users', d.id));
          deletedUsers++;
        }
      }
      logs.push(`Đã xóa ${deletedUsers} người dùng (Giữ lại ${profile?.email}).`);

      setResult(logs);
      alert('Hệ thống đã được làm sạch thành công!');
    } catch (err) {
      console.error(err);
      alert('Có lỗi xảy ra: ' + (err as Error).message);
    } finally {
      setLoading(false);
    }
  };

  if (!isAdmin) return <div className="p-20 text-center text-red-500 font-bold">Bạn không có quyền truy cập trang này.</div>;

  return (
    <div className="max-w-2xl mx-auto space-y-8">
      <div className="bg-red-50 border-2 border-red-200 rounded-3xl p-8">
        <div className="flex items-center gap-4 mb-6">
          <div className="w-12 h-12 rounded-2xl bg-red-100 flex items-center justify-center text-red-600">
            <ShieldAlert className="w-8 h-8" />
          </div>
          <div>
            <h1 className="text-2xl font-black text-red-900">Bảo trì hệ thống</h1>
            <p className="text-red-700/70 text-sm">Công cụ dọn dẹp dữ liệu hàng loạt</p>
          </div>
        </div>

        <div className="bg-white rounded-2xl p-6 border border-red-100 mb-8">
          <h3 className="font-black text-slate-800 mb-2">Xóa dữ liệu toàn hệ thống</h3>
          <p className="text-sm text-slate-500 mb-6 font-medium leading-relaxed">
            Thao tác này sẽ xóa mọi hồ sơ người dùng (ngoại trừ tài khoản của bạn), toàn bộ nhiệm vụ công việc và các chỉ tiêu KPI đã thiết lập.
          </p>
          
          <button
            onClick={() => setShowConfirm(true)}
            disabled={loading}
            className="w-full flex items-center justify-center gap-2 py-4 bg-red-600 hover:bg-red-700 disabled:opacity-50 text-white rounded-xl font-black transition-all shadow-xl shadow-red-200"
          >
            {loading ? (
              <Loader2 className="w-5 h-5 animate-spin" />
            ) : (
              <Trash2 className="w-5 h-5" />
            )}
            XÓA TOÀN BỘ DỮ LIỆU
          </button>
        </div>

        {showConfirm && (
          <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4 z-50">
            <div className="bg-white rounded-3xl w-full max-w-sm shadow-2xl p-6 text-center">
              <ShieldAlert className="w-12 h-12 text-rose-500 mx-auto mb-4" />
              <h3 className="text-lg font-black text-slate-800 mb-2">Nguy hiểm!</h3>
              <p className="text-slate-500 text-sm mb-6">Bạn đang thực hiện xóa TOÀN BỘ dữ liệu người dùng (ngoại trừ bạn), nhiệm vụ và chỉ tiêu. Hành động này không thể hoàn tác.</p>
              <div className="flex gap-3">
                <button 
                  onClick={() => setShowConfirm(false)}
                  className="flex-1 px-4 py-3 bg-slate-100 text-slate-700 font-bold rounded-xl hover:bg-slate-200 transition-colors"
                >
                  Hủy bỏ
                </button>
                <button 
                  onClick={resetSystem}
                  className="flex-1 px-4 py-3 bg-rose-600 text-white font-bold rounded-xl hover:bg-rose-700 transition-colors"
                >
                  Đồng ý xóa
                </button>
              </div>
            </div>
          </div>
        )}

        {result.length > 0 && (
          <div className="bg-white rounded-2xl p-6 border border-green-100 animate-in fade-in slide-in-from-bottom-4">
            <h3 className="font-black text-green-800 mb-4 flex items-center gap-2">
              <CheckCircle2 className="w-5 h-5" /> Kết quả xử lý
            </h3>
            <ul className="space-y-2">
              {result.map((log, i) => (
                <li key={i} className="text-sm text-green-700 bg-green-50 px-4 py-2 rounded-lg font-bold">
                  {log}
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>

      <div className="bg-blue-50 border border-blue-100 rounded-2xl p-6 flex gap-4">
         <div className="w-10 h-10 rounded-full bg-blue-100 flex items-center justify-center text-blue-600 shrink-0">
            <ShieldAlert className="w-5 h-5" />
         </div>
         <p className="text-xs text-blue-700 leading-relaxed font-medium">
            Tài khoản quản trị của bạn (<b>{profile?.email}</b>) sẽ luôn được bảo vệ. 
            Mọi cấu hình hệ thống (Đơn vị, Nhóm danh mục) cũng sẽ được giữ lại để bạn không phải thiết lập lại từ đầu.
         </p>
      </div>
    </div>
  );
}
