import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { 
  collection, 
  getDocs, 
  query,
  where
} from 'firebase/firestore';
import { db } from '../../lib/firebase';
import { useAuth } from '../../context/AuthContext';
import { Indicator, Unit } from '../../types';
import { Plus, Search, Target, Calendar, User, ArrowUpRight, Clock } from 'lucide-react';
import { cn } from '../../lib/utils';
import { motion, AnimatePresence } from 'motion/react';
import { 
  isAdmin, 
  isLeader, 
  isTaskGiver, 
  isReviewer,
  canViewIndicator 
} from '../../lib/permissions';

export default function IndicatorList() {
  const [indicators, setIndicators] = useState<Indicator[]>([]);
  const [units, setUnits] = useState<Unit[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const { profile } = useAuth();

  const [filterUnit, setFilterUnit] = useState('');
  const [searchTerm, setSearchTerm] = useState('');

  useEffect(() => {
    const fetchData = async () => {
      if (!profile) return;
      setLoading(true);
      setError(null);
      try {
        let indQuery;
        if (isAdmin(profile) || isLeader(profile)) {
          indQuery = query(collection(db, 'indicators'));
        } else {
          // Restricted users only see indicators assigned to them, created by them, or in their unit if reviewer
          const queries = [
            getDocs(query(collection(db, 'indicators'), where('assigneeId', '==', profile.uid))),
            getDocs(query(collection(db, 'indicators'), where('createdBy', '==', profile.uid)))
          ];
          
          if (profile.email) {
            queries.push(getDocs(query(collection(db, 'indicators'), where('assigneeEmail', '==', profile.email))));
          }
          
          if (isReviewer(profile) && profile.unitId) {
            queries.push(getDocs(query(collection(db, 'indicators'), where('unitId', '==', profile.unitId))));
          }

          indQuery = Promise.all(queries).then(results => {
            const map = new Map();
            results.forEach(snap => snap.docs.forEach(d => map.set(d.id, d)));
            return { docs: Array.from(map.values()) };
          });
        }

        const [indSnap, unitSnap] = await Promise.allSettled([
          typeof indQuery === 'function' || indQuery instanceof Promise ? indQuery : getDocs(indQuery),
          getDocs(collection(db, 'units'))
        ]);

        if (indSnap.status === 'fulfilled') {
          setIndicators((indSnap.value.docs as any[]).map(d => (d.data ? { id: d.id, ...d.data() } : d) as Indicator));
        } else {
          console.error("Indicators fetch failed:", indSnap.reason);
          setError("Không thể tải danh sách chỉ tiêu. Vui lòng kiểm tra quyền truy cập.");
        }

        if (unitSnap.status === 'fulfilled') {
          setUnits(unitSnap.value.docs.map(d => ({ id: d.id, ...d.data() } as Unit)));
        }
      } catch (err) {
        console.error(err);
        setError("Lỗi hệ thống khi tải dữ liệu.");
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, [profile]);

  const filteredIndicators = indicators.filter(ind => {
    if (filterUnit && ind.unitId !== filterUnit) return false;
    if (searchTerm && !ind.title.toLowerCase().includes(searchTerm.toLowerCase())) return false;
    return true;
  });

  return (
    <div className="space-y-8 pb-20">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-6">
        <div>
          <h1 className="text-3xl font-black text-slate-900 tracking-tight">Hệ thống Chỉ tiêu KPI</h1>
          <p className="text-slate-500 font-medium">Theo dõi và đánh giá hiệu quả thực hiện nhiệm vụ trọng tâm</p>
        </div>
        {(isAdmin(profile) || isLeader(profile) || isTaskGiver(profile)) && (
          <Link 
            to="/indicators/new"
            className="group flex items-center gap-2 bg-blue-600 text-white px-6 py-3 rounded-2xl hover:bg-blue-700 active:scale-95 transition-all shadow-xl shadow-blue-100 font-bold"
          >
            <Plus className="w-5 h-5 transition-transform group-hover:rotate-90" />
            THÊM CHỈ TIÊU MỚI
          </Link>
        )}
      </div>
      
      {error && (
        <div className="p-4 bg-red-50 border border-red-100 rounded-2xl flex items-center gap-3 text-red-700 font-medium">
          <Clock className="w-5 h-5 flex-shrink-0" />
          <p>{error}</p>
        </div>
      )}

      <div className="bg-white/80 backdrop-blur-md p-4 rounded-[2rem] shadow-sm border border-slate-200 flex flex-col md:flex-row gap-4 items-center">
        <div className="flex-1 w-full relative">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 w-5 h-5" />
          <input
            type="text"
            placeholder="Tìm kiếm chỉ tiêu theo tên..."
            className="w-full pl-12 pr-4 py-3 bg-slate-50/50 border border-slate-100 rounded-2xl outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white transition-all font-medium"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>
        <div className="flex flex-wrap gap-3 w-full md:w-auto">
          <select 
            className="flex-1 md:flex-none px-4 py-3 border border-slate-100 rounded-2xl outline-none focus:ring-2 focus:ring-blue-500 bg-slate-50/50 font-bold text-slate-600 text-sm"
            value={filterUnit}
            onChange={(e) => setFilterUnit(e.target.value)}
          >
            <option value="">TẤT CẢ ĐƠN VỊ</option>
            {units.map(u => <option key={u.id} value={u.id}>{u.name}</option>)}
          </select>
        </div>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {[1,2,3,4,5,6].map(i => (
            <div key={i} className="h-64 bg-slate-50 animate-pulse rounded-[2rem] border border-slate-100"></div>
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-8">
          <AnimatePresence>
            {filteredIndicators.map((ind, index) => {
              const unitObj = units.find(u => u.id === ind.unitId);
              const isCompleted = ind.progress >= 100;

              return (
                <motion.div
                  key={ind.id}
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.95 }}
                  transition={{ delay: index * 0.05 }}
                  className="group relative bg-white rounded-[2.5rem] p-7 border border-slate-200/60 shadow-sm hover:shadow-2xl hover:shadow-blue-50/50 transition-all duration-500 overflow-hidden"
                >
                  <div className="absolute top-0 right-0 p-4 opacity-0 group-hover:opacity-100 transition-all translate-x-2 group-hover:translate-x-0">
                     <div className="p-2 bg-blue-600 text-white rounded-full">
                        <ArrowUpRight className="w-5 h-5" />
                     </div>
                  </div>

                  <div className="flex items-start gap-4 mb-6">
                    <div className={cn(
                      "w-14 h-14 rounded-2xl flex items-center justify-center shrink-0 shadow-inner",
                      isCompleted ? "bg-emerald-50 text-emerald-600" : "bg-blue-50 text-blue-600"
                    )}>
                      <Target className="w-7 h-7" />
                    </div>
                    <div className="space-y-1">
                      <h3 className="text-lg font-black text-slate-800 leading-tight line-clamp-2 pr-4">{ind.title}</h3>
                      <p className="text-xs font-black text-slate-400 uppercase tracking-widest leading-none mt-1">
                        {unitObj?.name || 'Văn phòng'}
                      </p>
                    </div>
                  </div>

                  <div className="space-y-4">
                    <div className="flex justify-between items-end">
                       <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest italic">Mục tiêu: {ind.target}</span>
                       <div className="flex items-baseline gap-1">
                          <span className={cn(
                            "text-4xl font-black italic",
                            isCompleted ? "text-emerald-600" : "text-blue-600"
                          )}>{ind.progress}</span>
                          <span className="text-sm font-black opacity-30">%</span>
                       </div>
                    </div>
                    
                    <div className="relative w-full h-3 bg-slate-100 rounded-full overflow-hidden">
                      <motion.div 
                        initial={{ width: 0 }}
                        animate={{ width: `${ind.progress}%` }}
                        transition={{ duration: 1, ease: "easeOut" }}
                        className={cn(
                          "absolute inset-y-0 left-0 transition-colors",
                          isCompleted ? "bg-emerald-500 shadow-[0_0_15px_rgba(16,185,129,0.3)]" : "bg-blue-600 shadow-[0_0_15px_rgba(37,99,235,0.3)]"
                        )}
                      />
                    </div>
                  </div>

                  <div className="flex items-center gap-4 mt-8 pt-6 border-t border-slate-50">
                    <div className="flex -space-x-2">
                       {[1,2].map(i => (
                         <div key={i} className="w-8 h-8 rounded-full border-2 border-white bg-slate-200 flex items-center justify-center">
                            <User className="w-4 h-4 text-slate-400" />
                         </div>
                       ))}
                    </div>
                    <div className="flex-1">
                      <p className="text-[10px] font-black text-slate-400 leading-none">CẬP NHẬT GẦN NHẤT</p>
                      <p className="text-xs font-bold text-slate-600 mt-1 flex items-center gap-1">
                         <Calendar className="w-3 h-3" />
                         {ind.updatedAt ? new Date(ind.updatedAt.toDate()).toLocaleDateString('vi-VN') : 'Mới tạo'}
                      </p>
                    </div>
                    <Link 
                      to={`/indicators/${ind.id}`}
                      className="px-5 py-2.5 bg-slate-900 text-white rounded-xl text-xs font-black hover:bg-black transition-all shadow-lg shadow-slate-200"
                    >
                      XEM CHI TIẾT
                    </Link>
                  </div>
                </motion.div>
              );
            })}
          </AnimatePresence>
          
          {filteredIndicators.length === 0 && (
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="col-span-full text-center py-24 bg-white rounded-[3rem] border-2 border-dashed border-slate-100"
            >
               <div className="w-24 h-24 bg-slate-50 rounded-full flex items-center justify-center mx-auto mb-6 text-slate-200">
                  <Target className="w-12 h-12" />
               </div>
               <h3 className="text-xl font-black text-slate-800">Không tìm thấy chỉ tiêu</h3>
               <p className="text-slate-400 font-medium mt-2">Vui lòng điều chỉnh bộ lọc hoặc tìm kiếm nội dung khác</p>
            </motion.div>
          )}
        </div>
      )}
    </div>
  );
}
