import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import Layout from './components/layout/Layout';
import Login from './pages/Auth/Login';
import CompleteProfile from './pages/Auth/CompleteProfile';
import Dashboard from './pages/Dashboard/Dashboard';
import IndicatorList from './pages/Indicators/IndicatorList';
import IndicatorDashboard from './pages/Indicators/IndicatorDashboard';
import TaskList from './pages/Tasks/TaskList';
import TaskDashboard from './pages/Tasks/TaskDashboard';
import TaskScore from './pages/Tasks/TaskScore';
import ApproveUsers from './pages/Admin/ApproveUsers';
import PeriodManager from './pages/Admin/PeriodManager';
import UnitManager from './pages/Admin/UnitManager';
import UserManager from './pages/Admin/UserManager';
import DomainManager from './pages/Admin/DomainManager';
import UnitOfMeasureManager from './pages/Admin/UnitOfMeasureManager';
import TaskForm from './pages/Tasks/TaskForm';
import TaskDetail from './pages/Tasks/TaskDetail';
import IndicatorDetail from './pages/Indicators/IndicatorDetail';
import IndicatorForm from './pages/Indicators/IndicatorForm';
import Profile from './pages/Auth/Profile';
import SystemMaintenance from './pages/Admin/SystemMaintenance.tsx';

// Placeholders for remaining pages
const AdminLogs = () => <div className="text-2xl font-bold">Nhật ký Hệ thống</div>;

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/login" element={<Login />} />
          <Route path="/complete-profile" element={<CompleteProfile />} />
          
          <Route element={<Layout />}>
            <Route path="/" element={<Dashboard />} />
            
            <Route path="/indicators" element={<IndicatorList />} />
            <Route path="/indicators/new" element={<IndicatorForm />} />
            <Route path="/indicators/edit/:id" element={<IndicatorForm />} />
            <Route path="/indicators/:id" element={<IndicatorDetail />} />
            <Route path="/indicators/dashboard" element={<IndicatorDashboard />} />
            
            <Route path="/tasks" element={<TaskList />} />
            <Route path="/tasks/new" element={<TaskForm />} />
            <Route path="/tasks/edit/:id" element={<TaskForm />} />
            <Route path="/tasks/:id" element={<TaskDetail />} />
            <Route path="/tasks/dashboard" element={<TaskDashboard />} />
            <Route path="/tasks/score" element={<TaskScore />} />
            
            <Route path="/admin/users" element={<UserManager />} />
            <Route path="/admin/approve" element={<ApproveUsers />} />
            <Route path="/admin/units" element={<UnitManager />} />
            <Route path="/admin/periods" element={<PeriodManager />} />
            <Route path="/admin/domains" element={<DomainManager />} />
            <Route path="/admin/uom" element={<UnitOfMeasureManager />} />
            <Route path="/admin/logs" element={<AdminLogs />} />
            <Route path="/admin/maintenance" element={<SystemMaintenance />} />
            
            <Route path="/profile" element={<Profile />} />
            
            <Route path="*" element={<Navigate to="/" replace />} />
          </Route>
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}
