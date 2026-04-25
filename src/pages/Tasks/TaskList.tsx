import { useState, useEffect, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { 
  collection, 
  query, 
  where,
  getDocs, 
  deleteDoc,
  doc
} from 'firebase/firestore';
import { db } from '../../lib/firebase';
import { useAuth } from '../../context/AuthContext';
import { Task, Unit, UserProfile } from '../../types';
import { 
  Plus, 
  Search, 
  CheckCircle2, 
  Clock, 
  AlertCircle, 
  Calendar,
  ArrowRight,
  Trash2
} from 'lucide-react';
import { cn } from '../../lib/utils';
import { format } from 'date-fns';
import { vi } from 'date-fns/locale';
import { 
  isAdmin, 
  isLeader, 
  isTaskGiver, 
  isReviewer, 
  canViewAllTasks,
  canCreateTask
} from '../../lib/permissions';

export default function TaskList() {
  const [tasks, setTasks] = useState<Task[]>([]);
  const [units, setUnits] = useState<Unit[]>([]);
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const { profile } = useAuth();
  const [activeTab, setActiveTab] = useState<'all' | 'assigned' | 'created'>('all');

  // Filters
  const [filterStatus, setFilterStatus] = useState('');
  const [searchTerm, setSearchTerm] = useState('');

  useEffect(() => {
    const fetchData = async () => {
      if (!profile) return;
      
      setLoading(true);
      setError(null);
      
      try {
        let taskSnapPromise;

        if (canViewAllTasks(profile)) {
          // Admin and Leaders see everything
          taskSnapPromise = getDocs(query(collection(db, 'tasks')));
        } else {
          // Individual queries based on role requirements
          const queries = [];
          
          // Role: Cán bộ (Officer) - sees tasks assigned to them
          queries.push(getDocs(query(collection(db, 'tasks'), where('assigneeId', '==', profile.uid))));
          if (profile.email) {
            queries.push(getDocs(query(collection(db, 'tasks'), where('assigneeEmail', '==', profile.email))));
          }

          // Case: Person created the task (TaskGiver or anyone who created it)
          queries.push(getDocs(query(collection(db, 'tasks'), where('creatorId', '==', profile.uid))));

          // Case: Reviewer sees tasks in their unit or assigned specifically to them
          if (isReviewer(profile)) {
            if (profile.unitId) {
              queries.push(getDocs(query(collection(db, 'tasks'), where('unitId', '==', profile.unitId))));
            }
            queries.push(getDocs(query(collection(db, 'tasks'), where('reviewerId', '==', profile.uid))));
          }
          
          taskSnapPromise = Promise.all(queries).then(results => {
            const map = new Map();
            results.forEach(snap => {
              snap.docs.forEach((d: any) => map.set(d.id, d));
            });
            return { docs: Array.from(map.values()) };
          });
        }
        
        // Fetch everything in parallel
        const [taskSnap, unitSnap, userSnap] = await Promise.allSettled([
          taskSnapPromise,
          getDocs(collection(db, 'units')),
          getDocs(collection(db, 'users'))
        ]);

        if (taskSnap.status === 'fulfilled') {
          const allDocs = taskSnap.value.docs;
          const allTasks = (allDocs as any[]).map(d => ({ id: d.id, ...(d.data() as any) } as Task));
          
          allTasks.sort((a,b) => {
            const getTime = (val: any) => {
              if (!val) return 0;
              if (val.toDate) return val.toDate().getTime();
              if (val.seconds) return val.seconds * 1000;
              if (typeof val === 'number') return val;
              if (typeof val === 'string') return new Date(val).getTime();
              return 0;
            };
            const dateA = getTime(a.updatedAt) || getTime(a.createdAt);
            const dateB = getTime(b.updatedAt) || getTime(b.createdAt);
            return dateB - dateA;
          });
          setTasks(allTasks);
        } else {
          console.error("Task fetch failed:", taskSnap.reason);
          setError("Không thể tải danh sách nhiệm vụ. Quyền truy cập bị từ chối hoặc lỗi mạng.");
        }

        if (unitSnap.status === 'fulfilled') {
          setUnits(unitSnap.value.docs.map(d => ({ id: d.id, ...d.data() } as Unit)));
        }

        if (userSnap.status === 'fulfilled') {
          setUsers(userSnap.value.docs.map(d => ({ uid: d.id, ...d.data() } as UserProfile)));
        }

      } catch (err) {
        console.error("Global fetch error in TaskList:", err);
        setError("Lỗi hệ thống: " + (err as Error).message);
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, [profile]);

  const getStatusInfo = (status: string) => {
    switch (status) {
      case 'completed': return { label: 'Đã hoàn thành', color: 'bg-green-100 text-green-700', icon: CheckCircle2 };
      case 'in_progress': return { label: 'Đang thực hiện', color: 'bg-blue-100 text-blue-700', icon: Clock };
      case 'overdue': return { label: 'Quá hạn', color: 'bg-red-100 text-red-700', icon: AlertCircle };
      case 'awaiting_confirmation': return { label: 'Chờ xác nhận', color: 'bg-orange-100 text-orange-700', icon: Clock };
      case 'confirmed': return { label: 'Đã xác nhận', color: 'bg-emerald-100 text-emerald-700', icon: CheckCircle2 };
      case 'supplement_required': return { label: 'Bổ sung', color: 'bg-purple-100 text-purple-700', icon: AlertCircle };
      case 'failed': return { label: 'Không đạt', color: 'bg-slate-100 text-slate-700', icon: AlertCircle };
      default: return { label: 'Chưa thực hiện', color: 'bg-slate-100 text-slate-500', icon: Clock };
    }
  };

  const filteredTasks = useMemo(() => {
    return tasks.filter(task => {
      if (filterStatus && task.status !== filterStatus) return false;
      const titleMatch = (task.title || '').toLowerCase().includes(searchTerm.toLowerCase());
      if (searchTerm && !titleMatch) return false;
      
      const myUid = profile?.uid;
      const myEmail = profile?.email;

      if (activeTab === 'assigned') {
        const isAssignee = task.assigneeId === myUid || (myEmail && task.assigneeEmail === myEmail);
        if (!isAssignee) return false;
      } else if (activeTab === 'created') {
        if (task.creatorId !== myUid) return false;
      } else if (activeTab === 'review') {
        if (task.reviewerId !== myUid) return false;
      }

      return true;
    });
  }, [tasks, filterStatus, searchTerm, activeTab, profile]);

  const [deletingId, setDeletingId] = useState<string | null>(null);

  const handleDeleteTask = async (taskId: string) => {
    setLoading(true);
    try {
      await deleteDoc(doc(db, 'tasks', taskId));
      setTasks(prevTasks => prevTasks.filter(t => t.id !== taskId));
    } catch (err) {
      console.error("Delete task failed:", err);
      setError("Không có quyền xóa nhiệm vụ này.");
    } finally {
      setLoading(false);
      setDeletingId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-2xl font-bold text-slate-800">KPI Nhiệm vụ</h1>
          <p className="text-slate-500">Danh sách công việc và tiến độ thực hiện</p>
        </div>
        {canCreateTask(profile) && (
          <Link 
            to="/tasks/new"
            className="flex items-center gap-2 bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 transition-all shadow-lg active:scale-95 font-bold"
          >
            <Plus className="w-5 h-5" />
            Giao nhiệm vụ
          </Link>
        )}
      </div>

      <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-xl w-fit">
        <button 
          onClick={() => setActiveTab('all')}
          className={cn(
            "px-4 py-2 rounded-lg font-bold text-sm transition-all",
            activeTab === 'all' ? "bg-white text-blue-600 shadow-sm" : "text-slate-500 hover:text-slate-700"
          )}
        >
          Tất cả
        </button>
        <button 
          onClick={() => setActiveTab('assigned')}
          className={cn(
            "px-4 py-2 rounded-lg font-bold text-sm transition-all",
            activeTab === 'assigned' ? "bg-white text-blue-600 shadow-sm" : "text-slate-500 hover:text-slate-700"
          )}
        >
          Được giao
        </button>
        <button 
          onClick={() => setActiveTab('created')}
          className={cn(
            "px-4 py-2 rounded-lg font-bold text-sm transition-all",
            activeTab === 'created' ? "bg-white text-blue-600 shadow-sm" : "text-slate-500 hover:text-slate-700"
          )}
        >
          Đã giao
        </button>
        {(isReviewer(profile) || isAdmin(profile)) && (
          <button 
            onClick={() => setActiveTab('review')}
            className={cn(
              "px-4 py-2 rounded-lg font-bold text-sm transition-all",
              activeTab === 'review' ? "bg-white text-blue-600 shadow-sm" : "text-slate-500 hover:text-slate-700"
            )}
          >
            Thẩm định
          </button>
        )}
      </div>

      <div className="bg-white p-4 rounded-xl shadow-sm border border-slate-200 flex flex-wrap gap-4">
        <div className="flex-1 min-w-[240px] relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 w-5 h-5" />
          <input
            type="text"
            placeholder="Tìm kiếm nhiệm vụ..."
            className="w-full pl-10 pr-4 py-2 border border-slate-200 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>
        <select 
          className="px-4 py-2 border border-slate-200 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none bg-white"
          value={filterStatus}
          onChange={(e) => setFilterStatus(e.target.value)}
        >
          <option value="">Mọi trạng thái</option>
          <option value="pending">Chưa thực hiện</option>
          <option value="in_progress">Đang thực hiện</option>
          <option value="awaiting_confirmation">Chờ xác nhận</option>
          <option value="confirmed">Đã xác nhận</option>
          <option value="overdue">Quá hạn</option>
        </select>
      </div>

      <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
        {error && (
          <div className="p-4 bg-red-50 border-b border-red-100 flex items-center gap-3 text-red-700 text-sm font-medium">
            <AlertCircle className="w-5 h-5 flex-shrink-0" />
            <p>{error}</p>
          </div>
        )}
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="bg-slate-50 border-b border-slate-200">
              <th className="px-6 py-4 text-xs font-bold text-slate-500 uppercase tracking-wider">Nhiệm vụ</th>
              <th className="px-6 py-4 text-xs font-bold text-slate-500 uppercase tracking-wider">Người thực hiện</th>
              <th className="px-6 py-4 text-xs font-bold text-slate-500 uppercase tracking-wider text-center">Tiến độ</th>
              <th className="px-6 py-4 text-xs font-bold text-slate-500 uppercase tracking-wider">Thời hạn</th>
              <th className="px-6 py-4 text-xs font-bold text-slate-500 uppercase tracking-wider">Trạng thái</th>
              <th className="px-6 py-4 text-xs font-bold text-slate-500 uppercase tracking-wider text-right">Thao tác</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {loading ? (
              <tr>
                <td colSpan={6} className="px-6 py-12 text-center text-slate-500">
                   <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto"></div>
                </td>
              </tr>
            ) : filteredTasks.map(task => {
              const statusInfo = getStatusInfo(task.status);
              const assignee = users.find(u => u.uid === task.assigneeId || (task.assigneeEmail && u.email?.toLowerCase() === task.assigneeEmail.toLowerCase()));
              return (
                <tr key={task.id} className="hover:bg-slate-50/50 transition-colors group">
                  <td className="px-6 py-4">
                    <div className="font-bold text-slate-800 mb-0.5 line-clamp-1">{task.title}</div>
                    <div className="text-[11px] text-slate-400 font-medium uppercase tracking-tight">
                      Căn cứ: {task.basis || 'Kế hoạch năm'}
                    </div>
                  </td>
                  <td className="px-6 py-4">
                    <div className="flex items-center gap-2">
                      <div className="w-8 h-8 rounded-full bg-blue-100 flex items-center justify-center text-blue-600 font-bold text-xs">
                        {assignee?.fullName?.charAt(0) || task.assigneeName?.charAt(0) || task.assigneeEmail?.charAt(0) || 'U'}
                      </div>
                      <div>
                        <div className="text-sm font-semibold text-slate-700">{assignee?.fullName || task.assigneeName || 'Cán bộ'}</div>
                        <div className="text-[10px] text-slate-400">{units.find(u => u.id === task.unitId)?.name}</div>
                      </div>
                    </div>
                  </td>
                  <td className="px-6 py-4">
                    <div className="flex flex-col items-center gap-1">
                      <div className="text-xs font-bold text-blue-600">{task.progress}%</div>
                      <div className="w-24 bg-slate-100 h-1.5 rounded-full overflow-hidden">
                        <div 
                          className="h-full bg-blue-500 rounded-full" 
                          style={{ width: `${task.progress}%` }}
                        ></div>
                      </div>
                    </div>
                  </td>
                  <td className="px-6 py-4">
                    <div className="flex items-center gap-1.5 text-slate-600 text-sm font-medium">
                      <Calendar className="w-4 h-4 text-slate-400" />
                      {task.deadline ? format(task.deadline.toDate(), 'dd/MM/yyyy', { locale: vi }) : '--/--/----'}
                    </div>
                  </td>
                  <td className="px-6 py-4">
                    <span className={cn(
                      "inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold",
                      statusInfo.color
                    )}>
                      <statusInfo.icon className="w-3.5 h-3.5" />
                      {statusInfo.label}
                    </span>
                  </td>
                  <td className="px-6 py-4 text-right">
                    <div className="flex items-center justify-end gap-2">
                      <Link 
                        to={`/tasks/${task.id}`}
                        className="p-2 text-slate-400 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
                        title="Xem chi tiết"
                      >
                        <ArrowRight className="w-5 h-5" />
                      </Link>
                      {(isAdmin(profile) || profile?.uid === task.creatorId) && (
                        <div className="relative">
                          {deletingId === task.id ? (
                            <div className="flex items-center gap-1 bg-white border border-red-200 rounded-lg p-1 animate-in fade-in slide-in-from-right-2 duration-200">
                              <button 
                                onClick={() => handleDeleteTask(task.id)}
                                className="px-2 py-1 text-[10px] font-bold bg-red-500 text-white rounded hover:bg-red-600"
                              >
                                Xác nhận xóa
                              </button>
                              <button 
                                onClick={() => setDeletingId(null)}
                                className="px-2 py-1 text-[10px] font-bold bg-slate-100 text-slate-600 rounded hover:bg-slate-200"
                              >
                                Hủy
                              </button>
                            </div>
                          ) : (
                            <button 
                              onClick={() => setDeletingId(task.id)}
                              className="p-2 text-slate-300 hover:text-red-500 hover:bg-red-50 rounded-lg transition-colors"
                              title="Xóa nhiệm vụ"
                            >
                              <Trash2 className="w-5 h-5" />
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  </td>
                </tr>
              );
            })}
            
            {!loading && filteredTasks.length === 0 && (
              <tr>
                <td colSpan={6} className="px-6 py-20 text-center text-slate-500">
                   Chưa có nhiệm vụ nào được ghi nhận
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
