import React, { useState, useEffect } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { doc, getDoc, updateDoc, deleteDoc, serverTimestamp, query, collection, where, getDocs } from 'firebase/firestore';
import { db } from '../../lib/firebase';
import { useAuth } from '../../context/AuthContext';
import { Task, Unit, UserProfile, TaskLog, TaskStatus } from '../../types';
import { 
  ArrowLeft, 
  Target, 
  Calendar, 
  Building2, 
  TrendingUp,
  Save,
  Clock,
  User,
  FileText,
  AlertCircle,
  Briefcase,
  CheckCircle2,
  Edit2,
  Trash2,
  XCircle,
  History,
  CheckCircle
} from 'lucide-react';
import { cn } from '../../lib/utils';
import { format } from 'date-fns';
import { vi } from 'date-fns/locale';
import { Timestamp } from 'firebase/firestore';
import { 
  isAdmin, 
  isLeader, 
  isTaskGiver, 
  canUpdateTask, 
  isReviewerForThisTask, 
  canApprove 
} from '../../lib/permissions';

export default function TaskDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { profile } = useAuth();
  const [task, setTask] = useState<Task | null>(null);
  const [unit, setUnit] = useState<Unit | null>(null);
  const [assignee, setAssignee] = useState<UserProfile | null>(null);
  const [creator, setCreator] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [updating, setUpdating] = useState(false);
  const [newProgress, setNewProgress] = useState(0);
  const [updateComment, setUpdateComment] = useState('');
  
  // Criteria state
  const [selfReport, setSelfReport] = useState({
    completed: false,
    onTime: false,
    quality: false
  });
  const [approvalReport, setApprovalReport] = useState({
    completed: false,
    onTime: false,
    quality: false
  });

  useEffect(() => {
    const fetchData = async () => {
      if (!id) return;
      try {
        const taskRef = doc(db, 'tasks', id);
        const taskSnap = await getDoc(taskRef);
        
        if (taskSnap.exists()) {
          const taskData = { id: taskSnap.id, ...taskSnap.data() } as Task;
          setTask(taskData);
          setNewProgress(taskData.progress);
          setSelfReport({
            completed: !!taskData.selfCompleted,
            onTime: !!taskData.selfOnTime,
            quality: !!taskData.selfQuality
          });
          setApprovalReport({
            completed: !!taskData.approvalCompleted,
            onTime: !!taskData.approvalOnTime,
            quality: !!taskData.approvalQuality
          });

          // Safer fetch of related data
          if (taskData.unitId) {
            getDoc(doc(db, 'units', taskData.unitId)).then(snap => {
              if (snap.exists()) setUnit({ id: snap.id, ...snap.data() } as Unit);
            });
          }

          if (taskData.assigneeId) {
            getDoc(doc(db, 'users', taskData.assigneeId)).then(async snap => {
              if (snap.exists()) {
                setAssignee({ uid: snap.id, ...snap.data() } as UserProfile);
              } else if (taskData.assigneeEmail) {
                  const q = query(collection(db, 'users'), where('email', '==', taskData.assigneeEmail));
                  getDocs(q).then(qs => {
                    if (!qs.empty) setAssignee({ uid: qs.docs[0].id, ...qs.docs[0].data() } as UserProfile);
                  });
              }
            });
          }

          if (taskData.creatorId) {
            getDoc(doc(db, 'users', taskData.creatorId)).then(snap => {
              if (snap.exists()) setCreator({ uid: snap.id, ...snap.data() } as UserProfile);
            });
          }
        }
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, [id]);

  const isReviewerForThisTaskVar = profile && isReviewerForThisTask(profile, task);
  const isManager = profile && (isAdmin(profile) || isLeader(profile) || isTaskGiver(profile) || isReviewerForThisTaskVar);
  
  const canUpdate = profile && canUpdateTask(profile, task);
  const canApproveVar = profile && canApprove(profile, task);

  const handleUpdateProgress = async () => {
    if (!id || !task || !profile) return;
    if (!updateComment && newProgress !== task.progress) {
      alert('Vui lòng nhập nội dung diễn giải công việc.');
      return;
    }
    setUpdating(true);
    try {
      const isFinishing = newProgress === 100;
      const status: TaskStatus = isFinishing ? 'awaiting_confirmation' : 'in_progress';
      
      const newLog: TaskLog = {
        timestamp: Timestamp.now(),
        progress: newProgress,
        comment: updateComment || (isFinishing ? 'Hoàn thành nhiệm vụ, chờ xác nhận.' : 'Cập nhật tiến độ.'),
        userId: profile.uid
      };

      const updatedLogs = [...(task.logs || []), newLog];

      await updateDoc(doc(db, 'tasks', id), {
        progress: newProgress,
        status: status,
        logs: updatedLogs,
        selfCompleted: selfReport.completed,
        selfOnTime: selfReport.onTime,
        selfQuality: selfReport.quality,
        updatedAt: serverTimestamp()
      });
      
      setTask({ 
        ...task, 
        progress: newProgress, 
        status: status, 
        logs: updatedLogs,
        selfCompleted: selfReport.completed,
        selfOnTime: selfReport.onTime,
        selfQuality: selfReport.quality
      });
      setUpdateComment('');
      setNewProgress(newProgress);
      alert('Cập nhật tiến độ thành công! ' + (status === 'awaiting_confirmation' ? 'Đã gửi yêu cầu xác nhận.' : ''));
    } catch (err) {
      console.error(err);
      alert('Có lỗi xảy ra');
    } finally {
      setUpdating(false);
    }
  };

  const handleConfirmTask = async (confirmed: boolean) => {
    if (!id || !task || !profile) return;
    
    let assessment = '';
    if (!confirmed) {
      assessment = prompt("Nhập lý do yêu cầu bổ sung/chưa đạt:") || '';
      if (!assessment) return;
    } else {
      assessment = `Duyệt hoàn thành: ${approvalReport.completed ? 'Hoàn thành, ' : ''}${approvalReport.onTime ? 'Đúng hạn, ' : ''}${approvalReport.quality ? 'Đạt chất lượng' : ''}`;
    }

    setUpdating(true);
    try {
      const status: TaskStatus = confirmed ? 'confirmed' : 'supplement_required';
      const newLog: TaskLog = {
        timestamp: Timestamp.now(),
        progress: task.progress,
        comment: confirmed ? `[PHÊ DUYỆT] ${assessment}` : `[YÊU CẦU BỔ SUNG] ${assessment}`,
        userId: profile.uid
      };

      const updatedLogs = [...(task.logs || []), newLog];

      await updateDoc(doc(db, 'tasks', id), {
        status: status,
        logs: updatedLogs,
        confirmingUserId: profile.uid,
        confirmedAt: serverTimestamp(),
        approvalCompleted: confirmed ? approvalReport.completed : false,
        approvalOnTime: confirmed ? approvalReport.onTime : false,
        approvalQuality: confirmed ? approvalReport.quality : false,
        qualityAssessment: confirmed ? assessment : (task.qualityAssessment || ''),
        updatedAt: serverTimestamp()
      });

      setTask({ 
        ...task, 
        status: status, 
        logs: updatedLogs,
        approvalCompleted: confirmed ? approvalReport.completed : false,
        approvalOnTime: confirmed ? approvalReport.onTime : false,
        approvalQuality: confirmed ? approvalReport.quality : false,
        qualityAssessment: confirmed ? assessment : (task.qualityAssessment || '')
      });
      alert(confirmed ? 'Đã phê duyệt hoàn thành!' : 'Đã gửi yêu cầu bổ sung.');
    } catch (err) {
      console.error(err);
      alert('Lỗi phê duyệt');
    } finally {
      setUpdating(false);
    }
  };

  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);

  const handleDeleteTask = async () => {
    if (!id || !task || !profile) return;
    
    setUpdating(true);
    try {
      await deleteDoc(doc(db, 'tasks', id));
      navigate('/tasks');
    } catch (err) {
      console.error("Delete task failed:", err);
      // Log failure to user via clear output or console
    } finally {
      setUpdating(false);
      setShowDeleteConfirm(false);
    }
  };

  if (loading) return <div className="flex justify-center p-20"><div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div></div>;
  if (!task) return <div className="text-center p-20 text-slate-500">Không tìm thấy nhiệm vụ này.</div>;

  const getStatusInfo = (status: string) => {
    switch (status) {
      case 'completed': return { label: 'Đã hoàn thành', color: 'bg-green-100 text-green-700', icon: CheckCircle2 };
      case 'in_progress': return { label: 'Đang thực hiện', color: 'bg-blue-100 text-blue-700', icon: Clock };
      case 'overdue': return { label: 'Quá hạn', color: 'bg-red-100 text-red-700', icon: AlertCircle };
      case 'awaiting_confirmation': return { label: 'Chờ xác nhận', color: 'bg-orange-100 text-orange-700', icon: Clock };
      case 'confirmed': return { label: 'Đã xác nhận', color: 'bg-emerald-100 text-emerald-700', icon: CheckCircle2 };
      default: return { label: 'Chưa thực hiện', color: 'bg-slate-100 text-slate-500', icon: Clock };
    }
  };

  const statusInfo = getStatusInfo(task.status);

  return (
    <div className="max-w-6xl mx-auto space-y-6 pb-20 px-4 md:px-0">
      <div className="flex flex-col md:flex-row md:items-center gap-4">
        <button onClick={() => navigate(-1)} className="p-2 hover:bg-slate-100 rounded-xl transition-all self-start md:self-center">
          <ArrowLeft className="w-6 h-6 text-slate-500" />
        </button>
        <div className="flex-1">
          <h1 className="text-2xl font-black text-slate-800">{task.title}</h1>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2 mt-1">
            <span className="flex items-center gap-1.5 text-xs font-bold text-slate-500 uppercase tracking-widest">
              <Briefcase className="w-3.5 h-3.5 text-blue-500" />
              {task.basis}
            </span>
            <span className="text-slate-300 hidden md:block">|</span>
            <span className="flex items-center gap-1.5 text-xs font-bold text-slate-500">
               ID: {task.id.slice(0, 8)}
            </span>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <div className={cn(
            "px-4 py-2 rounded-xl text-xs font-black uppercase tracking-widest flex items-center gap-2",
            statusInfo.color
          )}>
            <statusInfo.icon className="w-4 h-4" />
            {statusInfo.label}
          </div>
          {isManager && (
            <Link 
              to={`/tasks/edit/${task.id}`}
              className="p-2 bg-white border border-slate-200 rounded-xl text-slate-600 hover:bg-slate-50 transition-all"
            >
              <Edit2 className="w-5 h-5" />
            </Link>
          )}
          {(isManager || profile?.role?.toLowerCase() === 'admin' || profile?.uid === task.creatorId) && (
            <div className="relative flex items-center gap-2">
              {showDeleteConfirm ? (
                <div className="flex items-center gap-2 bg-red-50 border border-red-200 p-1.5 rounded-xl animate-in fade-in slide-in-from-right-2 duration-200">
                  <span className="text-[10px] font-black text-red-600 px-2 uppercase tracking-tighter">Xóa?</span>
                  <button 
                    onClick={handleDeleteTask}
                    disabled={updating}
                    className="px-3 py-1.5 bg-red-600 text-white text-[10px] font-black rounded-lg hover:bg-red-700 disabled:opacity-50"
                  >
                    XÁC NHẬN
                  </button>
                  <button 
                    onClick={() => setShowDeleteConfirm(false)}
                    className="px-3 py-1.5 bg-white border border-red-200 text-red-600 text-[10px] font-black rounded-lg hover:bg-red-100"
                  >
                    HỦY
                  </button>
                </div>
              ) : (
                <button 
                  onClick={() => setShowDeleteConfirm(true)}
                  className="p-2 bg-white border border-slate-200 rounded-xl text-slate-400 hover:text-red-500 hover:bg-red-50 transition-all shadow-sm"
                  title="Xóa nhiệm vụ"
                >
                  <Trash2 className="w-5 h-5" />
                </button>
              )}
            </div>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-6">
          <div className="bg-white p-8 rounded-3xl border border-slate-200 shadow-sm space-y-6">
            <section>
              <h3 className="text-sm font-black text-slate-400 uppercase tracking-widest mb-3">Thông tin chi tiết</h3>
              <div className="bg-slate-50 p-6 rounded-2xl border border-slate-100 space-y-4">
                <div>
                  <h4 className="text-xs font-black text-slate-400 uppercase mb-2">Căn cứ thực hiện</h4>
                  <p className="text-slate-800 font-bold">{task.basis || 'Chưa cập nhật'}</p>
                </div>
                <div>
                  <h4 className="text-xs font-black text-slate-400 uppercase mb-2">Nội dung nhiệm vụ</h4>
                  <p className="text-slate-700 leading-relaxed whitespace-pre-wrap">{task.content || 'Không có mô tả chi tiết'}</p>
                </div>
                <div>
                  <h4 className="text-xs font-black text-slate-400 uppercase mb-2">Kết quả cần đạt</h4>
                  <p className="text-blue-700 font-bold bg-blue-50/50 p-3 rounded-lg border border-blue-100/50">{task.resultRequired || 'Chưa xác định'}</p>
                </div>
              </div>
            </section>

            <div className="h-px bg-slate-100" />

            <section className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div>
                <h3 className="text-sm font-black text-slate-400 uppercase tracking-widest mb-3">Thời hạn hoàn thành</h3>
                <div className="bg-amber-50 p-6 rounded-2xl border border-amber-100 flex items-start gap-4 h-full">
                  <Calendar className="w-10 h-10 text-amber-600 shrink-0" />
                  <div>
                    <p className="text-amber-900 font-black text-2xl leading-none">
                      {task.deadline ? format(task.deadline.toDate(), 'dd/MM/yyyy') : '--/--/----'}
                    </p>
                    <p className="text-amber-600 font-bold text-sm mt-1">Hạn chót</p>
                  </div>
                </div>
              </div>
              <div>
                <h3 className="text-sm font-black text-slate-400 uppercase tracking-widest mb-3">Người nhận nhiệm vụ</h3>
                <div className="bg-blue-50 p-6 rounded-2xl border border-blue-100 flex items-start gap-4 h-full">
                  <div className="w-12 h-12 rounded-full bg-white shadow-sm flex items-center justify-center text-blue-400">
                    <User className="w-6 h-6" />
                  </div>
                  <div>
                    <p className="text-blue-900 font-bold text-lg leading-snug">{assignee?.fullName || task.assigneeName || 'Chưa phân công'}</p>
                    <p className="text-blue-600 text-sm font-medium">{assignee?.position || 'Cán bộ'}</p>
                    <p className="text-blue-600/60 text-xs mt-1 uppercase tracking-tight">Đơn vị: {unit?.name}</p>
                  </div>
                </div>
              </div>
            </section>

            <div className="h-px bg-slate-100" />

            <section className="flex items-center justify-between text-slate-500 text-xs font-bold uppercase tracking-widest">
              <div className="flex items-center gap-2">
                <span className="text-slate-400">Người giao:</span>
                <span className="text-slate-700">{creator?.fullName}</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-slate-400">Ngày giao:</span>
                <span className="text-slate-700">
                   {task.assignedDate?.toDate ? format(task.assignedDate.toDate(), 'dd/MM/yyyy') : 
                    task.createdAt ? format(task.createdAt.toDate(), 'dd/MM/yyyy') : 'N/A'}
                </span>
              </div>
            </section>
          </div>

          {task.milestones && task.milestones.length > 0 && (
            <div className="bg-white p-8 rounded-3xl border border-slate-200 shadow-sm space-y-6">
              <h3 className="flex items-center gap-2 font-bold text-slate-800 text-lg">
                <Clock className="w-5 h-5 text-blue-600" /> Các mốc thời gian báo cáo
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {task.milestones.sort((a,b) => (a.date.toDate ? a.date.toDate().getTime() : 0) - (b.date.toDate ? b.date.toDate().getTime() : 0)).map((m, idx) => {
                  const mDate = m.date.toDate ? m.date.toDate() : new Date(m.date);
                  const isFuture = mDate > new Date();
                  return (
                    <div key={idx} className={cn(
                      "p-4 rounded-2xl border flex items-center justify-between gap-4 transition-all",
                      m.isCompleted ? "bg-green-50 border-green-100" : isFuture ? "bg-slate-50 border-slate-100" : "bg-blue-50 border-blue-100"
                    )}>
                      <div className="flex items-center gap-4">
                        <div className={cn(
                          "w-12 h-12 rounded-xl flex flex-col items-center justify-center font-bold font-mono shadow-sm",
                          m.isCompleted ? "bg-white text-green-600" : isFuture ? "bg-white text-slate-400" : "bg-white text-blue-600"
                        )}>
                          <span className="text-[10px] uppercase leading-tight">{mDate.toLocaleDateString('vi-VN', { month: 'short' })}</span>
                          <span className="text-xl leading-tight">{mDate.getDate()}</span>
                        </div>
                        <div>
                          <p className={cn("font-bold text-sm", m.isCompleted ? "text-green-800 line-through opacity-70" : "text-slate-800")}>{m.label}</p>
                          <p className="text-[10px] text-slate-400 uppercase tracking-widest">{format(mDate, 'dd/MM/yyyy')}</p>
                        </div>
                      </div>
                      {canUpdate && (
                        <button 
                          onClick={async () => {
                            if (!task.milestones) return;
                            const newMilestones = [...task.milestones];
                            newMilestones[idx] = { ...newMilestones[idx], isCompleted: !newMilestones[idx].isCompleted };
                            try {
                              await updateDoc(doc(db, 'tasks', task.id), { milestones: newMilestones });
                              setTask({ ...task, milestones: newMilestones });
                            } catch (err) {
                              console.error(err);
                              alert('Lỗi cập nhật mốc');
                            }
                          }}
                          className={cn(
                            "p-2 rounded-xl border transition-all",
                            m.isCompleted ? "bg-green-100 border-green-200 text-green-700" : "bg-white border-slate-200 text-slate-400"
                          )}
                        >
                          <CheckCircle2 className="w-5 h-5" />
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        <div className="space-y-6">
          <div className="bg-white p-8 rounded-3xl border border-slate-200 shadow-lg shadow-blue-50 space-y-6 sticky top-6">
            <div className="flex items-center justify-between">
              <h3 className="font-black text-slate-800 text-lg">Tiến độ công việc</h3>
              {canApprove && task.status === 'awaiting_confirmation' && (
                <div className="flex gap-2">
                   <button 
                    onClick={() => handleConfirmTask(false)}
                    className="p-1.5 bg-red-50 text-red-600 rounded-lg hover:bg-red-100"
                    title="Yêu cầu bổ sung"
                   >
                     <XCircle className="w-5 h-5" />
                   </button>
                   <button 
                    onClick={() => handleConfirmTask(true)}
                    className="p-1.5 bg-green-50 text-green-600 rounded-lg hover:bg-green-100"
                    title="Phê duyệt"
                   >
                     <CheckCircle className="w-5 h-5" />
                   </button>
                </div>
              )}
              {!isManager && <TrendingUp className="text-blue-500 w-6 h-6" />}
            </div>

            <div className="text-center py-6">
               <div className="relative inline-flex items-center justify-center">
                <svg className="w-40 h-40 transform -rotate-90">
                  <circle cx="80" cy="80" r="72" stroke="currentColor" strokeWidth="12" fill="transparent" className="text-slate-100" />
                  <circle cx="80" cy="80" r="72" stroke="currentColor" strokeWidth="12" fill="transparent" 
                    className="text-blue-600 transition-all duration-1000"
                    strokeDasharray={452.4}
                    strokeDashoffset={452.4 - (452.4 * task.progress) / 100}
                  />
                </svg>
                <div className="absolute flex flex-col items-center">
                  <span className="text-4xl font-black text-slate-800">{task.progress}%</span>
                  <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest mt-1 tracking-tighter">Tiến độ</span>
                </div>
              </div>
            </div>

            <div className="space-y-4">
              <div className="flex justify-between items-end mb-1">
                <label className="text-sm font-bold text-slate-600">Cập nhật tiến độ (%)</label>
                <span className="text-xl font-black text-blue-600">{newProgress}%</span>
              </div>
              <input 
                type="range" min="0" max="100" step="5"
                disabled={!canUpdate || task.status === 'confirmed'}
                className="w-full h-3 bg-slate-100 rounded-lg appearance-none cursor-pointer accent-blue-600 disabled:opacity-50"
                value={newProgress}
                onChange={e => setNewProgress(parseInt(e.target.value))}
              />

              <div className="space-y-3 bg-slate-50 p-4 rounded-2xl border border-slate-100">
                <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Tự đánh giá kết quả</p>
                <div className="flex flex-col gap-2">
                  <label className="flex items-center gap-2 cursor-pointer group">
                    <input 
                      type="checkbox" 
                      className="w-4 h-4 rounded text-blue-600 focus:ring-blue-500"
                      checked={selfReport.completed}
                      disabled={!canUpdate || task.status === 'confirmed'}
                      onChange={e => setSelfReport({...selfReport, completed: e.target.checked})}
                    />
                    <span className="text-xs font-bold text-slate-700 group-hover:text-blue-600 transition-colors">Hoàn thành</span>
                  </label>
                  <label className="flex items-center gap-2 cursor-pointer group">
                    <input 
                      type="checkbox" 
                      className="w-4 h-4 rounded text-blue-600 focus:ring-blue-500"
                      checked={selfReport.onTime}
                      disabled={!canUpdate || task.status === 'confirmed'}
                      onChange={e => setSelfReport({...selfReport, onTime: e.target.checked})}
                    />
                    <span className="text-xs font-bold text-slate-700 group-hover:text-blue-600 transition-colors">Đúng hạn</span>
                  </label>
                  <label className="flex items-center gap-2 cursor-pointer group">
                    <input 
                      type="checkbox" 
                      className="w-4 h-4 rounded text-blue-600 focus:ring-blue-500"
                      checked={selfReport.quality}
                      disabled={!canUpdate || task.status === 'confirmed'}
                      onChange={e => setSelfReport({...selfReport, quality: e.target.checked})}
                    />
                    <span className="text-xs font-bold text-slate-700 group-hover:text-blue-600 transition-colors">Đạt chất lượng</span>
                  </label>
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">Nội dung diễn giải</label>
                <textarea 
                  disabled={!canUpdate || task.status === 'confirmed'}
                  placeholder="Nhập chi tiết công việc đã thực hiện..."
                  className="w-full px-4 py-3 border border-slate-200 rounded-2xl focus:ring-2 focus:ring-blue-500 outline-none transition-all resize-none text-sm font-medium h-24 disabled:bg-slate-50"
                  value={updateComment}
                  onChange={e => setUpdateComment(e.target.value)}
                />
              </div>
              
              {canUpdate && task.status !== 'confirmed' ? (
                <button 
                  onClick={handleUpdateProgress}
                  disabled={updating || (newProgress === task.progress && !updateComment)}
                  className="w-full bg-blue-600 text-white font-black py-4 rounded-2xl hover:bg-blue-700 active:scale-95 transition-all flex items-center justify-center gap-2 disabled:opacity-50 shadow-xl shadow-blue-100"
                >
                  <Save className="w-5 h-5" />
                  {updating ? 'ĐANG CẬP NHẬT...' : 'CẬP NHẬT TIẾN ĐỘ'}
                </button>
              ) : task.status !== 'confirmed' && (
                <div className="p-4 bg-amber-50 rounded-2xl border border-amber-100 flex items-start gap-3 text-amber-700 text-xs font-medium">
                   <AlertCircle className="w-5 h-5 shrink-0" />
                   <p>Bạn không có quyền cập nhật tiến độ. Chỉ có Người giao hoặc Người nhận nhiệm vụ được phép thực hiện.</p>
                </div>
              )}
            </div>

            {task.status === 'confirmed' && (
              <div className="p-6 bg-emerald-50 rounded-3xl border border-emerald-100 space-y-4">
                <div className="flex items-center gap-2 text-emerald-800 font-bold">
                  <CheckCircle2 className="w-5 h-5" />
                  Kết quả đánh giá nhiệm vụ
                </div>
                <div className="grid grid-cols-1 gap-2">
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-slate-600">Hoàn thành:</span>
                    <span className={cn("font-bold px-2 py-0.5 rounded text-[10px] uppercase", task.approvalCompleted ? "bg-emerald-100 text-emerald-700" : "bg-slate-100 text-slate-500")}>
                      {task.approvalCompleted ? 'Đạt' : 'Không đạt'}
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-slate-600">Đúng hạn:</span>
                    <span className={cn("font-bold px-2 py-0.5 rounded text-[10px] uppercase", task.approvalOnTime ? "bg-emerald-100 text-emerald-700" : "bg-slate-100 text-slate-500")}>
                      {task.approvalOnTime ? 'Đạt' : 'Không đạt'}
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-slate-600">Đạt chất lượng:</span>
                    <span className={cn("font-bold px-2 py-0.5 rounded text-[10px] uppercase", task.approvalQuality ? "bg-emerald-100 text-emerald-700" : "bg-slate-100 text-slate-500")}>
                      {task.approvalQuality ? 'Đạt' : 'Không đạt'}
                    </span>
                  </div>
                </div>
                {task.qualityAssessment && (
                  <div className="pt-3 border-t border-emerald-100 mt-2">
                    <p className="text-[10px] font-black text-emerald-600 uppercase tracking-widest mb-1">Ghi chú đánh giá</p>
                    <p className="text-xs text-emerald-900 font-bold italic">{task.qualityAssessment}</p>
                  </div>
                )}
              </div>
            )}

            {task.status === 'awaiting_confirmation' && canApproveVar && (
              <div className="p-5 bg-orange-50 rounded-3xl border border-orange-100 space-y-4">
                <p className="text-sm font-bold text-orange-800 flex items-center gap-2">
                  <AlertCircle className="w-5 h-5" />
                  Nhiệm vụ đang chờ xác nhận
                </p>
                
                <div className="bg-white p-4 rounded-2xl border border-orange-200 space-y-3">
                  <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Tiêu chí phê duyệt</p>
                  <div className="flex flex-col gap-2">
                    <label className="flex items-center gap-2 cursor-pointer group">
                      <input 
                        type="checkbox" 
                        className="w-4 h-4 rounded text-orange-600 focus:ring-orange-500"
                        checked={approvalReport.completed}
                        onChange={e => setApprovalReport({...approvalReport, completed: e.target.checked})}
                      />
                      <span className="text-xs font-bold text-slate-700 group-hover:text-orange-600 transition-colors">Hoàn thành</span>
                    </label>
                    <label className="flex items-center gap-2 cursor-pointer group">
                      <input 
                        type="checkbox" 
                        className="w-4 h-4 rounded text-orange-600 focus:ring-orange-500"
                        checked={approvalReport.onTime}
                        onChange={e => setApprovalReport({...approvalReport, onTime: e.target.checked})}
                      />
                      <span className="text-xs font-bold text-slate-700 group-hover:text-orange-600 transition-colors">Đúng hạn</span>
                    </label>
                    <label className="flex items-center gap-2 cursor-pointer group">
                      <input 
                        type="checkbox" 
                        className="w-4 h-4 rounded text-orange-600 focus:ring-orange-500"
                        checked={approvalReport.quality}
                        onChange={e => setApprovalReport({...approvalReport, quality: e.target.checked})}
                      />
                      <span className="text-xs font-bold text-slate-700 group-hover:text-orange-600 transition-colors">Đạt chất lượng</span>
                    </label>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <button 
                    onClick={() => handleConfirmTask(false)}
                    className="bg-white border border-orange-200 text-orange-700 font-bold py-2 rounded-xl text-xs hover:bg-orange-100 transition-all"
                  >
                    CẦN BỔ SUNG
                  </button>
                  <button 
                    onClick={() => handleConfirmTask(true)}
                    className="bg-orange-600 text-white font-bold py-2 rounded-xl text-xs hover:bg-orange-700 transition-all shadow-lg shadow-orange-200"
                  >
                    PHÊ DUYỆT
                  </button>
                </div>
              </div>
            )}

            {task.logs && task.logs.length > 0 && (
              <div className="pt-6 border-t border-slate-100">
                <div className="flex items-center gap-2 mb-4">
                  <History className="w-4 h-4 text-slate-400" />
                  <h3 className="font-black text-slate-800 text-xs uppercase tracking-widest">Nhật ký thực hiện</h3>
                </div>
                <div className="space-y-4 max-h-64 overflow-y-auto pr-2 custom-scrollbar">
                  {[...task.logs].reverse().map((log, idx) => (
                    <div key={idx} className="relative pl-4 border-l-2 border-slate-100">
                      <div className="absolute -left-[5px] top-1 w-2 h-2 rounded-full bg-slate-300" />
                      <p className="text-[10px] font-black text-slate-400 uppercase tracking-tighter">
                        {log.timestamp?.toDate ? format(log.timestamp.toDate(), 'dd/MM/yyyy HH:mm') : 'Hôm nay'}
                      </p>
                      <p className="text-xs font-bold text-slate-700 mt-0.5">{log.comment}</p>
                      <p className="text-[10px] text-blue-600 font-black mt-0.5 uppercase tracking-widest">Tiến độ: {log.progress}%</p>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
