import { useState, useEffect } from 'react';
import { collection, getDocs, query, where } from 'firebase/firestore';
import { db } from '../../lib/firebase';
import { useAuth } from '../../context/AuthContext';
import { Task, Indicator, Period } from '../../types';
import { isAdmin, isLeader, isReviewer, isManager } from '../../lib/permissions';
import { 
  Trophy, 
  Target, 
  CheckSquare, 
  TrendingUp, 
  Users, 
  ArrowUpRight,
  ShieldAlert
} from 'lucide-react';
import { cn } from '../../lib/utils';
import { Link } from 'react-router-dom';

export default function Dashboard() {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const { profile } = useAuth();
  const [stats, setStats] = useState({
    indicators: 0,
    tasks: 0,
    completedTasks: 0,
    pendingUsers: 0
  });

  useEffect(() => {
    const fetchStats = async () => {
      if (!profile) return;
      setLoading(true);
      setError(null);
      
      try {
        const privileged = isManager(profile);
        
        let taskDocs: any[] = [];
        let indDocs: any[] = [];

        // Fetch Data based on roles
        if (privileged) {
          const [indSnap, taskSnap] = await Promise.all([
            getDocs(collection(db, 'indicators')),
            getDocs(collection(db, 'tasks'))
          ]);
          taskDocs = taskSnap.docs;
          indDocs = indSnap.docs;
        } else {
          // For restricted roles (Reviewer, TaskGiver, Officer)
          const taskQueries = [
            getDocs(query(collection(db, 'tasks'), where('assigneeId', '==', profile.uid))),
            getDocs(query(collection(db, 'tasks'), where('creatorId', '==', profile.uid))),
            getDocs(query(collection(db, 'tasks'), where('reviewerId', '==', profile.uid))),
          ];

          if (profile.email) {
            taskQueries.push(getDocs(query(collection(db, 'tasks'), where('assigneeEmail', '==', profile.email))));
          }

          const indQueries = [
            getDocs(query(collection(db, 'indicators'), where('assigneeId', '==', profile.uid))),
            getDocs(query(collection(db, 'indicators'), where('createdBy', '==', profile.uid))),
          ];

          if (profile.email) {
            indQueries.push(getDocs(query(collection(db, 'indicators'), where('assigneeEmail', '==', profile.email))));
          }

          // Add unit-based queries for reviewers
          if (isReviewer(profile) && profile.unitId) {
            taskQueries.push(getDocs(query(collection(db, 'tasks'), where('unitId', '==', profile.unitId))));
            indQueries.push(getDocs(query(collection(db, 'indicators'), where('unitId', '==', profile.unitId))));
          }

          const [taskResults, indResults] = await Promise.all([
            Promise.all(taskQueries),
            Promise.all(indQueries)
          ]);

          const taskMap = new Map();
          taskResults.forEach(snap => snap.docs.forEach(d => taskMap.set(d.id, d.data())));
          taskDocs = Array.from(taskMap.values()).map(data => ({ data: () => data }));

          const indMap = new Map();
          indResults.forEach(snap => snap.docs.forEach(d => indMap.set(d.id, d.data())));
          indDocs = Array.from(indMap.values()).map(data => ({ data: () => data }));
        }

        const userSnap = isAdmin(profile) 
          ? await getDocs(query(collection(db, 'users'), where('status', '==', 'pending'))) 
          : { size: 0 };

        setStats({
          indicators: indDocs.length,
          tasks: taskDocs.length,
          completedTasks: taskDocs.filter(d => d.data().status === 'confirmed').length,
          pendingUsers: userSnap.size || 0
        });
      } catch (err) {
        console.error("Dashboard fetch error:", err);
        setError("Không thể tải thông tin tổng quan. Vui lòng kiểm tra quyền truy cập.");
      } finally {
        setLoading(false);
      }
    };
    fetchStats();
  }, [profile]);

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      {error && (
        <div className="p-4 bg-red-50 border border-red-100 rounded-2xl flex items-center gap-3 text-red-700 font-medium">
          <ShieldAlert className="w-5 h-5 flex-shrink-0" />
          <p>{error}</p>
        </div>
      )}
      <div>
        <h1 className="text-3xl font-black text-slate-800">Xin chào, {profile?.fullName}!</h1>
        <p className="text-slate-500">Hôm nay bạn có {stats.tasks - stats.completedTasks} nhiệm vụ cần xử lý.</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <SummaryCard 
          title="KPI Chỉ tiêu" 
          value={stats.indicators} 
          icon={Target} 
          color="blue" 
          link="/indicators"
        />
        <SummaryCard 
          title="KPI Nhiệm vụ" 
          value={stats.tasks} 
          icon={CheckSquare} 
          color="green" 
          link="/tasks"
        />
        <SummaryCard 
          title="Tỷ lệ hoàn thành" 
          value={stats.tasks > 0 ? ((stats.completedTasks/stats.tasks)*100).toFixed(0) + '%' : '0%'} 
          icon={TrendingUp} 
          color="amber" 
          link="/tasks/dashboard"
        />
        {isAdmin(profile) && (
          <SummaryCard 
            title="Chờ duyệt" 
            value={stats.pendingUsers} 
            icon={ShieldAlert} 
            color="red" 
            link="/admin/approve"
          />
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        <div className="lg:col-span-2 bg-white rounded-3xl p-8 border border-slate-200 shadow-sm relative overflow-hidden">
          <div className="relative z-10">
            <h2 className="text-xl font-bold text-slate-800 mb-6">Trạng thái công việc</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-8">
              <div className="space-y-4">
                <div className="p-4 bg-slate-50 rounded-2xl">
                  <p className="text-sm font-bold text-slate-400 uppercase tracking-tighter mb-1">Chỉ tiêu chiến lược</p>
                  <p className="text-2xl font-black text-slate-800">{stats.indicators}</p>
                  <div className="flex items-center gap-1 text-green-600 text-xs font-bold mt-2">
                    <ArrowUpRight className="w-3 h-3" />
                    <span>+2 mục tiêu mới tháng này</span>
                  </div>
                </div>
                <div className="p-4 bg-slate-50 rounded-2xl">
                  <p className="text-sm font-bold text-slate-400 uppercase tracking-tighter mb-1">Nhiệm vụ được giao</p>
                  <p className="text-2xl font-black text-slate-800">{stats.tasks}</p>
                  <div className="w-full bg-slate-200 h-1 rounded-full mt-4">
                    <div 
                      className="bg-blue-600 h-full rounded-full" 
                      style={{ width: stats.tasks > 0 ? `${(stats.completedTasks/stats.tasks)*100}%` : '0%' }}
                    ></div>
                  </div>
                </div>
              </div>

              <div className="flex flex-col items-center justify-center border-l border-slate-100 pl-8">
                  <div className="w-32 h-32 rounded-full bg-blue-600 flex flex-col items-center justify-center text-white shadow-xl shadow-blue-100">
                    <Trophy className="w-8 h-8 mb-1" />
                    <span className="text-xs font-bold uppercase tracking-tighter">Thành tích</span>
                  </div>
                  <p className="mt-4 text-center text-sm text-slate-500 italic">
                    "Kỷ luật là sức mạnh" - Hệ thống ghi nhận bạn đã hoàn thành xuất sắc các nhiệm vụ đúng hạn.
                  </p>
              </div>
            </div>
          </div>
          <div className="absolute top-0 right-0 p-8 opacity-5">
             <Trophy className="w-64 h-64" />
          </div>
        </div>

        <div className="bg-slate-900 rounded-3xl p-8 text-white shadow-2xl">
          <h2 className="text-xl font-bold mb-6 flex items-center gap-2">
            <Users className="w-5 h-5 text-blue-400" />
            Đơn vị trực thuộc
          </h2>
          <div className="space-y-6">
             <UnitItem name="Sở Kế hoạch & Đầu t" progress={85} />
             <UnitItem name="Sở Tài chính" progress={92} />
             <UnitItem name="Văn phòng UBND" progress={78} />
             <UnitItem name="Sở Tư pháp" progress={45} />
          </div>
          <Link to="/admin/units" className="mt-8 block text-center text-sm font-bold text-blue-400 hover:text-blue-300 transition-colors">
            Xem tất cả đơn vị
          </Link>
        </div>
      </div>
    </div>
  );
}

function SummaryCard({ title, value, icon: Icon, color, link }: any) {
  const colors: any = {
    blue: 'border-blue-100 bg-blue-50/50 text-blue-600',
    green: 'border-green-100 bg-green-50/50 text-green-600',
    amber: 'border-amber-100 bg-amber-50/50 text-amber-600',
    red: 'border-red-100 bg-red-50/50 text-red-600'
  };
  return (
    <Link to={link} className={cn("p-6 rounded-3xl border transition-all hover:bg-white hover:shadow-xl hover:scale-105", colors[color])}>
      <Icon className="w-8 h-8 mb-4" />
      <p className="text-sm font-bold opacity-70 uppercase tracking-tighter">{title}</p>
      <p className="text-3xl font-black text-slate-900">{value}</p>
    </Link>
  );
}

function UnitItem({ name, progress }: { name: string, progress: number }) {
  return (
    <div className="space-y-2">
      <div className="flex justify-between text-sm">
        <span className="font-medium text-slate-300">{name}</span>
        <span className="font-black text-blue-400">{progress}%</span>
      </div>
      <div className="w-full bg-slate-800 h-1 rounded-full">
        <div className="bg-blue-500 h-full rounded-full" style={{ width: `${progress}%` }}></div>
      </div>
    </div>
  );
}
