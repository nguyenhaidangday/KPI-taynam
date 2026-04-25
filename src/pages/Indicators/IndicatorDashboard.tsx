import { useState, useEffect, useMemo } from 'react';
import { collection, getDocs, query, where } from 'firebase/firestore';
import { db } from '../../lib/firebase';
import { useAuth } from '../../context/AuthContext';
import { Indicator, Unit, Domain, Milestone } from '../../types';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Cell,
  Radar,
  RadarChart,
  PolarGrid,
  PolarAngleAxis,
  PolarRadiusAxis,
} from 'recharts';
import {
  Target,
  CheckCircle2,
  TrendingUp,
  AlertTriangle,
  Filter,
  ArrowRight,
  Search,
  Building2,
  Layers,
  LayoutGrid,
  FileText,
} from 'lucide-react';
import { cn } from '../../lib/utils';
import { motion, AnimatePresence } from 'motion/react';
import { Link } from 'react-router-dom';
import { isAdmin, isLeader, isReviewer } from '../../lib/permissions';

type FilterStat = 'all' | 'completed' | 'ongoing' | 'overdue';

export default function IndicatorDashboard() {
  const { profile } = useAuth();

  const [indicators, setIndicators] = useState<Indicator[]>([]);
  const [units, setUnits] = useState<Unit[]>([]);
  const [domains, setDomains] = useState<Domain[]>([]);

  const [filterUnit, setFilterUnit] = useState('');
  const [filterDomain, setFilterDomain] = useState('');
  const [filterStat, setFilterStat] = useState<FilterStat>('all');
  const [searchTerm, setSearchTerm] = useState('');

  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchData = async () => {
      if (!profile?.uid) {
        setLoading(false);
        return;
      }

      setLoading(true);

      try {
        const indicatorCol = collection(db, 'indicators');
        let indicatorDocs: any[] = [];

        if (isAdmin(profile) || isLeader(profile)) {
          const snap = await getDocs(indicatorCol);
          indicatorDocs = snap.docs;
        } else {
          const indicatorQueries = [
            // Quan trọng nhất: người được giao phải thấy chỉ tiêu
            getDocs(query(indicatorCol, where('assigneeId', '==', profile.uid))),

            // Người tạo chỉ tiêu cũng thấy
            getDocs(query(indicatorCol, where('createdBy', '==', profile.uid))),
          ];

          // Reviewer thấy chỉ tiêu thuộc đơn vị mình
          if (isReviewer(profile) && profile.unitId) {
            indicatorQueries.push(
              getDocs(query(indicatorCol, where('unitId', '==', profile.unitId)))
            );
          }

          // Email chỉ dùng như fallback, không để làm hỏng toàn bộ dashboard
          if (profile.email) {
            indicatorQueries.push(
              getDocs(query(indicatorCol, where('assigneeEmail', '==', profile.email)))
            );
          }

          const results = await Promise.allSettled(indicatorQueries);
          const map = new Map<string, any>();

          results.forEach((result) => {
            if (result.status === 'fulfilled') {
              result.value.docs.forEach((doc) => {
                map.set(doc.id, doc);
              });
            } else {
              console.error('Indicator query failed:', result.reason);
            }
          });

          indicatorDocs = Array.from(map.values());
        }

        const [unitSnap, domainSnap] = await Promise.all([
          getDocs(collection(db, 'units')),
          getDocs(collection(db, 'domains')),
        ]);

        setIndicators(
          indicatorDocs.map((doc) => ({
            id: doc.id,
            ...doc.data(),
          })) as Indicator[]
        );

        setUnits(
          unitSnap.docs.map((doc) => ({
            id: doc.id,
            ...doc.data(),
          })) as Unit[]
        );

        setDomains(
          domainSnap.docs.map((doc) => ({
            id: doc.id,
            ...doc.data(),
          })) as Domain[]
        );
      } catch (err) {
        console.error('Error fetching dashboard data:', err);
        setIndicators([]);
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, [profile]);

  const isOverdue = (milestones?: Milestone[]) => {
    if (!milestones || !Array.isArray(milestones)) return false;

    const now = new Date();

    return milestones.some((m: any) => {
      if (!m?.date) return false;

      const milestoneDate =
        typeof m.date.toDate === 'function'
          ? m.date.toDate()
          : new Date(m.date);

      return !m.isCompleted && milestoneDate < now;
    });
  };

  const filteredIndicators = useMemo(() => {
    return indicators.filter((indicator) => {
      const matchesUnit = !filterUnit || indicator.unitId === filterUnit;
      const matchesDomain = !filterDomain || indicator.domainId === filterDomain;

      const title = indicator.title || '';
      const matchesSearch =
        !searchTerm ||
        title.toLowerCase().includes(searchTerm.toLowerCase());

      let matchesStat = true;

      if (filterStat === 'completed') {
        matchesStat = Number(indicator.progress || 0) >= 100;
      } else if (filterStat === 'ongoing') {
        const progress = Number(indicator.progress || 0);
        matchesStat = progress > 0 && progress < 100;
      } else if (filterStat === 'overdue') {
        matchesStat = isOverdue(indicator.milestones);
      }

      return matchesUnit && matchesDomain && matchesSearch && matchesStat;
    });
  }, [indicators, filterUnit, filterDomain, filterStat, searchTerm]);

  const stats = useMemo(() => {
    return {
      total: indicators.length,
      completed: indicators.filter((i) => Number(i.progress || 0) >= 100).length,
      ongoing: indicators.filter((i) => {
        const progress = Number(i.progress || 0);
        return progress > 0 && progress < 100;
      }).length,
      overdue: indicators.filter((i) => isOverdue(i.milestones)).length,
    };
  }, [indicators]);

  const unitChartData = useMemo(() => {
    return units
      .map((unit) => {
        const unitIndicators = indicators.filter((i) => i.unitId === unit.id);

        return {
          name: unit.name,
          avgProgress:
            unitIndicators.length > 0
              ? Math.round(
                  unitIndicators.reduce(
                    (acc, curr) => acc + Number(curr.progress || 0),
                    0
                  ) / unitIndicators.length
                )
              : 0,
          count: unitIndicators.length,
        };
      })
      .filter((item) => item.count > 0)
      .sort((a, b) => b.avgProgress - a.avgProgress)
      .slice(0, 8);
  }, [indicators, units]);

  const domainChartData = useMemo(() => {
    return domains
      .map((domain) => {
        const domainIndicators = indicators.filter(
          (i) => i.domainId === domain.id
        );

        return {
          subject: domain.name,
          A:
            domainIndicators.length > 0
              ? Math.round(
                  domainIndicators.reduce(
                    (acc, curr) => acc + Number(curr.progress || 0),
                    0
                  ) / domainIndicators.length
                )
              : 0,
          fullMark: 100,
        };
      })
      .filter((item) => item.A > 0);
  }, [indicators, domains]);

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center h-[60vh]">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mb-4" />
        <p className="text-slate-500 font-bold animate-pulse">
          Đang tải dữ liệu dashboard...
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-10 pb-20">
      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-6">
        <div>
          <h1 className="text-3xl font-black text-slate-900 tracking-tight">
            Hệ thống Chỉ tiêu KPI
          </h1>
          <p className="text-slate-500 font-medium mt-1">
            Giám sát toàn diện tiến độ thực hiện mục tiêu chiến lược
          </p>
        </div>

        <button
          onClick={() => {
            setFilterUnit('');
            setFilterDomain('');
            setFilterStat('all');
            setSearchTerm('');
          }}
          className="px-4 py-3 bg-slate-100 text-slate-600 rounded-2xl font-bold text-sm hover:bg-slate-200 transition-all flex items-center gap-2"
        >
          <Filter className="w-4 h-4" />
          Làm mới
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
        <StatCard
          title="TỔNG CHỈ TIÊU"
          value={stats.total}
          icon={Target}
          color="slate"
          active={filterStat === 'all'}
          onClick={() => setFilterStat('all')}
        />

        <StatCard
          title="ĐÃ HOÀN THÀNH"
          value={stats.completed}
          icon={CheckCircle2}
          color="emerald"
          active={filterStat === 'completed'}
          onClick={() => setFilterStat('completed')}
        />

        <StatCard
          title="ĐANG THỰC HIỆN"
          value={stats.ongoing}
          icon={TrendingUp}
          color="blue"
          active={filterStat === 'ongoing'}
          onClick={() => setFilterStat('ongoing')}
        />

        <StatCard
          title="QUÁ HẠN BÁO CÁO"
          value={stats.overdue}
          icon={AlertTriangle}
          color="rose"
          active={filterStat === 'overdue'}
          onClick={() => setFilterStat('overdue')}
          animate
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        <div className="lg:col-span-1 bg-white p-8 rounded-[2.5rem] border border-slate-200 shadow-sm relative overflow-hidden group">
          <div className="absolute top-0 right-0 p-8 opacity-10 group-hover:scale-110 transition-transform">
            <Layers className="w-16 h-16 text-slate-400" />
          </div>

          <h3 className="text-lg font-black text-slate-800 mb-8 uppercase tracking-widest flex items-center gap-2 italic">
            <LayoutGrid className="w-5 h-5 text-blue-600" />
            Lĩnh vực trọng điểm
          </h3>

          <div className="h-[300px]" style={{ minWidth: 0, minHeight: 0 }}>
            {domainChartData.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <RadarChart
                  cx="50%"
                  cy="50%"
                  outerRadius="80%"
                  data={domainChartData}
                >
                  <PolarGrid stroke="#e2e8f0" />
                  <PolarAngleAxis
                    dataKey="subject"
                    tick={{
                      fill: '#64748b',
                      fontSize: 10,
                      fontWeight: 'bold',
                    }}
                  />
                  <PolarRadiusAxis angle={30} domain={[0, 100]} />
                  <Radar
                    name="Tiến độ"
                    dataKey="A"
                    stroke="#3b82f6"
                    fill="#3b82f6"
                    fillOpacity={0.6}
                  />
                  <Tooltip />
                </RadarChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-full flex items-center justify-center text-slate-400 italic">
                Không đủ dữ liệu so sánh
              </div>
            )}
          </div>
        </div>

        <div className="lg:col-span-2 bg-white p-8 rounded-[2.5rem] border border-slate-200 shadow-sm relative overflow-hidden group">
          <div className="absolute top-0 right-0 p-8 opacity-10 group-hover:rotate-12 transition-transform">
            <Building2 className="w-16 h-16 text-slate-400" />
          </div>

          <h3 className="text-lg font-black text-slate-800 uppercase tracking-widest flex items-center gap-2 italic mb-8">
            <TrendingUp className="w-5 h-5 text-emerald-500" />
            Xếp hạng đơn vị dẫn đầu
          </h3>

          <div className="h-[300px]" style={{ minWidth: 0, minHeight: 0 }}>
            {unitChartData.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={unitChartData}>
                  <CartesianGrid
                    strokeDasharray="3 3"
                    vertical={false}
                    stroke="#f1f5f9"
                  />
                  <XAxis
                    dataKey="name"
                    tick={{ fontSize: 10, fontWeight: 'bold' }}
                  />
                  <YAxis domain={[0, 100]} tick={{ fontSize: 10 }} />
                  <Tooltip
                    contentStyle={{
                      borderRadius: '16px',
                      border: 'none',
                      boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1)',
                    }}
                    cursor={{ fill: '#f8fafc' }}
                  />
                  <Bar
                    dataKey="avgProgress"
                    name="Tiến độ (%)"
                    radius={[4, 4, 0, 0]}
                  >
                    {unitChartData.map((entry, index) => (
                      <Cell
                        key={`cell-${index}`}
                        fill={index === 0 ? '#10b981' : '#3b82f6'}
                      />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-full flex items-center justify-center text-slate-400 italic">
                Không có dữ liệu đơn vị
              </div>
            )}
          </div>
        </div>
      </div>

      <div
        className="bg-white rounded-[3rem] border border-slate-200 shadow-sm overflow-hidden scroll-mt-6"
        id="indicator-explorer"
      >
        <div className="p-8 border-b border-slate-100 bg-slate-50/30 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div>
            <h3 className="text-xl font-black text-slate-800">
              {filterStat === 'all'
                ? 'Toàn bộ chỉ tiêu'
                : filterStat === 'completed'
                  ? 'Danh sách Hoàn thành'
                  : filterStat === 'ongoing'
                    ? 'Chỉ tiêu Đang thực hiện'
                    : 'Chỉ tiêu Quá hạn báo cáo'}
            </h3>

            <p className="text-slate-400 text-xs font-bold uppercase tracking-widest mt-1">
              Kết quả lọc: {filteredIndicators.length} chỉ tiêu
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
              <input
                type="text"
                placeholder="Tìm kiếm..."
                className="pl-9 pr-4 py-2 bg-white border border-slate-200 rounded-xl text-sm outline-none focus:ring-2 focus:ring-blue-500 w-full md:w-48"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
            </div>

            <select
              className="px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs font-bold outline-none cursor-pointer"
              value={filterUnit}
              onChange={(e) => setFilterUnit(e.target.value)}
            >
              <option value="">TẤT CẢ ĐƠN VỊ</option>
              {units.map((unit) => (
                <option key={unit.id} value={unit.id}>
                  {unit.name}
                </option>
              ))}
            </select>

            <select
              className="px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs font-bold outline-none cursor-pointer"
              value={filterDomain}
              onChange={(e) => setFilterDomain(e.target.value)}
            >
              <option value="">LĨNH VỰC</option>
              {domains.map((domain) => (
                <option key={domain.id} value={domain.id}>
                  {domain.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-100">
                <th className="px-8 py-4 text-[10px] font-black text-slate-400 uppercase tracking-widest">
                  Tên chỉ tiêu / Đơn vị
                </th>
                <th className="px-8 py-4 text-[10px] font-black text-slate-400 uppercase tracking-widest">
                  Mục tiêu
                </th>
                <th className="px-8 py-4 text-[10px] font-black text-slate-400 uppercase tracking-widest">
                  Tiến độ
                </th>
                <th className="px-8 py-4 text-[10px] font-black text-slate-400 uppercase tracking-widest text-right">
                  Hành động
                </th>
              </tr>
            </thead>

            <tbody className="divide-y divide-slate-50">
              <AnimatePresence mode="popLayout">
                {filteredIndicators.map((indicator, index) => {
                  const unit = units.find((u) => u.id === indicator.unitId);
                  const overdue = isOverdue(indicator.milestones);
                  const progress = Number(indicator.progress || 0);

                  return (
                    <motion.tr
                      key={indicator.id}
                      initial={{ opacity: 0, x: -10 }}
                      animate={{ opacity: 1, x: 0 }}
                      exit={{ opacity: 0, x: 10 }}
                      transition={{ delay: Math.min(index * 0.03, 0.5) }}
                      className="hover:bg-slate-50/80 transition-colors group"
                    >
                      <td className="px-8 py-5">
                        <div className="flex items-center gap-3">
                          <div
                            className={cn(
                              'w-10 h-10 rounded-xl flex items-center justify-center shrink-0',
                              overdue
                                ? 'bg-rose-50 text-rose-600'
                                : 'bg-blue-50 text-blue-600'
                            )}
                          >
                            <Target className="w-5 h-5" />
                          </div>

                          <div>
                            <p className="font-bold text-slate-800 line-clamp-1">
                              {indicator.title}
                            </p>

                            <div className="flex items-center gap-2 mt-0.5">
                              <span className="text-[10px] font-black text-slate-400 uppercase">
                                {unit?.name || 'Chưa có đơn vị'}
                              </span>

                              {overdue && (
                                <span className="flex items-center gap-1 text-[9px] font-black text-rose-600 bg-rose-50 px-1.5 py-0.5 rounded uppercase">
                                  <AlertTriangle className="w-2.5 h-2.5" />
                                  Quá hạn
                                </span>
                              )}
                            </div>
                          </div>
                        </div>
                      </td>

                      <td className="px-8 py-5">
                        <span className="text-xs font-bold text-slate-600 italic">
                          "{indicator.target}"
                        </span>
                      </td>

                      <td className="px-8 py-5">
                        <div className="flex items-center gap-3">
                          <div className="flex-1 w-24 h-1.5 bg-slate-100 rounded-full overflow-hidden">
                            <div
                              className={cn(
                                'h-full transition-all duration-700',
                                progress >= 100
                                  ? 'bg-emerald-500'
                                  : 'bg-blue-600'
                              )}
                              style={{ width: `${Math.min(progress, 100)}%` }}
                            />
                          </div>

                          <span className="text-sm font-black text-slate-800 pr-2">
                            {progress}%
                          </span>
                        </div>
                      </td>

                      <td className="px-8 py-5 text-right">
                        <Link
                          to={`/indicators/${indicator.id}`}
                          className="inline-flex items-center gap-1.5 text-blue-600 font-black text-xs hover:bg-blue-50 px-4 py-2 rounded-xl transition-all"
                        >
                          XEM CHI TIẾT
                          <ArrowRight className="w-3 h-3 group-hover:translate-x-1 transition-transform" />
                        </Link>
                      </td>
                    </motion.tr>
                  );
                })}
              </AnimatePresence>
            </tbody>
          </table>

          {filteredIndicators.length === 0 && (
            <div className="text-center py-20">
              <FileText className="w-16 h-16 text-slate-100 mx-auto mb-4" />
              <p className="text-slate-400 font-bold italic">
                Không có chỉ tiêu nào thỏa mãn điều kiện lọc
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

interface StatCardProps {
  title: string;
  value: number;
  icon: any;
  color: 'blue' | 'emerald' | 'rose' | 'slate';
  active?: boolean;
  onClick: () => void;
  animate?: boolean;
}

function StatCard({
  title,
  value,
  icon: Icon,
  color,
  active,
  onClick,
  animate,
}: StatCardProps) {
  const themes = {
    blue: {
      bg: active ? 'bg-blue-600' : 'bg-white',
      text: active ? 'text-white' : 'text-slate-800',
      iconBg: active ? 'bg-white/20' : 'bg-blue-50',
      iconColor: active ? 'text-white' : 'text-blue-600',
      border: active ? 'border-blue-700' : 'border-slate-200',
      accent: 'bg-blue-500',
    },
    emerald: {
      bg: active ? 'bg-emerald-600' : 'bg-white',
      text: active ? 'text-white' : 'text-slate-800',
      iconBg: active ? 'bg-white/20' : 'bg-emerald-50',
      iconColor: active ? 'text-white' : 'text-emerald-600',
      border: active ? 'border-emerald-700' : 'border-slate-200',
      accent: 'bg-emerald-500',
    },
    rose: {
      bg: active ? 'bg-rose-600' : 'bg-white',
      text: active ? 'text-white' : 'text-slate-800',
      iconBg: active ? 'bg-white/20' : 'bg-rose-50',
      iconColor: active ? 'text-white' : 'text-rose-600',
      border: active ? 'border-rose-700' : 'border-slate-200',
      accent: 'bg-rose-500',
    },
    slate: {
      bg: active ? 'bg-slate-800' : 'bg-white',
      text: active ? 'text-white' : 'text-slate-800',
      iconBg: active ? 'bg-white/20' : 'bg-slate-100',
      iconColor: active ? 'text-white' : 'text-slate-600',
      border: active ? 'border-slate-900' : 'border-slate-200',
      accent: 'bg-slate-700',
    },
  };

  const theme = themes[color];

  return (
    <motion.button
      whileHover={{ y: -4, scale: 1.02 }}
      whileTap={{ scale: 0.98 }}
      onClick={onClick}
      className={cn(
        'relative p-6 rounded-[2.5rem] border-2 shadow-sm text-left transition-all duration-300 group overflow-hidden',
        theme.bg,
        theme.border
      )}
    >
      <div
        className={cn(
          'absolute -right-4 -bottom-4 w-24 h-24 rounded-full opacity-10 group-hover:scale-150 transition-transform duration-500',
          theme.accent
        )}
      />

      <div className="flex justify-between items-start relative z-10">
        <div
          className={cn(
            'w-14 h-14 rounded-2xl flex items-center justify-center transition-colors duration-300 shadow-inner',
            theme.iconBg
          )}
        >
          <Icon
            className={cn(
              'w-7 h-7',
              theme.iconColor,
              animate && value > 0 && 'animate-bounce'
            )}
          />
        </div>

        <div className="text-right">
          <p className={cn('text-4xl font-black italic', theme.text)}>
            {value}
          </p>
          <p
            className={cn(
              'text-[10px] font-black uppercase tracking-widest mt-1 opacity-60',
              theme.text
            )}
          >
            {title}
          </p>
        </div>
      </div>

      {active && (
        <motion.div
          layoutId="activeFilter"
          className="absolute bottom-2 left-1/2 -translate-x-1/2 w-8 h-1 bg-white/40 rounded-full"
        />
      )}
    </motion.button>
  );
}