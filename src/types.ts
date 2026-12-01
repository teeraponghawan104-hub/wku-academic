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
}

export interface Category {
  id: string;
  code: string;
  name: string;
  description: string;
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
  featured: boolean;
  badge: string;
  isPublished: boolean;
  isSample?: boolean;
  clicks: number;
  order: number;
  updatedAt: string;
}

export interface PublicPortalData {
  settings: PortalSettings;
  categories: Category[];
  items: WorkItem[];
  updatedAt: string;
}

export interface AdminPortalData extends PublicPortalData {
  authInfo: {
    username: string;
    isDefaultPassword: boolean;
  };
}
