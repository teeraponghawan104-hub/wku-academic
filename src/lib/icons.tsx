import React from 'react';

export interface IconOption {
  key: string;
  label: string;
}

export const ACADEMIC_ICONS: IconOption[] = [
  { key: 'book-open', label: 'หลักสูตร' },
  { key: 'file-text', label: 'แผนการสอน' },
  { key: 'calendar-days', label: 'ตารางสอน' },
  { key: 'clipboard-check', label: 'วัดประเมินผล' },
  { key: 'folder-check', label: 'แฟ้มงาน' },
  { key: 'bar-chart-3', label: 'ผลสัมฤทธิ์' },
  { key: 'compass', label: 'นิเทศภายใน' },
  { key: 'microscope', label: 'วิจัย/นวัตกรรม' },
  { key: 'users', label: 'ทะเบียนนักเรียน' },
  { key: 'graduation-cap', label: 'แนะแนว' },
  { key: 'shield-check', label: 'ประกันคุณภาพ' },
  { key: 'award', label: 'ความเป็นเลิศ' },
  { key: 'library', label: 'ห้องสมุด' },
  { key: 'file-spreadsheet', label: 'ตารางข้อมูล' },
  { key: 'presentation', label: 'งานนำเสนอ' },
  { key: 'book-marked', label: 'คู่มือ/ระเบียบ' },
  { key: 'layers', label: 'คลังเอกสาร' },
  { key: 'landmark', label: 'งานบริหาร' },
  { key: 'folder', label: 'โฟลเดอร์ทั่วไป' },
];

function SvgIconFrame({
  className = 'h-6 w-6',
  children,
}: {
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <svg
      viewBox="0 0 40 40"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={`shrink-0 ${className}`}
      aria-hidden="true"
    >
      {children}
    </svg>
  );
}

/**
 * Hand-crafted full-color illustrated vector icons for Thai Academic Affairs.
 * No emojis, no sterile wireframe strokes — crisp layered illustrations with transparent background.
 */
