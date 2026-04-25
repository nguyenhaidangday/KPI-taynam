import { useState, useEffect } from 'react';
import { collection, query, where, getDocs } from 'firebase/firestore';
import { db } from '../../lib/firebase';
import { useAuth } from '../../context/AuthContext';
import { Task, Period } from '../../types';
import { 
  BarChart, 
  Bar, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  ResponsiveContainer, 
  PieChart, 
  Pie, 
  Cell,
  Legend 
} from 'recharts';
import { cn } from '../../lib/utils';
import { isAdmin, isLeader, isReviewer } from '../../lib/permissions';
import { CheckCircle2, Clock, AlertCircle, ListTodo } from 'lucide-react';

const COLORS = ['#3b82f6', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6'];

export default function TaskDashboard() {
  const { profile } = useAuth();
  const [tasks, setTasks] = useState<Task[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchData = async () => {
      if (!profile) return;
      setLoading(true);
      try {
        let tDocs: any[] = [];
        
        if (isAdmin(profile) || isLeader(profile)) {
          const tSnap = await getDocs(collection(db, 'tasks'));
          tDocs = tSnap.docs.map(d => ({ id: d.id, ...d.data() }));
        } else {
          // Restricted queries
          const queries = [
            getDocs(query(collection(db, 'tasks'), where('assigneeId', '==', profile.uid))),
            getDocs(query(collection(db, 'tasks'), where('creatorId', '==', profile.uid))),
            getDocs(query(collection(db, 'tasks'), where('reviewerId', '==', profile.uid))),
          ];

          if (profile.email) {
            queries.push(getDocs(query(collection(db, 'tasks'), where('assigneeEmail', '==', profile.email))));
          }

          if (isReviewer(profile) && profile.unitId) {
            queries.push(getDocs(query(collection(db, 'tasks'), where('unitId', '==', profile.unitId))));
          }
          
          const results = await Promise.all(queries);
          const map = new Map();
          results.forEach(snap => snap.docs.forEach(d => map.set(d.id, { id: d.id, ...d.data() })));
          tDocs = Array.from(map.values());
        }
        
        setTasks(tDocs as Task[]);
      } catch (err) {
        console.error("Error fetching task dashboard:", err);
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, [profile]);

  const stats = {
    total: tasks.length,
    completed: tasks.filter(t => ['completed', 'confirmed'].includes(t.status)).length,
    inProgress: tasks.filter(t => t.status === 'in_progress').length,
    overdue: tasks.filter(t => t.status === 'overdue').length,
    awaiting: tasks.filter(t => t.status === 'awaiting_confirmation').length,
  };

  const statusData = [
    { name: 'Đang thực hiện', value: stats.inProgress },
    { name: 'Hoàn thành', value: stats.completed },
    { name: 'Chờ xác nhận', value: stats.awaiting },
    { name: 'Quá hạn', value: stats.overdue },
  ].filter(d => d.value > 0);

  const completionRate = stats.total > 0 ? (stats.completed / stats.total) * 100 : 0;

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-2xl font-bold text-slate-800">Dashboard Nhiệm vụ</h1>
          <p className="text-slate-500">Phân tích kết quả thực hiện nhiệm vụ công tác</p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard title="Tổng nhiệm vụ" value={stats.total} icon={ListTodo} color="blue" />
        <StatCard title="Hoàn thành" value={stats.completed} icon={CheckCircle2} color="green" />
        <StatCard title="Đang thực hiện" value={stats.inProgress} icon={Clock} color="amber" />
        <StatCard title="Quá hạn" value={stats.overdue} icon={AlertCircle} color="red" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm">
          <h3 className="text-lg font-bold text-slate-800 mb-6">Trạng thái nhiệm vụ</h3>
          <div className="h-[300px]" style={{ minWidth: 0, minHeight: 0 }}>
            {statusData.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={statusData}
                    cx="50%"
                    cy="50%"
                    innerRadius={60}
                    outerRadius={100}
                    paddingAngle={5}
                    dataKey="value"
                  >
                    {statusData.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip />
                  <Legend verticalAlign="bottom" height={36}/>
                </PieChart>
              </ResponsiveContainer>
            ) : (
              <div className="flex items-center justify-center h-full text-slate-400">Không có dữ liệu</div>
            )}
          </div>
        </div>

        <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm flex flex-col justify-center items-center">
            <h3 className="text-lg font-bold text-slate-800 mb-2 w-full">Tỷ lệ hoàn thành</h3>
            <div className="relative w-48 h-48 mt-8">
              <svg className="w-full h-full" viewBox="0 0 100 100">
                <circle
                  className="text-slate-100 stroke-current"
                  strokeWidth="8"
                  fill="transparent"
                  r="42"
                  cx="50"
                  cy="50"
                />
                <circle
                  className="text-blue-600 stroke-current transition-all duration-1000 ease-out"
                  strokeWidth="8"
                  strokeDasharray={`${completionRate * 2.64}, 264`}
                  strokeLinecap="round"
                  fill="transparent"
                  r="42"
                  cx="50"
                  cy="50"
                  transform="rotate(-90 50 50)"
                />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <span className="text-4xl font-black text-slate-800">{completionRate.toFixed(0)}%</span>
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Hoàn thành</span>
              </div>
            </div>
            <p className="mt-8 text-center text-sm text-slate-500 max-w-[240px]">
              Đã hoàn thành {stats.completed} trên tổng số {stats.total} nhiệm vụ trong hệ thống
            </p>
        </div>
      </div>
    </div>
  );
}

function StatCard({ title, value, icon: Icon, color }: any) {
  const colors: any = {
    blue: 'bg-blue-50 text-blue-600',
    green: 'bg-green-50 text-green-600',
    amber: 'bg-amber-50 text-amber-600',
    red: 'bg-red-50 text-red-600'
  };
  return (
    <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm">
      <div className="flex items-center gap-4">
        <div className={cn("w-12 h-12 rounded-xl flex items-center justify-center", colors[color])}>
          <Icon className="w-6 h-6" />
        </div>
        <div>
          <p className="text-sm font-medium text-slate-500">{title}</p>
          <p className="text-2xl font-black text-slate-800">{value}</p>
        </div>
      </div>
    </div>
  );
}
