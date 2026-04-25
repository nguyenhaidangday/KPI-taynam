import React from 'react';
import { useAuth } from '../../context/AuthContext';
import { User, Mail, Shield, Building2, Fingerprint, Calendar } from 'lucide-react';
import { format } from 'date-fns';
import { cn } from '../../lib/utils';

export default function Profile() {
  const { profile, user } = useAuth();

  if (!profile) return <div className="p-20 text-center text-slate-500">Đang tải hồ sơ...</div>;

  return (
    <div className="max-w-4xl mx-auto space-y-8">
      <div>
        <h1 className="text-3xl font-black text-slate-800">Hồ sơ cá nhân</h1>
        <p className="text-slate-500">Thông tin tài khoản và phân quyền của bạn trong hệ thống</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
        <div className="md:col-span-1 space-y-6">
          <div className="bg-white p-8 rounded-3xl border border-slate-200 shadow-xl shadow-slate-100 text-center">
            <div className="w-24 h-24 rounded-full bg-blue-600 mx-auto flex items-center justify-center text-white text-3xl font-black mb-4 shadow-xl shadow-blue-200">
              {profile.fullName?.charAt(0) || '?'}
            </div>
            <h2 className="text-xl font-black text-slate-800">{profile.fullName}</h2>
            <p className="text-slate-500 text-sm">{profile.position || 'Cán bộ công tác'}</p>
            
            <div className="mt-6 pt-6 border-t border-slate-100">
              <span className={cn(
                "inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-widest",
                profile.status === 'active' ? "bg-green-100 text-green-700" : "bg-amber-100 text-amber-700"
              )}>
                Trạng thái: {profile.status === 'active' ? 'Hoạt động' : 'Chờ duyệt'}
              </span>
            </div>
          </div>

          {profile.status === 'pending' && (
            <div className="bg-amber-50 p-6 rounded-3xl border border-amber-200">
              <h4 className="font-black text-amber-800 text-sm flex items-center gap-2">
                <Shield className="w-4 h-4" /> Tài khoản chờ duyệt
              </h4>
              <p className="text-xs text-amber-700/80 mt-2 leading-relaxed">
                Tài khoản của bạn đang chờ được duyệt, hãy vào lại sau vài phút.
              </p>
            </div>
          )}
        </div>

        <div className="md:col-span-2 space-y-6">
          <div className="bg-white rounded-3xl border border-slate-200 shadow-sm overflow-hidden">
            <div className="px-8 py-6 border-b border-slate-100 bg-slate-50/50">
              <h3 className="font-black text-slate-800 flex items-center gap-2">
                <User className="w-5 h-5 text-blue-600" /> Thông tin cơ bản
              </h3>
            </div>
            <div className="p-8 grid grid-cols-1 sm:grid-cols-2 gap-8">
              <div className="space-y-1">
                <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Email đăng nhập</p>
                <p className="font-bold text-slate-700 flex items-center gap-2">
                  <Mail className="w-4 h-4 text-slate-400" /> {profile.email}
                </p>
              </div>
              <div className="space-y-1">
                <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Đơn vị công tác</p>
                <p className="font-bold text-slate-700 flex items-center gap-2">
                  <Building2 className="w-4 h-4 text-slate-400" /> {profile.unitId || 'Chưa cập nhật'}
                </p>
              </div>
              <div className="space-y-1">
                <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Quyền hạn</p>
                <p className="font-bold text-slate-700 flex items-center gap-2">
                  <Shield className="w-4 h-4 text-amber-500" /> {profile.role}
                </p>
              </div>
              <div className="space-y-1">
                <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Ngày tham gia</p>
                <p className="font-bold text-slate-700 flex items-center gap-2">
                  <Calendar className="w-4 h-4 text-slate-400" /> 
                  {profile.createdAt?.toDate ? format(profile.createdAt.toDate(), 'dd/MM/yyyy') : 'N/A'}
                </p>
              </div>
            </div>
          </div>

          <div className="bg-slate-900 rounded-3xl p-8 text-white relative overflow-hidden">
             <div className="relative z-10 space-y-4">
                <div className="flex items-center gap-2 opacity-60">
                   <Fingerprint className="w-5 h-5" />
                   <h3 className="text-xs font-black uppercase tracking-widest">System Identifier (UID)</h3>
                </div>
                <p className="font-mono text-lg break-all text-blue-400 tracking-tighter">{profile.uid}</p>
                <div className="pt-4 flex gap-4">
                   <div className="px-4 py-2 bg-white/10 rounded-xl border border-white/10">
                      <p className="text-[8px] font-black uppercase tracking-widest text-slate-400">Auth Method</p>
                      <p className="text-xs font-bold">{user?.providerData[0]?.providerId === 'google.com' ? 'Google Account' : 'Email/Password'}</p>
                   </div>
                </div>
             </div>
             <Shield className="absolute -right-8 -bottom-8 w-48 h-48 opacity-10 text-white rotate-12" />
          </div>
          
          <div className="p-6 bg-blue-50 rounded-2xl border border-blue-100 flex items-start gap-4">
             <div className="w-10 h-10 rounded-full bg-blue-100 flex items-center justify-center text-blue-600 shrink-0">
                <Shield className="w-5 h-5" />
             </div>
             <div>
                <h4 className="font-black text-blue-800 text-sm">Hướng dẫn bảo mật</h4>
                <p className="text-xs text-blue-600/80 mt-1 leading-relaxed">
                   Tài khoản của bạn được định danh duy nhất qua UID phía trên. Nếu bạn không thấy nhiệm vụ được giao, hãy cung cấp UID này cho Quản trị viên để kiểm tra tính chính xác của dữ liệu.
                </p>
             </div>
          </div>
        </div>
      </div>
    </div>
  );
}