export function WorkIcon({
  name,
  className = 'h-6 w-6',
}: {
  name: string;
  className?: string;
  strokeWidth?: number;
}) {
  switch (name) {
    case 'book-open':
      return (
        <SvgIconFrame className={className}>
          {/* Open curriculum book with royal navy cover, cream pages & gold ribbon */}
          <path d="M5 11.5C5 9.8 6.4 8.5 8 8.5H19V31H8C6.4 31 5 29.7 5 28V11.5Z" fill="#1D4ED8" />
          <path d="M35 11.5C35 9.8 33.6 8.5 32 8.5H21V31H32C33.6 31 35 29.7 35 28V11.5Z" fill="#1E40AF" />
          <path d="M7.5 11C7.5 10.2 8.2 9.5 9 9.5H18.5C19.3 9.5 20 10.2 20 11V29.5H9C8.2 29.5 7.5 28.8 7.5 28V11Z" fill="#FFFDF7" />
          <path d="M32.5 11C32.5 10.2 31.8 9.5 31 9.5H21.5C20.7 9.5 20 10.2 20 11V29.5H31C31.8 29.5 32.5 28.8 32.5 28V11Z" fill="#F1F5F9" />
          <rect x="19.3" y="9.5" width="1.4" height="20.5" fill="#CBD5E1" />
          <rect x="10.5" y="13.5" width="6.5" height="1.8" rx="0.9" fill="#3B82F6" />
          <rect x="10.5" y="17.2" width="6.5" height="1.5" rx="0.75" fill="#94A3B8" />
          <rect x="10.5" y="20.5" width="5" height="1.5" rx="0.75" fill="#94A3B8" />
          <rect x="23" y="13.5" width="6.5" height="1.8" rx="0.9" fill="#3B82F6" />
          <rect x="23" y="17.2" width="6.5" height="1.5" rx="0.75" fill="#94A3B8" />
          <rect x="23" y="20.5" width="5" height="1.5" rx="0.75" fill="#94A3B8" />
          <path d="M26 8.5H30V18.5L28 16.8L26 18.5V8.5Z" fill="#F59E0B" />
        </SvgIconFrame>
      );

    case 'file-text':
      return (
        <SvgIconFrame className={className}>
          {/* Lesson plan sheet with blue header & golden pencil */}
          <rect x="7" y="5" width="21" height="29" rx="3" fill="#FFFDF7" stroke="#CBD5E1" strokeWidth="1.2" />
          <path d="M7 8C7 6.3 8.3 5 10 5H25C26.7 5 28 6.3 28 8V11.5H7V8Z" fill="#2563EB" />
          <rect x="10.5" y="15" width="13" height="2" rx="1" fill="#64748B" />
          <rect x="10.5" y="19.5" width="11" height="1.8" rx="0.9" fill="#94A3B8" />
          <rect x="10.5" y="23.5" width="13" height="1.8" rx="0.9" fill="#94A3B8" />
          <rect x="10.5" y="27.5" width="8" height="1.8" rx="0.9" fill="#94A3B8" />
          {/* Tilted pencil */}
          <g transform="rotate(35 28 24)">
            <rect x="26" y="13" width="4.8" height="17" rx="1" fill="#F59E0B" />
            <rect x="26" y="13" width="4.8" height="3.2" rx="1" fill="#EF4444" />
            <rect x="26" y="15.8" width="4.8" height="1.4" fill="#E2E8F0" />
            <path d="M26 30H30.8L28.4 34.5L26 30Z" fill="#FDE68A" />
            <path d="M27.6 33L28.4 34.5L29.2 33H27.6Z" fill="#1E293B" />
          </g>
        </SvgIconFrame>
      );

    case 'calendar-days':
      return (
        <SvgIconFrame className={className}>
          {/* School timetable calendar with crimson header & color blocks */}
          <rect x="5" y="8" width="30" height="26" rx="4" fill="#FFFDF7" stroke="#CBD5E1" strokeWidth="1.2" />
          <path d="M5 12C5 9.8 6.8 8 9 8H31C33.2 8 35 9.8 35 12V16H5V12Z" fill="#DC2626" />
          <rect x="11.5" y="5" width="3.2" height="6.5" rx="1.6" fill="#1E3A8A" />
          <rect x="25.3" y="5" width="3.2" height="6.5" rx="1.6" fill="#1E3A8A" />
          <rect x="9" y="19.5" width="5.5" height="4.5" rx="1.2" fill="#3B82F6" />
          <rect x="17.2" y="19.5" width="5.5" height="4.5" rx="1.2" fill="#10B981" />
          <rect x="25.5" y="19.5" width="5.5" height="4.5" rx="1.2" fill="#F59E0B" />
          <rect x="9" y="26.2" width="5.5" height="4.5" rx="1.2" fill="#E2E8F0" />
          <rect x="17.2" y="26.2" width="5.5" height="4.5" rx="1.2" fill="#F97316" />
          <rect x="25.5" y="26.2" width="5.5" height="4.5" rx="1.2" fill="#E2E8F0" />
        </SvgIconFrame>
      );

    case 'clipboard-check':
      return (
        <SvgIconFrame className={className}>
          {/* Evaluation clipboard with wood board, paper & emerald check seal */}
          <rect x="7" y="7" width="24" height="29" rx="3.5" fill="#B45309" />
          <rect x="10" y="10.5" width="18" height="22.5" rx="1.5" fill="#FFFDF7" />
          <rect x="14" y="4.5" width="10" height="5" rx="2" fill="#64748B" />
          <circle cx="19" cy="6.8" r="1.1" fill="#F8FAFC" />
          <rect x="12.5" y="14.5" width="11" height="1.8" rx="0.9" fill="#94A3B8" />
          <rect x="12.5" y="18.5" width="9" height="1.8" rx="0.9" fill="#94A3B8" />
          <rect x="12.5" y="22.5" width="8" height="1.8" rx="0.9" fill="#94A3B8" />
          <circle cx="29" cy="28" r="7" fill="#16A34A" stroke="#FFFFFF" strokeWidth="1.6" />
          <path d="M26 28.2L28.1 30.3L32.3 25.8" stroke="#FFFFFF" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
        </SvgIconFrame>
      );

    case 'folder-check':
      return (
        <SvgIconFrame className={className}>
          {/* Golden archive folder with white sheet & verified green seal */}
          <path d="M5 11.5C5 9.8 6.3 8.5 8 8.5H15.5L18.5 12H32C33.7 12 35 13.3 35 15V30C35 31.7 33.7 33 32 33H8C6.3 33 5 31.7 5 30V11.5Z" fill="#D97706" />
          <rect x="9" y="13.5" width="22" height="14" rx="1.5" fill="#FFFDF7" />
          <path d="M5 16.5C5 15.4 5.9 14.5 7 14.5H33C34.1 14.5 35 15.4 35 16.5V30C35 31.7 33.7 33 32 33H8C6.3 33 5 31.7 5 30V16.5Z" fill="#F59E0B" />
          <circle cx="29.5" cy="28.5" r="6.5" fill="#16A34A" stroke="#FFFFFF" strokeWidth="1.5" />
          <path d="M26.7 28.6L28.6 30.5L32.4 26.5" stroke="#FFFFFF" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" />
        </SvgIconFrame>
      );

    case 'bar-chart-3':
      return (
        <SvgIconFrame className={className}>
          {/* Academic achievement bar chart & rising gold arrow */}
          <rect x="5" y="6" width="30" height="28" rx="4" fill="#FFFDF7" stroke="#CBD5E1" strokeWidth="1.2" />
          <rect x="9.5" y="22" width="4.8" height="8" rx="1.2" fill="#3B82F6" />
          <rect x="17.5" y="16.5" width="4.8" height="13.5" rx="1.2" fill="#10B981" />
          <rect x="25.5" y="11" width="4.8" height="19" rx="1.2" fill="#F59E0B" />
          <path d="M9.5 16L17.5 12.5L26 8.5" stroke="#DC2626" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M23.5 8.2H26.8V11.4" stroke="#DC2626" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        </SvgIconFrame>
      );

    case 'compass':
      return (
        <SvgIconFrame className={className}>
          {/* Brass supervision compass */}
          <circle cx="20" cy="20" r="15" fill="#D97706" />
          <circle cx="20" cy="20" r="12.2" fill="#FFFDF7" />
          <circle cx="20" cy="20" r="10.2" stroke="#CBD5E1" strokeWidth="1" strokeDasharray="2 2" />
          <path d="M25.5 14.5L21.8 21.8L14.5 25.5L18.2 18.2L25.5 14.5Z" fill="#1D4ED8" />
          <path d="M25.5 14.5L21.8 21.8L18.2 18.2L25.5 14.5Z" fill="#EF4444" />
          <circle cx="20" cy="20" r="2.2" fill="#F59E0B" stroke="#FFFFFF" strokeWidth="1" />
        </SvgIconFrame>
      );

    case 'microscope':
      return (
        <SvgIconFrame className={className}>
          {/* Classroom research microscope */}
          <rect x="9" y="31" width="22" height="4" rx="2" fill="#1E3A8A" />
          <path d="M24 14C28.5 15.5 31 19.5 30 24.5C29.2 28.2 26.2 31 22 31" stroke="#3B82F6" strokeWidth="3.6" strokeLinecap="round" />
          <rect x="13" y="24.5" width="12" height="2.6" rx="1.2" fill="#0EA5E9" />
          <g transform="rotate(-24 18 15)">
            <rect x="15" y="7" width="6" height="15" rx="2" fill="#2563EB" />
            <rect x="16" y="4.5" width="4" height="3.2" rx="1" fill="#F59E0B" />
            <rect x="15.8" y="21" width="4.4" height="2.8" rx="0.8" fill="#64748B" />
          </g>
          <circle cx="26.5" cy="18.5" r="2.6" fill="#F59E0B" stroke="#FFFFFF" strokeWidth="1" />
        </SvgIconFrame>
      );

    case 'users':
      return (
        <SvgIconFrame className={className}>
          {/* Student registry badge & teacher/student figures */}
          <circle cx="26.5" cy="14" r="4.5" fill="#FDBA74" />
          <path d="M20.5 29C20.5 24.5 23.2 21.5 27 21.5C30.8 21.5 33.5 24.5 33.5 29V31.5H20.5V29Z" fill="#0EA5E9" />
          <circle cx="15" cy="13" r="5.5" fill="#FED7AA" />
          <path d="M10.5 11.5C11 8.2 13.5 7 15.5 7C18 7 19.8 8.5 20 11.5C18.5 10.2 13 10 10.5 11.5Z" fill="#1E293B" />
          <path d="M6.5 31C6.5 25.5 10.2 21.8 15 21.8C19.8 21.8 23.5 25.5 23.5 31V33H6.5V31Z" fill="#1D4ED8" />
          <path d="M12.5 22L15 26L17.5 22" fill="#FFFFFF" />
        </SvgIconFrame>
      );

    case 'graduation-cap':
      return (
        <SvgIconFrame className={className}>
          {/* Graduation cap & gold tassel */}
          <path d="M11 20V27.5C11 29.8 15 32 20 32C25 32 29 29.8 29 27.5V20H11Z" fill="#1E3A8A" />
          <path d="M20 8L36 15.8L20 23.5L4 15.8L20 8Z" fill="#2563EB" stroke="#1E3A8A" strokeWidth="1" />
          <path d="M20 15.8L31.5 20.5V28.5" stroke="#F59E0B" strokeWidth="2.2" strokeLinecap="round" />
          <circle cx="31.5" cy="29.5" r="2.2" fill="#F59E0B" />
          <circle cx="20" cy="15.8" r="1.8" fill="#FDE047" />
        </SvgIconFrame>
      );

    case 'shield-check':
      return (
        <SvgIconFrame className={className}>
          {/* Quality Assurance royal-blue & gold crest shield */}
          <path d="M20 4.5L32.5 9.5V19.5C32.5 27.2 27 33.2 20 35.8C13 33.2 7.5 27.2 7.5 19.5V9.5L20 4.5Z" fill="#F59E0B" />
          <path d="M20 7.2L30 11.2V19.5C30 25.8 25.6 30.8 20 33C14.4 30.8 10 25.8 10 19.5V11.2L20 7.2Z" fill="#1D4ED8" />
          <path d="M15.2 20.2L18.6 23.6L25.5 16.2" stroke="#FDE047" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
        </SvgIconFrame>
      );

    case 'award':
      return (
        <SvgIconFrame className={className}>
          {/* Gold excellence medal with royal ribbons */}
          <path d="M14 23L10.5 35.5L16.5 32.5L20 35.5V24H14Z" fill="#1D4ED8" />
          <path d="M26 23L29.5 35.5L23.5 32.5L20 35.5V24H26Z" fill="#DC2626" />
          <circle cx="20" cy="16" r="10.5" fill="#F59E0B" stroke="#FEF08A" strokeWidth="1.5" />
          <circle cx="20" cy="16" r="7.5" fill="#FBBF24" />
          <path d="M20 10.8L21.5 14L25 14.4L22.4 16.8L23.1 20.3L20 18.6L16.9 20.3L17.6 16.8L15 14.4L18.5 14L20 10.8Z" fill="#FFFDF7" />
        </SvgIconFrame>
      );

    case 'library':
      return (
        <SvgIconFrame className={className}>
          {/* Colorful stacked library books */}
          <rect x="6" y="8" width="7.5" height="25" rx="1.6" fill="#2563EB" />
          <rect x="6" y="12" width="7.5" height="2.2" fill="#93C5FD" />
          <rect x="14.5" y="11" width="7.5" height="22" rx="1.6" fill="#16A34A" />
          <rect x="14.5" y="15" width="7.5" height="2.2" fill="#86EFAC" />
          <g transform="rotate(-11 28 22)">
            <rect x="24" y="9" width="7.5" height="24" rx="1.6" fill="#DC2626" />
            <rect x="24" y="13.5" width="7.5" height="2.2" fill="#FDE047" />
          </g>
          <rect x="4.5" y="33" width="31" height="2.6" rx="1.3" fill="#78350F" />
        </SvgIconFrame>
      );

    case 'file-spreadsheet':
      return (
        <SvgIconFrame className={className}>
          {/* Emerald data spreadsheet */}
          <rect x="7" y="5" width="26" height="30" rx="3.5" fill="#FFFDF7" stroke="#CBD5E1" strokeWidth="1.2" />
          <path d="M7 8.5C7 6.6 8.6 5 10.5 5H29.5C31.4 5 33 6.6 33 8.5V13H7V8.5Z" fill="#15803D" />
          <rect x="10.5" y="16" width="8.5" height="4" rx="0.8" fill="#BBF7D0" />
          <rect x="21" y="16" width="8.5" height="4" rx="0.8" fill="#DCFCE7" />
          <rect x="10.5" y="22" width="8.5" height="4" rx="0.8" fill="#E2E8F0" />
          <rect x="21" y="22" width="8.5" height="4" rx="0.8" fill="#DCFCE7" />
          <rect x="10.5" y="28" width="8.5" height="4" rx="0.8" fill="#E2E8F0" />
          <rect x="21" y="28" width="8.5" height="4" rx="0.8" fill="#BBF7D0" />
        </SvgIconFrame>
      );

    case 'presentation':
      return (
        <SvgIconFrame className={className}>
          {/* Easel presentation board */}
          <path d="M20 26V34M13 34L20 27L27 34" stroke="#64748B" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
          <rect x="5" y="7" width="30" height="20" rx="3" fill="#FFFDF7" stroke="#2563EB" strokeWidth="2" />
          <rect x="5" y="7" width="30" height="4.5" rx="2" fill="#2563EB" />
          <rect x="10" y="18" width="3.8" height="5.5" rx="0.8" fill="#3B82F6" />
          <rect x="16" y="15" width="3.8" height="8.5" rx="0.8" fill="#F59E0B" />
          <rect x="22" y="13.5" width="3.8" height="10" rx="0.8" fill="#10B981" />
        </SvgIconFrame>
      );

    case 'book-marked':
      return (
        <SvgIconFrame className={className}>
          {/* Royal handbook with gold emblem & red bookmark */}
          <rect x="8" y="5" width="24" height="30" rx="3.5" fill="#1E40AF" />
          <rect x="8" y="5" width="5" height="30" rx="2" fill="#172554" />
          <rect x="16" y="11" width="12" height="5" rx="1.2" fill="#FDE047" />
          <rect x="16" y="19" width="10" height="2" rx="1" fill="#93C5FD" />
          <rect x="16" y="23" width="8" height="2" rx="1" fill="#93C5FD" />
          <path d="M23 5H28.5V16L25.75 13.8L23 16V5Z" fill="#EF4444" />
        </SvgIconFrame>
      );

    case 'layers':
      return (
        <SvgIconFrame className={className}>
          {/* Layered archive stack */}
          <path d="M20 24L35 17.5L20 11L5 17.5L20 24Z" fill="#F59E0B" transform="translate(0 8)" />
          <path d="M20 24L35 17.5L20 11L5 17.5L20 24Z" fill="#0EA5E9" transform="translate(0 4)" />
          <path d="M20 21.5L35 15L20 8.5L5 15L20 21.5Z" fill="#1D4ED8" />
        </SvgIconFrame>
      );

    case 'landmark':
      return (
        <SvgIconFrame className={className}>
          {/* School building / administration */}
          <path d="M20 5L35 14H5L20 5Z" fill="#1D4ED8" />
          <rect x="6" y="14" width="28" height="2.8" rx="1" fill="#F59E0B" />
          <rect x="8" y="16.8" width="24" height="14.2" fill="#FFFDF7" />
          <rect x="10" y="18.5" width="3.5" height="11" rx="0.8" fill="#93C5FD" />
          <rect x="18.2" y="18.5" width="3.5" height="11" rx="0.8" fill="#93C5FD" />
          <rect x="26.5" y="18.5" width="3.5" height="11" rx="0.8" fill="#93C5FD" />
          <rect x="5" y="31" width="30" height="3.5" rx="1.5" fill="#1E3A8A" />
        </SvgIconFrame>
      );

    case 'folder':
    default:
      return (
        <SvgIconFrame className={className}>
          {/* Classic warm golden folder */}
          <path d="M5 11.5C5 9.8 6.3 8.5 8 8.5H15.5L18.5 12H32C33.7 12 35 13.3 35 15V30C35 31.7 33.7 33 32 33H8C6.3 33 5 31.7 5 30V11.5Z" fill="#D97706" />
          <rect x="9" y="13.5" width="22" height="13" rx="1.5" fill="#FFFDF7" />
          <path d="M5 16.8C5 15.7 5.9 14.8 7 14.8H33C34.1 14.8 35 15.7 35 16.8V30C35 31.7 33.7 33 32 33H8C6.3 33 5 31.7 5 30V16.8Z" fill="#FBBF24" />
        </SvgIconFrame>
      );
  }
}

