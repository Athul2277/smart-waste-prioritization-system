export type UserRole = 'citizen' | 'cleaner' | 'admin';

export interface AuthUser {
  id: number;
  email: string;
  role: UserRole;
  fullName?: string;
}

export interface ReportSummary {
  id: number;
  status: string;
  priorityLevel: string;
  detectedCategory?: string;
  cleanupLoad?: string;
  address?: string;
  createdAt: string;
}
