import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { doc, getDoc, updateDoc, serverTimestamp, arrayUnion, Timestamp, query, collection, where, getDocs } from 'firebase/firestore';
import { db } from '../../lib/firebase';
import { useAuth } from '../../context/AuthContext';
import { Indicator, Unit, UserProfile, Domain } from '../../types';
import { 
  ArrowLeft, 
  Target, 
  Calendar, 
  Building2, 
  TrendingUp,
  Save,
  MessageSquare,
  History,
  CheckCircle2,
  AlertCircle,
  User,
  Clock,
  Tags,
  Edit2,
  RefreshCcw
} from 'lucide-react';
import { cn } from '../../lib/utils';
import { format } from 'date-fns';
import { Link } from 'react-router-dom';

import { 
  isAdmin, 
  isLeader, 
  canUpdateIndicator 
} from '../../lib/permissions';

export default function IndicatorDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { profile } = useAuth();
  const [indicator, setIndicator] = useState<Indicator | null>(null);
  const [unit, setUnit] = useState<Unit | null>(null);
  const [assignee, setAssignee] = useState<UserProfile | null>(null);
  const [domain, setDomain] = useState<Domain | null>(null);
  const [loading, setLoading] = useState(true);
  const [updating, setUpdating] = useState(false);
  const [newProgress, setNewProgress] = useState(0);
  const [updateComment, setUpdateComment] = useState('');
  const [isRevising, setIsRevising] = useState(false);

  useEffect(() => {
    const fetchData = async () => {
      if (!id) return;
      try {
        const indRef = doc(db, 'indicators', id);
        const indSnap = await getDoc(indRef);
        
        if (indSnap.exists()) {
          const indData = { id: indSnap.id, ...indSnap.data() } as Indicator;
          setIndicator(indData);
          setNewProgress(indData.progress);

          // Use a safer approach to fetching related data to avoid invalid doc references
          if (indData.unitId) {
            getDoc(doc(db, 'units', indData.unitId)).then(snap => {
              if (snap.exists()) setUnit({ id: snap.id, ...snap.data() } as Unit);
            });
          }

          if (indData.assigneeId) {
            getDoc(doc(db, 'users', indData.assigneeId)).then(async snap => {
              if (snap.exists()) {
                setAssignee({ uid: snap.id, ...snap.data() } as UserProfile);
              } else if (indData.assigneeEmail) {
                 const q = query(collection(db, 'users'), where('email', '==', indData.assigneeEmail));
                 const qSnap = await getDocs(q);
                 if (!qSnap.empty) {
                    setAssignee({ uid: qSnap.docs[0].id, ...qSnap.docs[0].data() } as UserProfile);
                 }
              }
            });
          } else if (indData.assigneeEmail) {
             const q = query(collection(db, 'users'), where('email', '==', indData.assigneeEmail));
             getDocs(q).then(qSnap => {
                 if (!qSnap.empty) {
                    setAssignee({ uid: qSnap.docs[0].id, ...qSnap.docs[0].data() } as UserProfile);
                 }
             });
          }

          if (indData.domainId) {
            getDoc(doc(db, 'domains', indData.domainId)).then(snap => {
              if (snap.exists()) setDomain({ id: snap.id, ...snap.data() } as Domain);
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

  const handleUpdateProgress = async () => {
    if (!id || !indicator || !profile) return;
    setUpdating(true);
    try {
      const logEntry = {
        timestamp: new Date(),
        progress: newProgress,
        comment: updateComment,
        userId: profile.uid,
        userName: profile.fullName
      };

      await updateDoc(doc(db, 'indicators', id), {
        progress: newProgress,
        status: newProgress === 100 ? 'completed' : 'in_progress',
        updatedAt: serverTimestamp(),
        logs: arrayUnion(logEntry)
      });
      
      setIndicator({ 
        ...indicator, 
        progress: newProgress, 
        status: newProgress === 100 ? 'completed' : 'in_progress',
        logs: [...(indicator.logs || []), { ...logEntry, timestamp: Timestamp.now() } as any]
      });
      setUpdateComment('');
      setIsRevising(false);
      alert(isRevising ? 'Đã ghi nhận bản hiệu chỉnh mới!' : 'Cập nhật tiến độ và nhật ký thành công!');
    } catch (err) {
      console.error(err);
      alert('Có lỗi xảy ra');
    } finally {
      setUpdating(false);
    }
  };

  const sendReminder = async () => {
    if (!assignee?.email || !indicator) return;
    try {
      const response = await fetch('/api/send-email', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          to: assignee.email,
          subject: `[NHẮC HẸN] Cập nhật chỉ tiêu: ${indicator.title}`,
          body: `Chào ${assignee.fullName},\n\nĐã tới hạn cập nhật tiến độ cho chỉ tiêu "${indicator.title}".\n\nMục tiêu: ${indicator.target}\nTiến độ hiện tại: ${indicator.progress}%\n\nVui lòng truy cập hệ thống để cập nhật.\n\nTrân trọng,\nBan quản lý KPI`
        })
      });
      const data = await response.json();
      if (data.success) alert('Đã gửi email nhắc nhở tới ' + assignee.email + ' (Mô phỏng)!');
    } catch (err) {
      console.error(err);
      alert('Không thể gửi email lúc này');
    }
  };

  if (loading) return <div className="flex justify-center p-20"><div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div></div>;
  if (!indicator) return <div className="text-center p-20 text-slate-500">Không tìm thấy chỉ tiêu này.</div>;

  const isManager = profile && (isAdmin(profile) || profile.uid === indicator.createdBy);
  const canUpdate = profile && canUpdateIndicator(profile, indicator);

  const handleEditLog = (log: any) => {
    setNewProgress(log.progress);
    setUpdateComment(`[HIỆU CHỈNH] ${log.comment}`);
    setIsRevising(true);
    window.scrollTo({ top: 0, behavior: 'smooth' }); // Scroll to update form
  };

  const upcomingMilestones = indicator.milestones?.filter((m: any) => {
    const mDate = m.date.toDate ? m.date.toDate() : new Date(m.date);
    return !m.isCompleted && mDate <= new Date();
  });

  return (
    <div className="max-w-6xl mx-auto space-y-6 pb-20 px-4 md:px-0">
      {upcomingMilestones?.length > 0 && (
        <div className="bg-red-50 border-l-4 border-red-500 p-4 rounded-r-xl flex items-center justify-between gap-3 animate-pulse">
          <div className="flex items-center gap-3">
            <AlertCircle className="w-6 h-6 text-red-500" />
            <div>
              <p className="text-red-700 font-bold text-sm">Đã tới hạn cập nhật mốc thời gian!</p>
              <p className="text-red-600 text-xs">Bạn có {upcomingMilestones.length} mốc thời gian cần cập nhật tiến độ.</p>
            </div>
          </div>
          {profile?.role === 'admin' && (
            <button 
              onClick={sendReminder}
              className="px-4 py-2 bg-red-600 text-white rounded-lg text-xs font-black shadow-lg shadow-red-100 hover:bg-red-700 active:scale-95 transition-all"
            >
              GỬI MAIL NHẮC NHỞ
            </button>
          )}
        </div>
      )}
      <div className="flex flex-col md:flex-row md:items-center gap-4">
        <button onClick={() => navigate(-1)} className="p-2 hover:bg-slate-100 rounded-xl transition-all self-start md:self-center">
          <ArrowLeft className="w-6 h-6 text-slate-500" />
        </button>
        <div className="flex-1">
          <h1 className="text-2xl font-black text-slate-800">{indicator.title}</h1>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2 mt-1">
            <span className="flex items-center gap-1.5 text-xs font-bold text-slate-500 uppercase tracking-widest">
              <Tags className="w-3.5 h-3.5 text-blue-500" />
              {domain?.name || 'Chưa phân loại'}
            </span>
            <span className="text-slate-300 hidden md:block">|</span>
            <span className="flex items-center gap-1.5 text-xs font-bold text-slate-500">
               ID: {indicator.id.slice(0, 8)}
            </span>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <div className={cn(
            "px-4 py-2 rounded-xl text-xs font-black uppercase tracking-widest",
            indicator.status === 'completed' ? "bg-green-100 text-green-700" : "bg-blue-100 text-blue-700"
          )}>
            {indicator.status === 'completed' ? 'Đã hoàn thành' : 'Đang thực hiện'}
          </div>
          {isManager && (
            <Link 
              to={`/indicators/edit/${indicator.id}`}
              className="p-2 bg-white border border-slate-200 rounded-xl text-slate-600 hover:bg-slate-50 transition-all shadow-sm"
            >
              <Edit2 className="w-5 h-5" />
            </Link>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-6">
          <div className="bg-white p-8 rounded-3xl border border-slate-200 shadow-sm space-y-6">
            <section>
              <h3 className="text-sm font-black text-slate-400 uppercase tracking-widest mb-3">Nội dung chỉ tiêu</h3>
              <p className="text-lg text-slate-700 leading-relaxed font-medium">
                {indicator.content}
              </p>
            </section>

            <div className="h-px bg-slate-100" />

            <section className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div>
                <h3 className="text-sm font-black text-slate-400 uppercase tracking-widest mb-3">Mục tiêu cụ thể</h3>
                <div className="bg-blue-50 p-6 rounded-2xl border border-blue-100 flex items-start gap-4 h-full">
                  <Target className="w-10 h-10 text-blue-600 shrink-0" />
                  <div>
                    <p className="text-blue-900 font-bold font-mono text-xl leading-tight">{indicator.target}</p>
                    <p className="text-blue-600/60 text-xs mt-2 uppercase tracking-tight">Giá trị cần đạt trong kỳ</p>
                  </div>
                </div>
              </div>
              <div>
                <h3 className="text-sm font-black text-slate-400 uppercase tracking-widest mb-3">Người phụ trách</h3>
                <div className="bg-slate-50 p-6 rounded-2xl border border-slate-100 flex items-start gap-4 h-full">
                  <div className="w-12 h-12 rounded-full bg-white shadow-sm flex items-center justify-center text-slate-400">
                    <User className="w-6 h-6" />
                  </div>
                  <div>
                    <p className="text-slate-900 font-bold text-lg leading-snug">{assignee?.fullName || 'Chưa phân công'}</p>
                    <p className="text-slate-500 text-sm">{assignee?.position || 'N/A'}</p>
                    <p className="text-slate-500/60 text-xs mt-1 uppercase">Đơn vị: {unit?.name}</p>
                  </div>
                </div>
              </div>
            </section>
          </div>

          <div className="bg-white p-8 rounded-3xl border border-slate-200 shadow-sm space-y-6">
            <h3 className="flex items-center gap-2 font-black text-slate-800 text-sm uppercase tracking-widest">
              <Clock className="w-5 h-5 text-blue-500" /> Các mốc thời gian cập nhật
            </h3>
            <div className="space-y-4">
              {indicator.milestones?.length > 0 ? (
                indicator.milestones.map((m: any, idx: number) => {
                  const mDate = m.date.toDate ? m.date.toDate() : new Date(m.date);
                  const isFuture = mDate > new Date();
                  return (
                    <div key={idx} className="flex items-center gap-4 p-4 rounded-2xl bg-slate-50 border border-slate-100 group hover:border-blue-200 transition-all">
                      <div className={cn(
                        "w-12 h-12 rounded-xl flex flex-col items-center justify-center font-bold",
                        isFuture ? "bg-white text-slate-400" : "bg-blue-600 text-white"
                      )}>
                        <span className="text-[10px] leading-none uppercase">{mDate.toLocaleDateString('vi-VN', { month: 'short' })}</span>
                        <span className="text-lg leading-none">{mDate.getDate()}</span>
                      </div>
                      <div className="flex-1">
                        <p className="font-bold text-slate-700">{m.label}</p>
                        <p className="text-xs text-slate-500">{mDate.toLocaleDateString('vi-VN')}</p>
                      </div>
                      {m.isCompleted ? (
                        <CheckCircle2 className="w-6 h-6 text-green-500" />
                      ) : (
                        <div className="w-6 h-6 rounded-full border-2 border-slate-200" />
                      )}
                    </div>
                  );
                })
              ) : (
                <div className="text-center py-10 text-slate-400 italic text-sm">Chưa có mốc thời gian nào</div>
              )}
            </div>
          </div>

          <div className="bg-white p-8 rounded-3xl border border-slate-200 shadow-sm space-y-6">
            <h3 className="flex items-center gap-2 font-black text-slate-800 text-sm uppercase tracking-widest">
              <History className="w-5 h-5 text-blue-500" /> Nhật ký cập nhật
            </h3>
            <div className="space-y-4 max-h-[400px] overflow-y-auto pr-2 custom-scrollbar">
              {indicator.logs && indicator.logs.length > 0 ? (
                indicator.logs.slice().reverse().map((log: any, idx: number) => (
                  <div key={idx} className="relative pl-6 pb-6 last:pb-0">
                    <div className="absolute left-0 top-0 bottom-0 w-px bg-slate-100" />
                    <div className="absolute left-[-4px] top-1.5 w-2 h-2 rounded-full bg-blue-500 shadow-sm shadow-blue-200" />
                    <div className="bg-slate-50 p-4 rounded-2xl border border-slate-100 space-y-2">
                      <div className="flex justify-between items-start">
                        <p className="text-xs font-black text-blue-600 uppercase tracking-tighter">
                          Tiến độ: {log.progress}%
                        </p>
                        <div className="flex items-center gap-3">
                           <p className="text-[10px] text-slate-400 font-bold">
                             {log.timestamp?.toDate ? format(log.timestamp.toDate(), 'dd/MM/yyyy HH:mm') : 'Vừa xong'}
                           </p>
                           {canUpdate && (
                             <button 
                               onClick={() => handleEditLog(log)}
                               className="text-blue-600 hover:text-blue-700 text-[10px] font-black uppercase tracking-widest"
                             >
                               Sửa
                             </button>
                           )}
                        </div>
                      </div>
                      <p className="text-sm text-slate-700 font-medium">{log.comment || 'Không có nội dung diễn giải'}</p>
                      <div className="flex items-center gap-1.5 pt-1">
                        <div className="w-4 h-4 rounded-full bg-blue-100 flex items-center justify-center">
                          <User className="w-2 h-2 text-blue-600" />
                        </div>
                        <span className="text-[10px] font-bold text-slate-500 uppercase">{log.userName || 'Người dùng'}</span>
                      </div>
                    </div>
                  </div>
                ))
              ) : (
                <div className="text-center py-10 text-slate-400 italic text-sm">Chưa có nhật ký cập nhật nào</div>
              )}
            </div>
          </div>
        </div>

        <div className="space-y-6">
          <div className="bg-white p-8 rounded-3xl border border-slate-200 shadow-lg shadow-blue-50 space-y-6 sticky top-6">
            <div className="flex items-center justify-between">
              <h3 className="font-black text-slate-800 text-lg">Tiến độ hiện tại</h3>
              <TrendingUp className="text-blue-500 w-6 h-6" />
            </div>

            {isRevising && (
              <div className="p-3 bg-amber-50 rounded-2xl border border-amber-200 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-amber-700 text-[10px] font-black uppercase tracking-widest">
                  <RefreshCcw className="w-3 h-3 animate-spin" />
                  Chế độ hiệu chỉnh
                </div>
                <button 
                  onClick={() => {
                    setIsRevising(false);
                    setNewProgress(indicator?.progress || 0);
                    setUpdateComment('');
                  }}
                  className="text-amber-800 hover:underline text-[10px] font-bold"
                >
                  Hủy
                </button>
              </div>
            )}

            <div className="text-center py-6">
              <div className="relative inline-flex items-center justify-center">
                <svg className="w-40 h-40 transform -rotate-90">
                  <circle cx="80" cy="80" r="72" stroke="currentColor" strokeWidth="12" fill="transparent" className="text-slate-100" />
                  <circle cx="80" cy="80" r="72" stroke="currentColor" strokeWidth="12" fill="transparent" 
                    className="text-blue-600 transition-all duration-1000"
                    strokeDasharray={452.4}
                    strokeDashoffset={452.4 - (452.4 * indicator.progress) / 100}
                  />
                </svg>
                <div className="absolute flex flex-col items-center">
                  <span className="text-4xl font-black text-slate-800">{indicator.progress}%</span>
                  <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest mt-1">Hoàn thành</span>
                </div>
              </div>
            </div>

            <div className="space-y-4">
              <div className="flex justify-between items-end mb-1">
                <label className="text-sm font-bold text-slate-600">Điều chỉnh tiến độ (%)</label>
                <span className="text-xl font-black text-blue-600">{newProgress}%</span>
              </div>
              <input 
                type="range" min="0" max="100" step="1"
                disabled={!canUpdate}
                className="w-full h-3 bg-slate-100 rounded-lg appearance-none cursor-pointer accent-blue-600 disabled:opacity-50"
                value={newProgress}
                onChange={e => setNewProgress(parseInt(e.target.value))}
              />

              <div className="pt-2">
                <label className="block text-xs font-black text-slate-400 uppercase tracking-widest mb-2">Nội dung diễn giải</label>
                <textarea 
                  rows={2}
                  disabled={!canUpdate}
                  placeholder="Nhập nội dung cập nhật tiến độ..."
                  className="w-full px-4 py-3 border border-slate-200 rounded-xl focus:ring-2 focus:ring-blue-500 outline-none transition-all resize-none text-sm placeholder:text-slate-300 disabled:opacity-50"
                  value={updateComment}
                  onChange={e => setUpdateComment(e.target.value)}
                />
              </div>
              
              {canUpdate ? (
                <button 
                  onClick={handleUpdateProgress}
                  disabled={updating || (newProgress === indicator.progress && !updateComment)}
                  className="w-full bg-blue-600 text-white font-black py-4 rounded-2xl hover:bg-blue-700 active:scale-95 transition-all flex items-center justify-center gap-2 disabled:opacity-50 shadow-xl shadow-blue-100"
                >
                  <Save className="w-5 h-5" />
                  {updating ? 'ĐANG CẬP NHẬT...' : 'CẬP NHẬT TIẾN ĐỘ'}
                </button>
              ) : (
                <div className="p-4 bg-amber-50 rounded-2xl border border-amber-100 flex items-start gap-3 text-amber-700 text-xs font-medium">
                   <AlertCircle className="w-5 h-5 shrink-0" />
                   <p>Bạn không có quyền cập nhật tiến độ. Chỉ có Quản trị viên hoặc Người phụ trách được phép thực hiện.</p>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