/**
 * Hand-crafted custom illustrated vector icons for Thailand's 8 OBEC Subject Groups
 * (กลุ่มสาระการเรียนรู้ทั้ง 8 กลุ่มสาระ) — replaces plain numbered squares.
 */
export function SubjectGroupIcon({
  groupId,
  className = 'h-7 w-7',
}: {
  groupId: string;
  className?: string;
}) {
  switch (groupId) {
    case 'sg-thai':
      // Thai classical golden palm-leaf / Thai book + quill pen
      return (
        <SvgIconFrame className={className}>
          <rect x="6" y="7" width="22" height="27" rx="3" fill="#1D4ED8" />
          <rect x="9" y="10" width="16" height="21" rx="1.5" fill="#FFFBEB" />
          <path d="M12.5 15H21.5M12.5 19.5H20.5M12.5 24H18.5" stroke="#B45309" strokeWidth="1.8" strokeLinecap="round" />
          <path d="M23 26L33.5 11.5C34.8 9.8 33 7.5 31 8.8L22 18.5L20.5 27.5L23 26Z" fill="#F59E0B" />
          <path d="M20.5 27.5L24.5 24.5" stroke="#78350F" strokeWidth="1.5" strokeLinecap="round" />
        </SvgIconFrame>
      );

    case 'sg-math':
      // Mathematics: crisp geometric set square & colorful + - x / tiles
      return (
        <SvgIconFrame className={className}>
          <rect x="5" y="5" width="14" height="14" rx="3" fill="#15803D" />
          <path d="M12 8.5V15.5M8.5 12H15.5" stroke="#FFFFFF" strokeWidth="2.2" strokeLinecap="round" />
          <rect x="21" y="5" width="14" height="14" rx="3" fill="#0284C7" />
          <path d="M24.5 12H31.5" stroke="#FFFFFF" strokeWidth="2.2" strokeLinecap="round" />
          <rect x="5" y="21" width="14" height="14" rx="3" fill="#F59E0B" />
          <path d="M9 25L15 31M15 25L9 31" stroke="#FFFFFF" strokeWidth="2.2" strokeLinecap="round" />
          <rect x="21" y="21" width="14" height="14" rx="3" fill="#7C3AED" />
          <path d="M24.5 28H31.5" stroke="#FFFFFF" strokeWidth="2.2" strokeLinecap="round" />
          <circle cx="28" cy="24.5" r="1.3" fill="#FFFFFF" />
          <circle cx="28" cy="31.5" r="1.3" fill="#FFFFFF" />
        </SvgIconFrame>
      );

    case 'sg-sci':
      // Science & Tech: Erlenmeyer flask with glowing cyan liquid & atom bubbles
      return (
        <SvgIconFrame className={className}>
          <path d="M16 7H24V14.5L32.5 29.2C33.4 30.8 32.3 33 30.4 33H9.6C7.7 33 6.6 30.8 7.5 29.2L16 14.5V7Z" fill="#E0F2FE" stroke="#0369A1" strokeWidth="1.8" />
          <path d="M12.2 22.5H27.8L31.4 29.2C32 30.3 31.2 31.8 29.9 31.8H10.1C8.8 31.8 8 30.3 8.6 29.2L12.2 22.5Z" fill="#0EA5E9" />
          <rect x="14" y="5.5" width="12" height="2.8" rx="1.4" fill="#1E3A8A" />
          <circle cx="17.5" cy="27" r="1.8" fill="#BAE6FD" />
          <circle cx="23" cy="25.5" r="1.3" fill="#BAE6FD" />
          <circle cx="20.5" cy="18.5" r="1.5" fill="#F59E0B" />
        </SvgIconFrame>
      );

    case 'sg-social':
      // Social Studies: Earth globe on brass stand
      return (
        <SvgIconFrame className={className}>
          <circle cx="20" cy="17.5" r="11.5" fill="#0284C7" />
          <path d="M13 12C15.5 10.5 19.5 11.2 21 13.5C22.2 15.5 19.5 17.5 21 19.5C22.5 21.5 26 21 27.5 23.5C25 27.2 19 29 14.5 27C13 24.5 15 21.8 13.2 19.5C11.5 17.2 10.5 14 13 12Z" fill="#22C55E" />
          <path d="M23.5 9.5C26.5 10.8 29 13.5 29.8 16.5C27.5 17 25.5 15.5 24.2 13.5C23 11.8 22.8 10.2 23.5 9.5Z" fill="#4ADE80" />
          <path d="M11.5 25.5C15.5 30.2 24.5 30.2 28.5 25.5" stroke="#B45309" strokeWidth="2.2" strokeLinecap="round" />
          <path d="M20 29V34M14 34H26" stroke="#B45309" strokeWidth="2.4" strokeLinecap="round" />
        </SvgIconFrame>
      );

    case 'sg-health':
      // Health & PE: Vibrant heart with ECG pulse wave
      return (
        <SvgIconFrame className={className}>
          <path d="M20 33.5C20 33.5 6.5 25.5 6.5 15.8C6.5 11 10.2 7.5 14.5 7.5C17.2 7.5 19.1 9 20 10.8C20.9 9 22.8 7.5 25.5 7.5C29.8 7.5 33.5 11 33.5 15.8C33.5 25.5 20 33.5 20 33.5Z" fill="#DC2626" />
          <path d="M10.5 18.5H15L17.2 13.8L20.5 23.2L23.2 16.8L25 18.5H29.5" stroke="#FFFFFF" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
        </SvgIconFrame>
      );

    case 'sg-art':
      // Arts: Warm wooden palette with colorful paint dabs & fine brush
      return (
        <SvgIconFrame className={className}>
          <path d="M20 6.5C11.8 6.5 5.5 12.6 5.5 20C5.5 27.4 11.8 33.5 19.8 33.5C22.4 33.5 24 31.8 24 29.8C24 28.8 23.6 28 23.2 27.3C22.8 26.5 23.4 25.5 24.5 25.5H27.5C31.5 25.5 34.5 22.6 34.5 18.8C34.5 11.8 28 6.5 20 6.5Z" fill="#FDE68A" stroke="#D97706" strokeWidth="1.4" />
          <circle cx="13" cy="16.5" r="2.5" fill="#EF4444" />
          <circle cx="19" cy="12" r="2.5" fill="#2563EB" />
          <circle cx="26.5" cy="14" r="2.5" fill="#16A34A" />
          <circle cx="13" cy="24" r="2.5" fill="#9333EA" />
          <circle cx="28" cy="20.5" r="2" fill="#FFFFFF" stroke="#D97706" strokeWidth="1" />
        </SvgIconFrame>
      );

    case 'sg-career':
      // Occupations & Career: Steel gear + golden wrench
      return (
        <SvgIconFrame className={className}>
          <circle cx="17.5" cy="18.5" r="10" fill="#EA580C" />
          <circle cx="17.5" cy="18.5" r="4.8" fill="#FFFDF7" />
          <rect x="15.5" y="5.5" width="4" height="4.5" rx="1" fill="#EA580C" />
          <rect x="15.5" y="27" width="4" height="4.5" rx="1" fill="#EA580C" />
          <rect x="4.5" y="16.5" width="4.5" height="4" rx="1" fill="#EA580C" />
          <rect x="26" y="16.5" width="4.5" height="4" rx="1" fill="#EA580C" />
          <path d="M23 23L33.5 33.5" stroke="#1E3A8A" strokeWidth="4.2" strokeLinecap="round" />
          <circle cx="31.5" cy="31.5" r="2.2" fill="#F59E0B" />
        </SvgIconFrame>
      );

    case 'sg-foreign':
    default:
      // Foreign Languages: Dual speech bubbles (A / globe)
      return (
        <SvgIconFrame className={className}>
          <rect x="14" y="15" width="21" height="16" rx="4" fill="#F59E0B" />
          <path d="M30 30L33.5 34.5L26 31H30Z" fill="#F59E0B" />
          <rect x="5" y="7" width="22" height="16.5" rx="4" fill="#4F46E5" />
          <path d="M9.5 23L6.5 27.5L14 23.5H9.5Z" fill="#4F46E5" />
          <path d="M12.8 19.2L16 11.2L19.2 19.2M13.9 16.8H18.1" stroke="#FFFFFF" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          <circle cx="26.5" cy="23" r="3.8" stroke="#FFFFFF" strokeWidth="1.5" />
          <path d="M23 23H30M26.5 19.2V26.8" stroke="#FFFFFF" strokeWidth="1.2" />
        </SvgIconFrame>
      );
  }
}

