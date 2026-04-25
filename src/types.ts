export type UserRole = "admin" | "leader" | "taskGiver" | "reviewer" | "officer";
export type UserStatus = "pending" | "active" | "rejected" | "locked";

export interface UserProfile {
  uid: string;
  fullName: string;
  email: string;
  unitId?: string;
  role: UserRole;
  status: UserStatus;
  position?: string;
  proposedRole?: UserRole;
  createdAt: any;
}

export interface Unit {
  id: string;
  name: string;
  level: number;
  parentId?: string;
  status: "active" | "inactive";
}

export interface Period {
  id: string;
  name: string;
  year: number;
  month?: number;
  quarter?: number;
  startDate: any;
  endDate: any;
  status: "open" | "locked";
}

export interface Domain {
  id: string;
  name: string;
  description?: string;
}

export interface UnitOfMeasure {
  id: string;
  name: string;
  description?: string;
}

export interface Milestone {
  date: any;
  label: string;
  isCompleted?: boolean;
}

export interface IndicatorLog {
  timestamp: any;
  progress: number;
  comment: string;
  userId: string;
}

export interface Indicator {
  id: string;
  title: string;
  content: string;
  target: string;
  type: string;
  domainId: string;
  unitId: string;
  assigneeId: string;
  assigneeEmail?: string;
  status: string;
  progress: number;
  milestones: Milestone[];
  logs?: IndicatorLog[];
  createdBy: string;
  createdAt: any;
  updatedAt?: any;
}

export type TaskStatus = "pending" | "in_progress" | "completed" | "overdue" | "awaiting_confirmation" | "confirmed" | "supplement_required" | "failed";

export interface TaskLog {
  timestamp: any;
  progress: number;
  comment: string;
  userId: string;
}

export interface Task {
  id: string;
  title: string;
  content: string;
  unitId: string;
  assigneeId: string;
  reviewerId?: string;
  assigneeName?: string;
  assigneeEmail?: string;
  creatorId: string;
  deadline: any;
  assignedDate: any;
  progress: number;
  actualCompletionDate?: any;
  status: TaskStatus;
  basis: string;
  resultRequired: string;
  milestones?: Milestone[];
  reportingMilestones?: string; // Kept for backward compatibility if needed, but will use milestones
  logs?: TaskLog[];
  evidence?: string;
  confirmationResult?: string;
  qualityAssessment?: string;
  confirmingUserId?: string;
  confirmedAt?: any;
  emailOnCreation?: boolean;
  emailOnMilestone?: boolean;
  selfCompleted?: boolean;
  selfOnTime?: boolean;
  selfQuality?: boolean;
  approvalCompleted?: boolean;
  approvalOnTime?: boolean;
  approvalQuality?: boolean;
  createdAt: any;
  updatedAt?: any;
}

export interface TaskKPIResult {
  userId: string;
  periodId: string;
  totalTasks: number;
  completedTasks: number;
  onTimeTasks: number;
  qualityTasks: number;
  scoreQuantity: number;
  scoreProgress: number;
  scoreQuality: number;
  totalScore: number;
  percentage: number;
}
