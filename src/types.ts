export interface PortalSettings {
  schoolName: string;
  schoolShortName: string;
  departmentName: string;
  departmentEn: string;
  affiliation: string;
  address: string;
  foundedYear: string;
  academicYear: string;
  heroTitle: string;
  heroSubtitle: string;
  announcementEnabled: boolean;
  announcementLabel: string;
  announcementText: string;
  logoUrl: string;
  headerBannerUrl: string;
}

export interface Category {
  id: string;
  code: string;
  name: string;
  description: string;
  iconImageUrl: string;
  order: number;
}

export interface WorkItem {
  id: string;
  code: string;
  title: string;
  description: string;
  categoryId: string;
  driveUrl: string;
  responsible: string;
  icon: string;
  iconImageUrl: string;
  coverImageUrl: string;
  featured: boolean;
  badge: string;
  isPublished: boolean;
  isSample?: boolean;
  clicks: number;
  order: number;
  updatedAt: string;
}

export interface CalendarEvent {
  id: string;
  title: string;
  eventDate: string;
  endDate: string | null;
  timeText: string;
  location: string;
  description: string;
  linkUrl: string;
  imageUrl: string;
  color: string;
  updatedAt: string;
}

export type UnitType = 'academic' | 'subject_group';

export interface UnitTask {
  id: string;
  unitId: string;
  memberId: string | null;
  title: string;
  description: string;
  driveUrl: string;
  iconImageUrl: string;
  order: number;
  updatedAt: string;
}

export interface UnitMember {
  id: string;
  unitId: string;
  fullName: string;
  position: string;
  photoUrl: string;
  hasLogin: boolean;
  order: number;
  updatedAt: string;
  tasks: UnitTask[];
}

export interface PortalUnit {
  id: string;
  unitType: UnitType;
  name: string;
  shortName: string;
  description: string;
  iconImageUrl: string;
  color: string;
  order: number;
  updatedAt: string;
  members: UnitMember[];
  tasks: UnitTask[];
}

export interface WorkSubmissionSetting {
  workItemId: string;
  enabled: boolean;
  deadline: string;
  note: string;
  targetDriveUrl?: string;
  updatedAt: string;
}

export interface DriveRelayAdminConfig {
  enabled: boolean;
  webAppUrl: string;
  sharedSecret: string;
  updatedAt: string;
}

export interface WorkSubmission {
  id: string;
  workItemId: string;
  workItemTitle: string;
  workItemCode?: string;
  memberId: string;
  teacherName: string;
  unitId: string;
  unitName: string;
  position?: string;
  folderPath: string;
  fileName: string;
  mimeType: string;
  fileSize: number;
  hasFile: boolean;
  externalUrl: string;
  driveFileUrl?: string;
  driveFolderUrl?: string;
  driveUploaded?: boolean;
  storageMode?: 'google_drive' | 'portal_server';
  note: string;
  submittedAt: string;
}

export interface UsageStats {
  todayPageViews: number;
  todayVisitors: number;
  totalPageViews: number;
  totalVisitors: number;
}

export interface PublicPortalData {
  settings: PortalSettings;
  categories: Category[];
  items: WorkItem[];
  calendarEvents: CalendarEvent[];
  units: PortalUnit[];
  usageStats: UsageStats;
  submissionSettings: Record<string, WorkSubmissionSetting>;
  driveRelayActive?: boolean;
  updatedAt: string;
}

export type AuthRole = 'admin' | 'teacher' | null;

export interface TeacherPortalData {
  settings: PortalSettings;
  unit: PortalUnit;
  member: UnitMember;
  groupTasks: UnitTask[];
  updatedAt: string;
}

export interface AdminPortalData extends PublicPortalData {
  teacherPins: Record<string, string>;
  authInfo: {
    username: string;
    isDefaultPassword: boolean;
  };
}