/**
 * Custom illustrated icons for portal chrome & categories (Admin Login badge,
 * News pin, Category icons, 8-Subjects emblem, Quick Menu emblem, Task document).
 */
export function PortalIcon({
  variant,
  className = 'h-6 w-6',
}: {
  variant:
    | 'admin-login'
    | 'academic-default'
    | 'eight-subjects'
    | 'news-pin'
    | 'task-doc'
    | 'all-docs'
    | 'cat-curriculum'
    | 'cat-evaluation'
    | 'cat-supervision'
    | 'cat-registration'
    | 'cat-qa';
  className?: string;
}) {
  switch (variant) {
    case 'admin-login':
      return (
        <SvgIconFrame className={className}>
          {/* Official school administrator shield + mortarboard emblem */}
          <circle cx="20" cy="20" r="18" fill="#E6F2FF" />
          <path d="M20 7.5L30.5 11.8V19.8C30.5 26 26 30.8 20 33C14 30.8 9.5 26 9.5 19.8V11.8L20 7.5Z" fill="#0058E0" />
          <circle cx="20" cy="17.2" r="3.6" fill="#FED7AA" />
          <path d="M14.2 26.8C14.8 23.6 17.1 22 20 22C22.9 22 25.2 23.6 25.8 26.8" fill="#FFFFFF" />
          <path d="M20 10L26.5 13L20 15.8L13.5 13L20 10Z" fill="#F59E0B" />
        </SvgIconFrame>
      );

    case 'academic-default':
      return <WorkIcon name="landmark" className={className} />;

    case 'eight-subjects':
      return (
        <SvgIconFrame className={className}>
          {/* 4 colorful learning-area tiles forming an emblem */}
          <rect x="5" y="5" width="13.5" height="13.5" rx="3" fill="#3B82F6" />
          <rect x="21.5" y="5" width="13.5" height="13.5" rx="3" fill="#F59E0B" />
          <rect x="5" y="21.5" width="13.5" height="13.5" rx="3" fill="#10B981" />
          <rect x="21.5" y="21.5" width="13.5" height="13.5" rx="3" fill="#EC4899" />
          <circle cx="11.75" cy="11.75" r="3" fill="#FFFFFF" />
          <path d="M25.5 11.75H31M28.25 9V14.5" stroke="#FFFFFF" strokeWidth="2.2" strokeLinecap="round" />
          <path d="M9 28.25L11.2 30.4L15 26.2" stroke="#FFFFFF" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
          <rect x="25.5" y="25.5" width="5.5" height="5.5" rx="1.2" fill="#FFFFFF" />
        </SvgIconFrame>
      );

    case 'news-pin':
      return (
        <SvgIconFrame className={className}>
          {/* Crisp editorial news/pencil bullet */}
          <rect x="7" y="7" width="20" height="26" rx="2.5" fill="#EFF6FF" stroke="#2563EB" strokeWidth="1.8" />
          <rect x="11" y="12.5" width="11" height="2.2" rx="1.1" fill="#2563EB" />
          <rect x="11" y="17.5" width="9" height="2" rx="1" fill="#94A3B8" />
          <rect x="11" y="22.5" width="11" height="2" rx="1" fill="#94A3B8" />
          <path d="M24 27L33 17.5L36 20.5L27 30L23 31L24 27Z" fill="#F59E0B" stroke="#B45309" strokeWidth="1" />
        </SvgIconFrame>
      );

    case 'task-doc':
      return <WorkIcon name="folder-check" className={className} />;

    case 'all-docs':
      return <WorkIcon name="layers" className={className} />;

    case 'cat-curriculum':
      return <WorkIcon name="book-open" className={className} />;

    case 'cat-evaluation':
      return <WorkIcon name="clipboard-check" className={className} />;

    case 'cat-supervision':
      return <WorkIcon name="microscope" className={className} />;

    case 'cat-registration':
      return <WorkIcon name="users" className={className} />;

    case 'cat-qa':
      return <WorkIcon name="shield-check" className={className} />;

    default:
      return <WorkIcon name="folder" className={className} />;
  }
}

