import { Outlet, Navigate } from 'react-router-dom';
import Sidebar from './Sidebar';
import { useAuth } from '../../context/AuthContext';

export default function Layout() {
  const { profile, loading } = useAuth();

  if (loading) {
    return (
      <div className="flex items-center justify-center h-screen bg-slate-50">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  if (!profile) {
    return <Navigate to="/login" replace />;
  }

  if (profile.status === 'pending' && (!profile.unitId || !profile.position)) {
    return <Navigate to="/complete-profile" replace />;
  }

  if (profile.status !== 'active') {
    return (
      <div className="flex flex-col items-center justify-center h-screen bg-slate-50 p-4 text-center">
        <div className="bg-white p-8 rounded-2xl shadow-xl max-w-md">
          <h2 className="text-2xl font-bold text-slate-800 mb-4">Tài khoản chưa sẵn sàng</h2>
          {profile.status === 'pending' ? (
            <p className="text-slate-600 mb-6">
              Tài khoản của bạn đang chờ được duyệt, hãy vào lại sau vài phút.
            </p>
          ) : (
            <p className="text-slate-600 mb-6">
              Tài khoản của bạn đang ở trạng thái: <span className="font-bold text-orange-600">{profile.status}</span>.
              Vui lòng liên hệ quản trị viên để được hỗ trợ.
            </p>
          )}
          <button
            onClick={() => window.location.reload()}
            className="w-full bg-blue-600 text-white py-2 px-4 rounded-lg hover:bg-blue-700 transition-colors"
          >
            Kiểm tra lại
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-screen bg-slate-50 overflow-hidden">
      <Sidebar />
      <main className="flex-1 overflow-y-auto p-8 relative">
        <Outlet />
      </main>
    </div>
  );
}
