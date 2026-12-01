import React from 'react';
import {
  Award,
  BarChart3,
  BookMarked,
  BookOpen,
  CalendarDays,
  ClipboardCheck,
  Compass,
  FileSpreadsheet,
  FileText,
  Folder,
  FolderCheck,
  GraduationCap,
  Landmark,
  Layers,
  Library,
  Microscope,
  Presentation,
  ShieldCheck,
  Users,
  type LucideIcon,
} from 'lucide-react';

export interface IconOption {
  key: string;
  label: string;
  Icon: LucideIcon;
}

export const ACADEMIC_ICONS: IconOption[] = [
  { key: 'book-open', label: 'หลักสูตร', Icon: BookOpen },
  { key: 'file-text', label: 'แผนการสอน', Icon: FileText },
  { key: 'calendar-days', label: 'ตารางสอน', Icon: CalendarDays },
  { key: 'clipboard-check', label: 'วัดประเมินผล', Icon: ClipboardCheck },
  { key: 'folder-check', label: 'แฟ้มงาน', Icon: FolderCheck },
  { key: 'bar-chart-3', label: 'ผลสัมฤทธิ์', Icon: BarChart3 },
  { key: 'compass', label: 'นิเทศภายใน', Icon: Compass },
  { key: 'microscope', label: 'วิจัย/นวัตกรรม', Icon: Microscope },
  { key: 'users', label: 'ทะเบียนนักเรียน', Icon: Users },
  { key: 'graduation-cap', label: 'แนะแนว', Icon: GraduationCap },
  { key: 'shield-check', label: 'ประกันคุณภาพ', Icon: ShieldCheck },
  { key: 'award', label: 'ความเป็นเลิศ', Icon: Award },
  { key: 'library', label: 'ห้องสมุด', Icon: Library },
  { key: 'file-spreadsheet', label: 'ตารางข้อมูล', Icon: FileSpreadsheet },
  { key: 'presentation', label: 'งานนำเสนอ', Icon: Presentation },
  { key: 'book-marked', label: 'คู่มือ/ระเบียบ', Icon: BookMarked },
  { key: 'layers', label: 'คลังเอกสาร', Icon: Layers },
  { key: 'landmark', label: 'งานบริหาร', Icon: Landmark },
  { key: 'folder', label: 'โฟลเดอร์ทั่วไป', Icon: Folder },
];

const ICON_MAP = new Map<string, LucideIcon>(ACADEMIC_ICONS.map((opt) => [opt.key, opt.Icon]));

export function WorkIcon({
  name,
  className = 'w-5 h-5',
  strokeWidth = 1.65,
}: {
  name: string;
  className?: string;
  strokeWidth?: number;
}) {
  const Icon = ICON_MAP.get(name) || Folder;
  return <Icon className={className} strokeWidth={strokeWidth} />;
}

/**
 * Official School Emblem for Worakhun Upatham School (โรงเรียนวรคุณอุปถัมภ์).
 * Preserves the tall ceremonial crest proportions cleanly; on dark navy surfaces,
 * frames the crest in a crisp white archival seal for high visual contrast.
 */
export function SchoolCrest({
  logoUrl,
  shortName = 'ว.ค.อ.',
  size = 64,
  inverted = false,
}: {
  logoUrl?: string;
  shortName?: string;
  size?: number;
  inverted?: boolean;
}) {
  const base = (import.meta.env.BASE_URL || '/').replace(/\/$/, '');
  const raw = (logoUrl && logoUrl.trim()) || '/school-logo.png';
  const src = raw.startsWith('/') && !raw.startsWith('//') ? `${base}${raw}` : raw;

  if (inverted) {
    return (
      <div
        style={{ height: size, minWidth: Math.round(size * 0.88) }}
        className="flex shrink-0 items-center justify-center rounded-[6px] bg-white/95 px-2 py-1.5 shadow-sm ring-1 ring-white/30"
      >
        <img
          src={src}
          alt={`ตราสัญลักษณ์ ${shortName}`}
          className="h-full w-auto object-contain"
        />
      </div>
    );
  }

  return (
    <div
      style={{ height: size }}
      className="flex shrink-0 items-center justify-center"
    >
      <img
        src={src}
        alt={`ตราสัญลักษณ์ ${shortName}`}
        className="h-full w-auto object-contain drop-shadow-[0_2px_6px_rgba(10,30,68,0.12)]"
      />
    </div>
  );
}