export function CategoryIcon({
  categoryId,
  index,
  className = 'h-6 w-6',
}: {
  categoryId: string;
  index: number;
  className?: string;
}) {
  const id = categoryId.toLowerCase();
  if (id.includes('curriculum')) return <PortalIcon variant="cat-curriculum" className={className} />;
  if (id.includes('eval') || id.includes('measure')) return <PortalIcon variant="cat-evaluation" className={className} />;
  if (id.includes('superv') || id.includes('research')) return <PortalIcon variant="cat-supervision" className={className} />;
  if (id.includes('reg') || id.includes('guid')) return <PortalIcon variant="cat-registration" className={className} />;
  if (id.includes('qa') || id.includes('qual')) return <PortalIcon variant="cat-qa" className={className} />;
  const fallbacks = ['book-open', 'clipboard-check', 'microscope', 'users', 'shield-check', 'library', 'award'];
  return <WorkIcon name={fallbacks[index % fallbacks.length]} className={className} />;
}

/**
 * Official School Emblem for Worakhun Upatham School (โรงเรียนวรคุณอุปถัมภ์).
 */
export function SchoolCrest({
  logoUrl,
  shortName = 'ว.ค.อ.',
  size = 64,
  inverted = false,
  className,
}: {
  logoUrl?: string;
  shortName?: string;
  size?: number;
  inverted?: boolean;
  className?: string;
}) {
  const base = (import.meta.env.BASE_URL || '/').replace(/\/$/, '');
  const raw = (logoUrl && logoUrl.trim()) || '/school-logo.png';
  const src = raw.startsWith('/') && !raw.startsWith('//') ? `${base}${raw}` : raw;

  if (inverted) {
    return (
      <img
        src={src}
        alt={`ตราสัญลักษณ์ ${shortName}`}
        style={className ? undefined : { height: size }}
        className={`w-auto shrink-0 object-contain drop-shadow-[0_2px_4px_rgba(0,0,0,0.18)] ${className || ''}`}
      />
    );
  }

  return (
    <div
      style={className ? undefined : { height: size }}
      className={`flex shrink-0 items-center justify-center ${className || ''}`}
    >
      <img
        src={src}
        alt={`ตราสัญลักษณ์ ${shortName}`}
        className="h-full w-auto object-contain"
      />
    </div>
  );
}
