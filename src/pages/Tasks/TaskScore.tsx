import { useState, useEffect } from 'react';
import { collection, query, where, getDocs } from 'firebase/firestore';
import { db } from '../../lib/firebase';
import { useAuth } from '../../context/AuthContext';
import { Task, Period, UserProfile, TaskKPIResult } from '../../types';
import { Calculator, CheckCircle, TrendingUp, ShieldCheck, Star } from 'lucide-react';
import { cn } from '../../lib/utils';

export default function TaskScore() {
  const [results, setResults] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const { profile } = useAuth();

  const calculateScores = async () => {
    setLoading(true);
    try {
      const [taskSnap, userSnap] = await Promise.all([
        getDocs(collection(db, 'tasks')),
        getDocs(query(collection(db, 'users'), where('status', '==', 'active')))
      ]);
      
      const tasks = taskSnap.docs.map(d => ({ id: d.id, ...d.data() } as Task));
      const users = userSnap.docs.map(d => ({ uid: d.id, ...d.data() } as UserProfile));

      const calculated = users.map(user => {
        const userTasks = tasks.filter(t => t.assigneeId === user.uid);
        const total = userTasks.length;
        if (total === 0) return { user, total: 0, completed: 0, onTime: 0, quality: 0, score: 0, percentage: 0 };

        const completed = userTasks.filter(t => t.status === 'confirmed' || t.approvalCompleted).length;
        const onTime = userTasks.filter(t => t.approvalOnTime === true || (t.status === 'confirmed' && !('approvalOnTime' in t) && t.actualCompletionDate <= t.deadline)).length;
        const quality = userTasks.filter(t => t.approvalQuality === true || (t.status === 'confirmed' && !('approvalQuality' in t) && (t.confirmationResult === 'Đạt' || t.qualityAssessment === 'Đạt'))).length;

        const ratioCompleted = completed / total;
        const ratioOnTime = onTime / total;
        const ratioQuality = completed > 0 ? quality / completed : 0;

        // A. Quantity Score (max 15)
        let scoreQ = 0;
        if (ratioCompleted >= 1) scoreQ = 15;
        else if (ratioCompleted >= 0.95) scoreQ = 10;
        else if (ratioCompleted >= 0.9) scoreQ = 5;

        // B. Progress Score (max 15)
        let scoreP = 0;
        if (ratioOnTime >= 1) scoreP = 15;
        else if (ratioOnTime >= 0.95) scoreP = 10;
        else if (ratioOnTime >= 0.9) scoreP = 5;

        // C. Quality Score (max 30)
        let scoreC = 0;
        if (ratioQuality >= 0.95) scoreC = 30;
        else if (ratioQuality >= 0.9) scoreC = 25;
        else if (ratioQuality >= 0.8) scoreC = 20;
        else if (ratioQuality >= 0.75) scoreC = 15;
        else if (ratioQuality >= 0.7) scoreC = 10;

        const totalScore = scoreQ + scoreP + scoreC;

        return {
          user,
          total,
          completed,
          onTime,
          quality,
          ratioCompleted,
          ratioOnTime,
          ratioQuality,
          scoreQ,
          scoreP,
          scoreC,
          totalScore,
          percentage: (totalScore / 60) * 100
        };
      });

      setResults(calculated);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-2xl font-bold text-slate-800">Chấm điểm KPI Nhiệm vụ</h1>
          <p className="text-slate-500">Hệ thống tự động tổng hợp kết quả của cán bộ</p>
        </div>
        <div className="flex gap-4">
          <button 
            onClick={calculateScores}
            disabled={loading}
            className="flex items-center gap-2 bg-blue-600 text-white px-6 py-2 rounded-xl hover:bg-blue-700 transition-all shadow-lg font-bold disabled:opacity-50"
          >
            <Calculator className="w-5 h-5" />
            Tính điểm ngay
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6">
        {loading ? (
          <div className="flex justify-center py-20 bg-white rounded-2xl border border-slate-200">
             <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
          </div>
        ) : results.length > 0 ? (
          results.map((res, idx) => (
            <div key={idx} className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden">
              <div className="bg-slate-50 px-6 py-4 border-b border-slate-200 flex justify-between items-center">
                <div className="flex items-center gap-4">
                  <div className="w-10 h-10 rounded-full bg-blue-600 flex items-center justify-center text-white font-bold">
                    {res.user.fullName.charAt(0)}
                  </div>
                  <div>
                    <h3 className="font-bold text-slate-800">{res.user.fullName}</h3>
                    <p className="text-xs text-slate-500">{res.user.email}</p>
                  </div>
                </div>
                <div className="text-right">
                  <div className="text-3xl font-black text-blue-600">{res.percentage.toFixed(1)}%</div>
                  <div className="text-[10px] font-bold text-slate-400 uppercase tracking-widest leading-none">Kết quả KPI</div>
                </div>
              </div>

              <div className="p-6 grid grid-cols-1 md:grid-cols-4 gap-6">
                <div className="space-y-1">
                  <p className="text-xs font-bold text-slate-400 uppercase tracking-wider">Tổng quan</p>
                  <div className="space-y-3 pt-2">
                    <div className="flex justify-between items-center bg-slate-50 px-3 py-2 rounded-lg">
                      <span className="text-sm font-medium text-slate-600">Tổng nhiệm vụ:</span>
                      <span className="font-bold text-slate-800">{res.total}</span>
                    </div>
                    <div className="flex justify-between items-center bg-green-50 px-3 py-2 rounded-lg">
                      <span className="text-sm font-medium text-slate-600">Hoàn thành:</span>
                      <span className="font-bold text-green-700">{res.completed}</span>
                    </div>
                    <div className="flex justify-between items-center bg-blue-50 px-3 py-2 rounded-lg">
                      <span className="text-sm font-medium text-slate-600">Đúng hạn:</span>
                      <span className="font-bold text-blue-700">{res.onTime}</span>
                    </div>
                    <div className="flex justify-between items-center bg-purple-50 px-3 py-2 rounded-lg">
                      <span className="text-sm font-medium text-slate-600">Đạt chất lượng:</span>
                      <span className="font-bold text-purple-700">{res.quality}</span>
                    </div>
                  </div>
                </div>

                <div className="md:col-span-3">
                  <p className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-4">Chi tiết bảng điểm</p>
                  <table className="w-full border-collapse">
                    <thead>
                      <tr className="text-left text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                        <th className="pb-3 px-2">Tiêu chí đánh giá</th>
                        <th className="pb-3 px-2 text-center">Tỷ lệ (%)</th>
                        <th className="pb-3 px-2 text-center">Tối đa</th>
                        <th className="pb-3 px-2 text-center">Đạt được</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      <tr>
                        <td className="py-4 px-2">
                          <div className="flex items-center gap-2">
                            <div className="w-6 h-6 rounded bg-green-100 flex items-center justify-center text-green-600">
                              <Star className="w-3.5 h-3.5" />
                            </div>
                            <span className="text-sm font-semibold text-slate-700">Số lượng hoàn thành</span>
                          </div>
                        </td>
                        <td className="py-4 px-2 text-center text-sm font-bold text-slate-600">{(res.ratioCompleted * 100).toFixed(1)}%</td>
                        <td className="py-4 px-2 text-center text-sm font-bold text-slate-400">15</td>
                        <td className="py-4 px-2 text-center text-lg font-black text-slate-800">{res.scoreQ}</td>
                      </tr>
                      <tr>
                        <td className="py-4 px-2">
                          <div className="flex items-center gap-2">
                            <div className="w-6 h-6 rounded bg-blue-100 flex items-center justify-center text-blue-600">
                              <TrendingUp className="w-3.5 h-3.5" />
                            </div>
                            <span className="text-sm font-semibold text-slate-700">Bảo đảm tiến độ</span>
                          </div>
                        </td>
                        <td className="py-4 px-2 text-center text-sm font-bold text-slate-600">{(res.ratioOnTime * 100).toFixed(1)}%</td>
                        <td className="py-4 px-2 text-center text-sm font-bold text-slate-400">15</td>
                        <td className="py-4 px-2 text-center text-lg font-black text-slate-800">{res.scoreP}</td>
                      </tr>
                      <tr>
                        <td className="py-4 px-2">
                          <div className="flex items-center gap-2">
                            <div className="w-6 h-6 rounded bg-purple-100 flex items-center justify-center text-purple-600">
                              <ShieldCheck className="w-3.5 h-3.5" />
                            </div>
                            <span className="text-sm font-semibold text-slate-700">Bảo đảm chất lượng</span>
                          </div>
                        </td>
                        <td className="py-4 px-2 text-center text-sm font-bold text-slate-600">{(res.ratioQuality * 100).toFixed(1)}%</td>
                        <td className="py-4 px-2 text-center text-sm font-bold text-slate-400">30</td>
                        <td className="py-4 px-2 text-center text-lg font-black text-slate-800">{res.scoreC}</td>
                      </tr>
                      <tr className="bg-slate-50 font-bold">
                        <td className="py-4 px-4 rounded-l-xl text-slate-800 uppercase text-xs" colSpan={2}>Tổng điểm đạt được</td>
                        <td className="py-4 px-2 text-center text-slate-400">60</td>
                        <td className="py-4 px-2 text-center text-2xl font-black text-blue-600 rounded-r-xl">{res.totalScore}</td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          ))
        ) : (
          <div className="text-center py-20 bg-white rounded-2xl border-2 border-dashed border-slate-200">
            <Calculator className="w-12 h-12 text-slate-200 mx-auto mb-4" />
            <p className="text-slate-500">Vui lòng chọn kỳ và bấm tính điểm để xem kết quả</p>
          </div>
        )}
      </div>
    </div>
  );
}
