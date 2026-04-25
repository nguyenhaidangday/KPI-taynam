import { UserProfile, UserRole } from '../types';

export const ROLES: Record<string, string> = {
  admin: "Quản trị viên",
  leader: "Lãnh đạo",
  taskGiver: "Người giao việc",
  reviewer: "Người thẩm định",
  officer: "Cán bộ"
};

export const isAdmin = (profile: UserProfile | null) => profile?.role === 'admin' && profile?.status === 'active';
export const isLeader = (profile: UserProfile | null) => profile?.role === 'leader' && profile?.status === 'active';
export const isTaskGiver = (profile: UserProfile | null) => profile?.role === 'taskGiver' && profile?.status === 'active';
export const isReviewer = (profile: UserProfile | null) => profile?.role === 'reviewer' && profile?.status === 'active';
export const isOfficer = (profile: UserProfile | null) => profile?.role === 'officer' && profile?.status === 'active';

// Higher privileged roles (Admin & Leader)
export const isManager = (profile: UserProfile | null) => 
  isAdmin(profile) || isLeader(profile);

// Role checks for specific actions
export const canViewAllTasks = (profile: UserProfile | null) => 
  isAdmin(profile) || isLeader(profile);

export const canCreateTask = (profile: UserProfile | null) => 
  isAdmin(profile) || isLeader(profile) || isTaskGiver(profile);

export const canCreateIndicator = (profile: UserProfile | null) => 
  isAdmin(profile) || isLeader(profile) || isTaskGiver(profile);

export const canViewIndicator = (profile: UserProfile | null) => 
  profile?.status === 'active';

export const canManageUsers = (profile: UserProfile | null) => 
  isAdmin(profile);

export const canManageSystem = (profile: UserProfile | null) => 
  isAdmin(profile);

export const canScoreTask = (profile: UserProfile | null) => 
  isAdmin(profile) || isLeader(profile) || isReviewer(profile) || isTaskGiver(profile);

export const canUpdateTask = (profile: UserProfile | null, task: any) => {
  if (!profile || !task) return false;
  // Admin & Leader can always update
  if (isAdmin(profile) || isLeader(profile)) return true;
  // Creator can update
  if (profile.uid === task.creatorId) return true;
  // Assignee can update
  if (profile.uid === task.assigneeId) return true;
  if (profile.email && task.assigneeEmail === profile.email) return true;
  return false;
};

export const canUpdateIndicator = (profile: UserProfile | null, indicator: any) => {
  if (!profile || !indicator) return false;
  // Admin & Leader can always update
  if (isAdmin(profile) || isLeader(profile)) return true;
  // Creator can update
  if (profile.uid === indicator.createdBy) return true;
  // Assignee can update
  if (profile.uid === indicator.assigneeId) return true;
  if (profile.email && indicator.assigneeEmail === profile.email) return true;
  return false;
};

export const isReviewerForThisTask = (profile: UserProfile | null, task: any) => 
  profile && task && profile.uid === task.reviewerId;

export const canApprove = (profile: UserProfile | null, task: any) => {
  if (!profile || !task) return false;
  return isAdmin(profile) || isLeader(profile) || profile.uid === task.creatorId || isReviewerForThisTask(profile, task);
};
