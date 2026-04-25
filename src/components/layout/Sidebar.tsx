import { NavLink } from 'react-router-dom';
import { 
  LayoutDashboard, 
  Target, 
  CheckSquare, 
  Users, 
  Settings, 
  LogOut,
  UserCheck,
  Building2,
  CalendarDays,
  FileText,
  User,
  Tags,
  Ruler,
  ShieldAlert
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { cn } from '../../lib/utils';
import { isAdmin, isManager, isReviewer, isTaskGiver } from '../../lib/permissions';

export default function Sidebar() {
  const { profile, logout } = useAuth();

  const menuItems = [
    { name: 'Tổng quan', href: '/', icon: LayoutDashboard },
    { 
      name: 'KPI Chỉ tiêu', 
      items: [
        { name: 'Danh sách chỉ tiêu', href: '/indicators', icon: Target },
        { name: 'Dashboard chỉ tiêu', href: '/indicators/dashboard', icon: FileText },
      ]
    },
    { 
      name: 'KPI Nhiệm vụ', 
      items: [
        { name: 'Danh sách nhiệm vụ', href: '/tasks', icon: CheckSquare },
        // Only show scoring to Managers, Reviewers, or Task Givers
        ...(isManager(profile) || isReviewer(profile) || isTaskGiver(profile) ? [
          { name: 'Chấm KPI nhiệm vụ', href: '/tasks/score', icon: CheckSquare }
        ] : []),
        { name: 'Dashboard nhiệm vụ', href: '/tasks/dashboard', icon: FileText },
      ]
    },
  ];

  const adminItems = [
    { name: 'Người dùng', href: '/admin/users', icon: Users },
    { name: 'Duyệt tài khoản', href: '/admin/approve', icon: UserCheck },
    { name: 'Đơn vị', href: '/admin/units', icon: Building2 },
    { name: 'Kỳ đánh giá', href: '/admin/periods', icon: CalendarDays },
    { name: 'Lĩnh vực', href: '/admin/domains', icon: Tags },
    { name: 'Đơn vị tính', href: '/admin/uom', icon: Ruler },
    { name: 'Nhật ký hệ thống', href: '/admin/logs', icon: FileText },
    { name: 'Bảo trì hệ thống', href: '/admin/maintenance', icon: ShieldAlert },
  ];

  return (
    <div className="w-64 bg-slate-900 text-white flex flex-col h-screen h-full sticky top-0">
      <div className="p-4 border-b border-slate-800">
        <h1 className="text-xl font-bold text-blue-400">KPI Management</h1>
        <p className="text-xs text-slate-400">Version 1.0.0</p>
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-6">
        {menuItems.map((group, idx) => (
          <div key={idx} className="space-y-1">
            {group.href ? (
               <NavLink
                to={group.href}
                className={({ isActive }) => 
                  cn("flex items-center gap-3 px-3 py-2 rounded-lg transition-colors", 
                  isActive ? "bg-blue-600 text-white" : "text-slate-400 hover:bg-slate-800 hover:text-white")
                }
              >
                {group.icon && <group.icon className="w-5 h-5" />}
                <span className="font-medium text-sm">{group.name}</span>
              </NavLink>
            ) : (
              <>
                <h2 className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-2 px-3">{group.name}</h2>
                {group.items?.map((item) => (
                  <NavLink
                    key={item.href}
                    to={item.href}
                    className={({ isActive }) => 
                      cn("flex items-center gap-3 px-3 py-2 rounded-lg transition-colors", 
                      isActive ? "bg-blue-600 text-white" : "text-slate-400 hover:bg-slate-800 hover:text-white")
                    }
                  >
                    <item.icon className="w-5 h-5" />
                    <span className="text-sm">{item.name}</span>
                  </NavLink>
                ))}
              </>
            )}
          </div>
        ))}

        {isAdmin(profile) && (
          <div className="space-y-1 pt-4 border-t border-slate-800">
            <h2 className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-2 px-3">Quản trị</h2>
            {adminItems.map((item) => (
              <NavLink
                key={item.href}
                to={item.href}
                className={({ isActive }) => 
                  cn("flex items-center gap-3 px-3 py-2 rounded-lg transition-colors", 
                  isActive ? "bg-orange-600 text-white" : "text-slate-400 hover:bg-slate-800 hover:text-white")
                }
              >
                <item.icon className="w-5 h-5" />
                <span className="text-sm">{item.name}</span>
              </NavLink>
            ))}
          </div>
        )}
      </div>

      <div className="p-4 border-t border-slate-800 space-y-2">
         <NavLink
            to="/profile"
            className="flex items-center gap-3 px-3 py-2 rounded-lg text-slate-400 hover:bg-slate-800 hover:text-white transition-colors"
          >
            <User className="w-5 h-5" />
            <span className="text-sm">Hồ sơ cá nhân</span>
          </NavLink>
        <button
          onClick={logout}
          className="flex items-center gap-3 px-3 py-2 rounded-lg text-slate-400 hover:bg-red-900/30 hover:text-red-400 transition-colors w-full text-left"
        >
          <LogOut className="w-5 h-5" />
          <span className="text-sm">Đăng xuất</span>
        </button>
      </div>
    </div>
  );
}
