import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Briefcase,
  Calendar as CalendarIcon,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock,
  ExternalLink,
  MapPin,
  Maximize2,
  Search,
  SearchX,
  Upload,
  User,
  X,
} from 'lucide-react';
import { api } from '../lib/api';
import { formatThaiDate, matchesSearchQuery } from '../lib/driveUtils';
import {
  CategoryIcon,
  PortalIcon,
  SchoolCrest,
  SubjectGroupIcon,
  WorkIcon,
} from '../lib/icons';
import { AcademicOrgChart } from './AcademicOrgChart';
import { buildAcademicOrgChart } from '../lib/academicOrgChart';
import type {
  AuthRole,
  CalendarEvent,
  Category,
  PortalUnit,
  PublicPortalData,
  UnitMember,
  UnitTask,
  WorkItem,
} from '../types';

interface PortalViewProps {
  data: PublicPortalData;
  authRole?: AuthRole;
  currentTeacherName?: string | null;
  submittedItemIds?: Set<string>;
  onOpenAdmin: () => void;
  onRequestSubmitWork?: (item: WorkItem) => void;
}

const BANNER_COLORS = [
  '#006BFF',
  '#0f6741',
  '#78300f',
  '#7E60BF',
  '#3A6D8C',
  '#a99b07',
  '#FF6600',
  '#604CC3',
  '#0a0594',
  '#067c10',
  '#c72f00',
  '#008080',
];

const EXTERNAL_LINKS = [
  {
    label: 'เว็บไซต์หลัก ร.ร.วรคุณอุปถัมภ์',
    sub: 'worakhun.ac.th/mainpage',
    href: 'http://www.worakhun.ac.th/mainpage',
    color: '#0058e0',
  },
  {
    label: 'กระทรวงศึกษาธิการ (MOE)',
    sub: 'moe.go.th',
    href: 'https://www.moe.go.th/',
    color: '#0f6741',
  },
  {
    label: 'สพฐ. (OBEC)',
    sub: 'obec.go.th',
    href: 'https://www.obec.go.th/',
    color: '#386188',
  },
  {
    label: 'ระบบดูแลผลการเรียน (SGS)',
    sub: 'sgs.bopp-obec.info',
    href: 'https://sgs.bopp-obec.info/',
    color: '#FF6600',
  },
  {
    label: 'คุรุสภา (KSP)',
    sub: 'ksp.or.th',
    href: 'https://www.ksp.or.th/',
    color: '#604CC3',
  },
  {
    label: 'สมศ. (ONESQA)',
    sub: 'onesqa.or.th',
    href: 'https://www.onesqa.or.th/',
    color: '#3A6D8C',
  },
];

const THAI_MONTHS = [
  'มกราคม',
  'กุมภาพันธ์',
  'มีนาคม',
  'เมษายน',
  'พฤษภาคม',
  'มิถุนายน',
  'กรกฎาคม',
  'สิงหาคม',
  'กันยายน',
  'ตุลาคม',
  'พฤศจิกายน',
  'ธันวาคม',
];

const THAI_SHORT_MONTHS = [
  'ม.ค.',
  'ก.พ.',
  'มี.ค.',
  'เม.ย.',
  'พ.ค.',
  'มิ.ย.',
  'ก.ค.',
  'ส.ค.',
  'ก.ย.',
  'ต.ค.',
  'พ.ย.',
  'ธ.ค.',
];

const THAI_WEEKDAYS = ['อา.', 'จ.', 'อ.', 'พ.', 'พฤ.', 'ศ.', 'ส.'];

function resolveMediaUrl(raw?: string): string {
  const clean = (raw || '').trim();
  if (!clean) return '';
  if (clean.startsWith('/') && !clean.startsWith('//')) {
    const base = (import.meta.env.BASE_URL || '/').replace(/\/$/, '');
    return `${base}${clean}`;
  }
  return clean;
}

function toIsoDate(year: number, month: number, day: number): string {
  const mm = String(month + 1).padStart(2, '0');
  const dd = String(day).padStart(2, '0');
  return `${year}-${mm}-${dd}`;
}

function formatThaiIsoDate(isoDate: string, short = false): string {
  const parts = isoDate.split('-').map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) return isoDate;
  const [y, m, d] = parts;
  const monthLabel = short ? THAI_SHORT_MONTHS[m - 1] : THAI_MONTHS[m - 1];
  return `${d} ${monthLabel || ''} ${y + 543}`;
}

function eventOverlapsDate(evt: CalendarEvent, isoDate: string): boolean {
  const start = evt.eventDate;
  const end = evt.endDate && evt.endDate >= start ? evt.endDate : start;
  return isoDate >= start && isoDate <= end;
}

function parsePositionLines(position?: string): string[] {
  if (!position) return [];
  return position
    .split(/\r?\n/)
    .map((line) => line.replace(/^[•\-*\s]+/, '').trim())
    .filter(Boolean);
}

function MemberPositionList({
  position,
  variant = 'sidebar',
}: {
  position?: string;
  variant?: 'sidebar' | 'card' | 'modal';
}) {
  const lines = parsePositionLines(position);
  if (lines.length === 0) return null;

  if (lines.length === 1) {
    return (
      <span
        className={`block leading-snug text-[#0058e0] ${
          variant === 'modal'
            ? 'mt-1 text-[14px] font-medium'
            : variant === 'card'
              ? 'mt-0.5 text-[12.5px]'
              : 'truncate text-[12px]'
        }`}
      >
        {lines[0]}
      </span>
    );
  }

  return (
    <ul
      className={`text-left ${
        variant === 'modal'
          ? 'mt-2 inline-block space-y-1.5 text-[14px] font-medium text-[#1b1b1b]'
          : variant === 'card'
            ? 'mt-1 space-y-1 text-[12.5px] text-[#1b1b1b]'
            : 'mt-1 space-y-0.5 text-[11.5px] text-[#1b1b1b]'
      }`}
    >
      {lines.map((line, i) => (
        <li key={i} className="flex items-start gap-1.5 leading-snug">
          <span
            className={`shrink-0 rounded-full bg-[#1b1b1b] ${
              variant === 'modal' ? 'mt-[7px] h-2 w-2' : 'mt-[5px] h-1.5 w-1.5'
            }`}
          />
          <span>{line}</span>
        </li>
      ))}
    </ul>
  );
}

function TaskLinkRow({ task }: { task: UnitTask }) {
  const iconSrc = resolveMediaUrl(task.iconImageUrl);
  const inner = (
    <div className="flex items-start gap-2 rounded-[6px] border border-[#eef2f7] bg-[#f8fafc] px-2.5 py-2 transition-colors group-hover:border-[#bfdbfe] group-hover:bg-[#eff6ff]">
      {iconSrc ? (
        <img
          src={iconSrc}
          alt={task.title}
          className="mt-0.5 h-6 w-6 shrink-0 object-contain"
        />
      ) : (
        <PortalIcon variant="task-doc" className="mt-0.5 h-6 w-6" />
      )}
      <div className="min-w-0 flex-1">
        <div className="flex items-center justify-between gap-1">
          <span className="text-[13px] leading-snug font-medium text-[#1b1b1b] group-hover:text-[#0058e0]">
            {task.title}
          </span>
          {task.driveUrl && (
            <ExternalLink className="h-3 w-3 shrink-0 text-[#0058e0] opacity-80" />
          )}
        </div>
        {task.description && (
          <p className="mt-0.5 text-[11.5px] leading-snug text-[#64748b]">{task.description}</p>
        )}
      </div>
    </div>
  );

  if (task.driveUrl) {
    return (
      <a
        href={task.driveUrl}
        target="_blank"
        rel="noopener noreferrer"
        className="group block"
      >
        {inner}
      </a>
    );
  }

  return <div className="group">{inner}</div>;
}

export const PortalView: React.FC<PortalViewProps> = ({
  data,
  authRole = null,
  currentTeacherName = null,
  submittedItemIds,
  onOpenAdmin,
  onRequestSubmitWork,
}) => {
  const {
    settings,
    categories,
    items,
    calendarEvents = [],
    units = [],
    usageStats,
    submissionSettings = {},
    updatedAt,
  } = data;
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [sessionClickDelta, setSessionClickDelta] = useState(0);
  const searchInputRef = useRef<HTMLInputElement>(null);

  // Right sidebar interactive UI states (read-only browsing)
  const [academicOpen, setAcademicOpen] = useState(true);
  const [subjectDropdownOpen, setSubjectDropdownOpen] = useState(true);
  const [expandedSubjectId, setExpandedSubjectId] = useState<string | null>(null);
  const [quickLinksOpen, setQuickLinksOpen] = useState(true);

  // Detail modals (read-only)
  const [selectedUnitModal, setSelectedUnitModal] = useState<PortalUnit | null>(null);
  const [selectedMemberModal, setSelectedMemberModal] = useState<{
    unitName: string;
    member: UnitMember;
  } | null>(null);
  const [selectedEventModal, setSelectedEventModal] = useState<CalendarEvent | null>(null);

  // Calendar state
  const today = useMemo(() => new Date(), []);
  const [calYear, setCalYear] = useState(() => today.getFullYear());
  const [calMonth, setCalMonth] = useState(() => today.getMonth());
  const [selectedDateIso, setSelectedDateIso] = useState<string | null>(null);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        if (selectedEventModal) {
          setSelectedEventModal(null);
          return;
        }
        if (selectedMemberModal) {
          setSelectedMemberModal(null);
          return;
        }
        if (selectedUnitModal) {
          setSelectedUnitModal(null);
          return;
        }
        if (document.activeElement === searchInputRef.current) {
          if (searchQuery) {
            setSearchQuery('');
          } else {
            searchInputRef.current?.blur();
          }
        }
        return;
      }

      if (
        event.key === '/' &&
        document.activeElement?.tagName !== 'INPUT' &&
        document.activeElement?.tagName !== 'TEXTAREA'
      ) {
        event.preventDefault();
        searchInputRef.current?.focus();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [searchQuery, selectedEventModal, selectedMemberModal, selectedUnitModal]);

  const categoryMap = useMemo(() => {
    const map = new Map<string, Category>();
    for (const cat of categories) {
      map.set(cat.id, cat);
    }
    return map;
  }, [categories]);

  const activeItems = useMemo(
    () => items.filter((item) => item.isPublished !== false),
    [items],
  );

  const academicUnit = useMemo(
    () => units.find((u) => u.unitType === 'academic') || null,
    [units],
  );

  const subjectGroups = useMemo(
    () =>
      units
        .filter((u) => u.unitType === 'subject_group')
        .sort((a, b) => a.order - b.order),
    [units],
  );

  const categoryCounts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const item of activeItems) {
      counts.set(item.categoryId, (counts.get(item.categoryId) ?? 0) + 1);
    }
    return counts;
  }, [activeItems]);

  const totalClicks = useMemo(
    () => activeItems.reduce((sum, item) => sum + (item.clicks || 0), 0),
    [activeItems],
  );

  const featuredItems = useMemo(
    () => activeItems.filter((item) => item.featured || Boolean(item.badge)).slice(0, 6),
    [activeItems],
  );

  const isSearching = searchQuery.trim().length > 0;

  const filteredItems = useMemo(() => {
    return activeItems.filter((item) => {
      const catName = categoryMap.get(item.categoryId)?.name ?? '';
      if (isSearching) {
        return matchesSearchQuery(
          [
            item.title,
            item.description,
            item.code,
            item.responsible,
            item.badge,
            catName,
            item.driveUrl,
          ],
          searchQuery,
        );
      }
      if (selectedCategory !== 'all' && item.categoryId !== selectedCategory) {
        return false;
      }
      return true;
    });
  }, [activeItems, categoryMap, isSearching, searchQuery, selectedCategory]);

  // Calendar calculations
  const calendarCells = useMemo(() => {
    const firstDay = new Date(calYear, calMonth, 1).getDay();
    const daysInMonth = new Date(calYear, calMonth + 1, 0).getDate();
    const cells: (number | null)[] = [];
    for (let i = 0; i < firstDay; i++) cells.push(null);
    for (let d = 1; d <= daysInMonth; d++) cells.push(d);
    while (cells.length % 7 !== 0) cells.push(null);
    return cells;
  }, [calYear, calMonth]);

  const eventsByDay = useMemo(() => {
    const map = new Map<number, CalendarEvent[]>();
    const daysInMonth = new Date(calYear, calMonth + 1, 0).getDate();
    for (let d = 1; d <= daysInMonth; d++) {
      const iso = toIsoDate(calYear, calMonth, d);
      const matches = calendarEvents.filter((evt) => eventOverlapsDate(evt, iso));
      if (matches.length > 0) {
        map.set(d, matches);
      }
    }
    return map;
  }, [calendarEvents, calYear, calMonth]);

  const monthEvents = useMemo(() => {
    const monthStart = toIsoDate(calYear, calMonth, 1);
    const daysInMonth = new Date(calYear, calMonth + 1, 0).getDate();
    const monthEnd = toIsoDate(calYear, calMonth, daysInMonth);
    return calendarEvents.filter((evt) => {
      const end = evt.endDate && evt.endDate >= evt.eventDate ? evt.endDate : evt.eventDate;
      return evt.eventDate <= monthEnd && end >= monthStart;
    });
  }, [calendarEvents, calYear, calMonth]);

  const visibleCalendarEvents = useMemo(() => {
    if (selectedDateIso) {
      return calendarEvents.filter((evt) => eventOverlapsDate(evt, selectedDateIso));
    }
    return monthEvents;
  }, [calendarEvents, monthEvents, selectedDateIso]);

  const handlePrevMonth = () => {
    setSelectedDateIso(null);
    if (calMonth === 0) {
      setCalMonth(11);
      setCalYear((y) => y - 1);
    } else {
      setCalMonth((m) => m - 1);
    }
  };

  const handleNextMonth = () => {
    setSelectedDateIso(null);
    if (calMonth === 11) {
      setCalMonth(0);
      setCalYear((y) => y + 1);
    } else {
      setCalMonth((m) => m + 1);
    }
  };

  const handleOpenItem = (item: WorkItem) => {
    setSessionClickDelta((c) => c + 1);
    void api.trackClick(item.id);
  };

  const resetFilters = () => {
    setSearchQuery('');
    setSelectedCategory('all');
  };

  const marqueeMessage = [
    `ยินดีต้อนรับเข้าสู่เว็บไซต์ ${settings.departmentName || 'กลุ่มบริหารงานวิชาการ'} ${settings.schoolName}${settings.academicYear ? ` (${settings.academicYear})` : ''}`,
    settings.announcementEnabled && settings.announcementText?.trim()
      ? `[${settings.announcementLabel || 'ประกาศ'}] ${settings.announcementText.trim()}`
      : '',
  ]
    .filter(Boolean)
    .join('   •   ');

  const headerBannerSrc = resolveMediaUrl(settings.headerBannerUrl);
  const academicGeneralTasks = useMemo(
    () => (academicUnit ? academicUnit.tasks.filter((t) => !t.memberId) : []),
    [academicUnit],
  );

  return (
    <div className="flex min-h-screen flex-col bg-white text-[#1b1b1b]">
      {/* 1. Sky-Blue School Header Banner (#0099ff + Full-Width Proportional Banner Image) */}
      <header className="relative w-full overflow-hidden bg-[#0099ff] text-white">
        {headerBannerSrc ? (
          <>
            <div className="relative w-full">
              <img
                src={headerBannerSrc}
                alt="ภาพปกโรงเรียน"
                className="block h-auto w-full"
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 hidden bg-gradient-to-r from-[#003594]/62 via-[#0052cc]/26 via-34% to-transparent to-54% md:block"
              />
              <div className="hidden md:absolute md:inset-0 md:flex md:items-center">
                <div className="mx-auto flex w-full items-center gap-3.5 px-5 lg:gap-4 lg:px-6 xl:gap-5 xl:px-8">
                  <SchoolCrest
                    logoUrl={settings.logoUrl}
                    shortName={settings.schoolShortName}
                    inverted
                    className="h-16 lg:h-[84px] xl:h-[98px] 2xl:h-[114px]"
                  />
                  <div className="min-w-0 max-w-[46%]">
                    <h1 className="inline-block border-b border-white/90 pb-0.5 text-[17px] leading-tight font-bold text-white [text-shadow:0_1px_4px_rgba(0,22,66,0.85),0_2px_10px_rgba(0,22,66,0.45)] lg:pb-1 lg:text-[22px] xl:text-[25px] 2xl:text-[28px]">
                      {settings.schoolName}
                    </h1>
                    <p className="mt-1 text-[11px] leading-snug font-medium text-white [text-shadow:0_1px_4px_rgba(0,22,66,0.9),0_2px_8px_rgba(0,22,66,0.5)] lg:text-[13px] xl:text-[14px] 2xl:text-[15.5px]">
                      {settings.departmentName || 'กลุ่มบริหารงานวิชาการ'} •{' '}
                      {settings.affiliation || 'สำนักงานเขตพื้นที่การศึกษามัธยมศึกษาศรีสะเกษ ยโสธร'}
                    </p>
                  </div>
                </div>
              </div>
            </div>

            {/* Mobile (< 768px): keep the banner 100% uncropped above with legible title strip below */}
            <div className="flex items-center gap-3 bg-gradient-to-r from-[#0058e0] via-[#007be8] to-[#0099ff] px-3 py-2.5 sm:px-5 md:hidden">
              <SchoolCrest
                logoUrl={settings.logoUrl}
                shortName={settings.schoolShortName}
                inverted
                className="h-12 sm:h-14"
              />
              <div className="min-w-0 flex-1">
                <h1 className="inline-block border-b border-white/85 pb-0.5 text-[17px] leading-tight font-bold text-white sm:text-[19px]">
                  {settings.schoolName}
                </h1>
                <p className="mt-0.5 text-[11.5px] leading-snug font-medium text-white/95 sm:text-[12.5px]">
                  {settings.departmentName || 'กลุ่มบริหารงานวิชาการ'} •{' '}
                  {settings.affiliation || 'สำนักงานเขตพื้นที่การศึกษามัธยมศึกษาศรีสะเกษ ยโสธร'}
                </p>
              </div>
            </div>
          </>
        ) : (
          <div className="relative mx-auto flex min-h-[120px] w-full items-center gap-4 px-3 py-3.5 sm:min-h-[148px] sm:gap-5 sm:px-5 lg:px-6 xl:px-8">
            <SchoolCrest
              logoUrl={settings.logoUrl}
              shortName={settings.schoolShortName}
              inverted
              className="h-[72px] sm:h-[96px]"
            />
            <div className="min-w-0 flex-1">
              <h1 className="inline-block border-b border-white/90 pb-1 text-[20px] leading-tight font-bold text-white [text-shadow:0_1px_4px_rgba(0,22,66,0.85),0_2px_10px_rgba(0,22,66,0.45)] sm:text-[24px]">
                {settings.schoolName}
              </h1>
              <p className="mt-1 text-[13px] leading-snug font-medium text-white [text-shadow:0_1px_4px_rgba(0,22,66,0.9),0_2px_8px_rgba(0,22,66,0.5)] sm:text-[14px]">
                {settings.departmentName || 'กลุ่มบริหารงานวิชาการ'} •{' '}
                {settings.affiliation || 'สำนักงานเขตพื้นที่การศึกษามัธยมศึกษาศรีสะเกษ ยโสธร'}
              </p>
            </div>
          </div>
        )}
      </header>

      {/* 2. Sticky Royal-Blue Navbar (#0058e0) */}
      <nav className="sticky top-0 z-30 border-b border-[#0044b3] bg-[#0058e0] text-white shadow-xs">
        <div className="mx-auto flex w-full items-center justify-between gap-2 px-3 sm:px-5 lg:px-6 xl:px-8">
          <div className="no-scrollbar flex items-center overflow-x-auto text-[13px] font-medium">
            <button
              type="button"
              onClick={resetFilters}
              className={`shrink-0 cursor-pointer px-2.5 py-3 transition-colors hover:bg-[#0044b3] ${
                !isSearching && selectedCategory === 'all' ? 'bg-[#0044b3]' : ''
              }`}
            >
              หน้าแรกวิชาการ
            </button>
            {categories.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => {
                  setSelectedCategory(cat.id);
                  if (isSearching) setSearchQuery('');
                }}
                className={`shrink-0 cursor-pointer px-2.5 py-3 transition-colors hover:bg-[#0044b3] ${
                  !isSearching && selectedCategory === cat.id ? 'bg-[#0044b3]' : ''
                }`}
              >
                {cat.name}
              </button>
            ))}
            <a
              href="http://www.worakhun.ac.th/mainpage"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex shrink-0 items-center gap-1 px-2.5 py-3 transition-colors hover:bg-[#0044b3]"
            >
              <span>เว็บไซต์หลักโรงเรียน</span>
              <ExternalLink className="h-3.5 w-3.5 opacity-80" />
            </a>
          </div>

          <div
            className="hidden shrink-0 items-center gap-1.5 sm:flex"
            title="ภาษาไทย (TH)"
          >
            <svg
              width="24"
              height="16"
              viewBox="0 0 24 16"
              aria-label="ธงชาติไทย"
              className="rounded-[2px] border border-white/40 shadow-2xs"
            >
              <rect width="24" height="16" fill="#A51931" />
              <rect y="2.67" width="24" height="10.66" fill="#F4F5F8" />
              <rect y="5.33" width="24" height="5.34" fill="#2D2A4A" />
            </svg>
          </div>
        </div>
      </nav>

      {/* 3. Blue Welcome / Announcement Marquee Bar */}
      <div className="mx-auto w-full px-3 pt-3 sm:px-5 lg:px-6 xl:px-8">
        <div className="overflow-hidden rounded-[5px] bg-[#0058e0] px-3 py-2 text-white">
          <div className="wko-marquee text-[15px] font-medium sm:text-[17px]">
            {marqueeMessage}
          </div>
        </div>
      </div>

      {/* 4. Main 3-Column Fluid Responsive Body */}
      <main className="mx-auto grid w-full flex-1 grid-cols-1 items-start gap-5 px-3 py-5 sm:px-5 lg:grid-cols-[240px_minmax(0,1fr)_340px] lg:gap-6 lg:px-6 xl:grid-cols-[260px_minmax(0,1fr)_410px] xl:px-8 2xl:grid-cols-[280px_minmax(0,1fr)_470px]">
        {/* LEFT SIDEBAR */}
        <aside className="order-3 space-y-5 lg:order-1">
          {/* Box 1: เมนูกลุ่มงานวิชาการ */}
          <section className="overflow-hidden rounded-[10px] border border-[#dce3ec] bg-white">
            <h2 className="bg-[#386188] px-3 py-2 text-center text-[18px] font-medium text-white">
              เมนูกลุ่มงานวิชาการ
            </h2>
            <ul className="divide-y divide-black/10 p-2.5 text-[14px]">
              <li>
                <button
                  type="button"
                  onClick={resetFilters}
                  className={`flex w-full cursor-pointer items-center justify-between gap-2 py-2 text-left transition-colors hover:text-[#ff0000] ${
                    !isSearching && selectedCategory === 'all'
                      ? 'font-semibold text-[#ff0000]'
                      : 'text-[#003399]'
                  }`}
                >
                  <span className="flex items-center gap-2">
                    <PortalIcon variant="all-docs" className="h-6 w-6" />
                    <span>งานวิชาการทั้งหมด</span>
                  </span>
                  <span className="text-xs text-[#64748b]">({activeItems.length})</span>
                </button>
              </li>
              {categories.map((cat, idx) => {
                const count = categoryCounts.get(cat.id) ?? 0;
                const active = !isSearching && selectedCategory === cat.id;
                const catIconSrc = resolveMediaUrl(cat.iconImageUrl);
                return (
                  <li key={cat.id}>
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedCategory(cat.id);
                        if (isSearching) setSearchQuery('');
                      }}
                      className={`flex w-full cursor-pointer items-center justify-between gap-2 py-2 text-left transition-colors hover:text-[#ff0000] ${
                        active ? 'font-semibold text-[#ff0000]' : 'text-[#003399]'
                      }`}
                    >
                      <span className="flex min-w-0 items-center gap-2">
                        {catIconSrc ? (
                          <img
                            src={catIconSrc}
                            alt={cat.name}
                            className="h-6 w-6 shrink-0 object-contain"
                          />
                        ) : (
                          <CategoryIcon categoryId={cat.id} index={idx} className="h-6 w-6" />
                        )}
                        <span className="truncate">{cat.name}</span>
                      </span>
                      <span className="shrink-0 text-xs text-[#64748b]">({count})</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </section>

          {/* Box 2: ลิงก์น่าสนใจ */}
          <section className="overflow-hidden rounded-[10px] border border-[#dce3ec] bg-white">
            <h2 className="bg-[#386188] px-3 py-2 text-center text-[18px] font-medium text-white">
              ลิงก์น่าสนใจ
            </h2>
            <div className="space-y-2 p-2.5">
              {EXTERNAL_LINKS.map((link) => (
                <a
                  key={link.href}
                  href={link.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  style={{ backgroundColor: link.color }}
                  className="flex items-center justify-between rounded-[4px] px-3 py-2 text-white transition-opacity hover:opacity-90"
                >
                  <div className="min-w-0">
                    <div className="truncate text-[13px] leading-tight font-medium">
                      {link.label}
                    </div>
                    <div className="truncate text-[11px] text-white/80">{link.sub}</div>
                  </div>
                  <ExternalLink className="h-3.5 w-3.5 shrink-0 opacity-85" />
                </a>
              ))}
            </div>
          </section>

          {/* Box 3: สถิติระบบงานวิชาการ (นับจริงจากฐานข้อมูล) */}
          <section className="overflow-hidden rounded-[10px] border border-[#dce3ec] bg-white">
            <h2 className="bg-[#386188] px-3 py-2 text-center text-[18px] font-medium text-white">
              สถิติการเข้าใช้งาน
            </h2>
            <div className="divide-y divide-black/10 p-3 text-[13px]">
              <div className="flex items-center justify-between py-1.5">
                <span className="text-[#475569]">เข้าชมวันนี้</span>
                <span className="font-semibold text-[#0058e0]">
                  {(usageStats?.todayPageViews ?? 0).toLocaleString()} ครั้ง
                </span>
              </div>
              <div className="flex items-center justify-between py-1.5">
                <span className="text-[#475569]">ผู้เยี่ยมชมทั้งหมด</span>
                <span className="font-semibold text-[#003399]">
                  {(usageStats?.totalVisitors ?? 0).toLocaleString()} คน
                </span>
              </div>
              <div className="flex items-center justify-between py-1.5">
                <span className="text-[#475569]">ยอดเข้าชมหน้าเว็บ</span>
                <span className="font-semibold text-[#003399]">
                  {(usageStats?.totalPageViews ?? 0).toLocaleString()} ครั้ง
                </span>
              </div>
              <div className="flex items-center justify-between py-1.5">
                <span className="text-[#475569]">เปิดเอกสารสะสม</span>
                <span className="font-semibold text-[#0f6741]">
                  {(totalClicks + sessionClickDelta).toLocaleString()} ครั้ง
                </span>
              </div>
              <div className="flex items-center justify-between py-1.5">
                <span className="text-[#475569]">รายการเอกสาร / กิจกรรม</span>
                <span className="font-medium text-[#003399]">
                  {activeItems.length} งาน • {calendarEvents.length} กิจกรรม
                </span>
              </div>
              <div className="flex items-center justify-between py-1.5">
                <span className="text-[#475569]">อัปเดตล่าสุด</span>
                <span className="font-medium text-[#ff0000]">
                  {formatThaiDate(updatedAt)}
                </span>
              </div>
            </div>
          </section>
        </aside>

        {/* CENTER CONTENT COLUMN */}
        <section className="order-1 min-w-0 space-y-6 lg:order-2">
          {/* Search Bar */}
          <div className="relative flex items-center">
            <Search className="pointer-events-none absolute left-3 h-4 w-4 text-[#0058e0]" />
            <input
              ref={searchInputRef}
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="ค้นหางานวิชาการ เช่น ปพ.5, หลักสูตร, ตารางสอน, วิจัย... (กด /)"
              aria-label="ค้นหารายการงานวิชาการ"
              className="h-10 w-full rounded-[5px] border border-[#cbd5e1] bg-[#f8fafc] pr-9 pl-9 text-[14px] text-[#1b1b1b] placeholder-[#64748b] transition-colors focus:border-[#0058e0] focus:bg-white focus:outline-none"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="ล้างคำค้นหา"
                className="absolute right-2 flex h-7 w-7 cursor-pointer items-center justify-center rounded-[4px] text-[#64748b] hover:bg-[#e2e8f0] hover:text-[#1b1b1b]"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>

          {/* Section A: ประชาสัมพันธ์ / งานสำคัญ */}
          {!isSearching && selectedCategory === 'all' && featuredItems.length > 0 && (
            <div>
              <div className="flex items-end justify-between border-b-2 border-[#0058e0]">
                <h2 className="rounded-t-[5px] bg-[#0058e0] px-4 py-1.5 text-[16px] font-medium text-white">
                  ประชาสัมพันธ์ / งานสำคัญ
                </h2>
                <span className="pb-1 text-[13px] text-[#003399]">
                  {featuredItems.length} รายการแนะนำ
                </span>
              </div>

              <ul className="divide-y divide-dotted divide-[#b4b4b1] pt-1">
                {featuredItems.map((item) => {
                  const iconSrc = resolveMediaUrl(item.iconImageUrl);
                  const subSetting = submissionSettings[item.id];
                  const isSubmissionOpen = Boolean(subSetting?.enabled);
                  const teacherAlreadySubmitted = Boolean(submittedItemIds?.has(item.id));
                  return (
                    <li
                      key={`feat-${item.id}`}
                      className="flex items-start justify-between gap-2.5 py-2.5"
                    >
                      <a
                        href={item.driveUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={() => handleOpenItem(item)}
                        className="group flex min-w-0 flex-1 items-start gap-2.5 text-[14px] leading-[24px] text-[#1b1b1b] hover:text-[#0058e0]"
                      >
                        {iconSrc ? (
                          <img
                            src={iconSrc}
                            alt={item.title}
                            className="mt-0.5 h-5 w-5 shrink-0 object-contain"
                          />
                        ) : (
                          <PortalIcon variant="news-pin" className="mt-0.5 h-5 w-5" />
                        )}
                        <span className="min-w-0 flex-1">
                          <span className="font-medium group-hover:underline">
                            {item.title}
                          </span>
                          {item.description && (
                            <span className="ml-1.5 text-[#555]">— {item.description}</span>
                          )}
                          <span className="ml-2 inline-block rounded-[3px] bg-[#ff6600] px-1.5 py-0.5 align-middle text-[10px] leading-none font-bold text-white uppercase">
                            {item.badge || 'UPDATE'}
                          </span>
                          <span className="ml-2 text-[12px] text-[#ff0000]">
                            ( {formatThaiDate(item.updatedAt)} )
                          </span>
                        </span>
                      </a>

                      {isSubmissionOpen && onRequestSubmitWork && (
                        <button
                          type="button"
                          onClick={() => onRequestSubmitWork(item)}
                          className={`mt-0.5 inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-[5px] px-2.5 py-1 text-[12px] font-medium whitespace-nowrap transition-colors ${
                            teacherAlreadySubmitted
                              ? 'border border-[#0f6741]/30 bg-[#ecfdf5] text-[#0f6741] hover:bg-[#d1fae5]'
                              : 'bg-[#0f6741] text-white hover:bg-[#0b5233]'
                          }`}
                        >
                          {teacherAlreadySubmitted ? (
                            <>
                              <CheckCircle2 className="h-3.5 w-3.5" />
                              <span>ส่งแล้ว · ส่งเพิ่ม</span>
                            </>
                          ) : (
                            <>
                              <Upload className="h-3.5 w-3.5" />
                              <span>ส่งงาน</span>
                            </>
                          )}
                        </button>
                      )}
                    </li>
                  );
                })}
              </ul>
            </div>
          )}

          {/* Section B: คลังเอกสารและโฟลเดอร์ส่งงานวิชาการ (2-Column Cards with Optional Cover & Custom Icon Images) */}
          <div>
            <div className="flex items-end justify-between border-b-2 border-[#0058e0]">
              <h2 className="rounded-t-[5px] bg-[#0058e0] px-4 py-1.5 text-[16px] font-medium text-white">
                {isSearching
                  ? `ผลการค้นหา "${searchQuery.trim()}"`
                  : selectedCategory === 'all'
                    ? 'คลังเอกสารและโฟลเดอร์ส่งงานวิชาการ'
                    : categoryMap.get(selectedCategory)?.name ?? 'รายการงานวิชาการ'}
              </h2>
              <div className="flex items-center gap-2 pb-1 text-[13px]">
                <span className="text-[#475569]">{filteredItems.length} รายการ</span>
                {(isSearching || selectedCategory !== 'all') && (
                  <button
                    type="button"
                    onClick={resetFilters}
                    className="cursor-pointer font-medium text-[#003399] hover:text-[#ff0000] hover:underline"
                  >
                    ดูทั้งหมด..
                  </button>
                )}
              </div>
            </div>

            {filteredItems.length > 0 ? (
              <div className="grid grid-cols-1 gap-4 pt-3 sm:grid-cols-2 2xl:grid-cols-3 min-[2100px]:grid-cols-4">
                {filteredItems.map((item, idx) => {
                  const catName = categoryMap.get(item.categoryId)?.name ?? 'งานวิชาการ';
                  const bannerColor = BANNER_COLORS[idx % BANNER_COLORS.length];
                  const iconSrc = resolveMediaUrl(item.iconImageUrl);
                  const coverSrc = resolveMediaUrl(item.coverImageUrl);
                  const subSetting = submissionSettings[item.id];
                  const isSubmissionOpen = Boolean(subSetting?.enabled);
                  const teacherAlreadySubmitted = Boolean(submittedItemIds?.has(item.id));
                  return (
                    <article
                      key={item.id}
                      className={`group flex flex-col overflow-hidden rounded-[10px] border p-1.5 transition-colors ${
                        isSubmissionOpen
                          ? 'border-[#cbd5e1] bg-white hover:border-[#0058e0]/50'
                          : 'border-transparent hover:border-[#cbd5e1] hover:bg-[#f8fafc]'
                      }`}
                    >
                      <a
                        href={item.driveUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={() => handleOpenItem(item)}
                        className="block flex-1"
                      >
                        {/* Thumbnail Banner (Cover Photo if uploaded, or Flat Color Banner) */}
                        <div
                          style={coverSrc ? undefined : { backgroundColor: bannerColor }}
                          className="relative flex h-[112px] flex-col justify-between overflow-hidden rounded-[10px] p-3.5 text-white shadow-2xs"
                        >
                          {coverSrc && (
                            <>
                              <img
                                src={coverSrc}
                                alt={item.title}
                                className="absolute inset-0 h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                              />
                              <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/30 to-black/20" />
                            </>
                          )}

                          <div className="relative z-10 flex items-center justify-between gap-2">
                            <span className="rounded-[3px] bg-black/30 px-2 py-0.5 text-[11px] font-medium backdrop-blur-[1px]">
                              {item.code || `AC-${String(idx + 1).padStart(2, '0')}`}
                            </span>
                            <span className="inline-flex items-center gap-1 rounded-[3px] bg-black/30 px-2 py-0.5 text-[11px] backdrop-blur-[1px]">
                              <span>Google Drive</span>
                              <ExternalLink className="h-3 w-3" />
                            </span>
                          </div>

                          <div className="relative z-10 flex items-end justify-between gap-2">
                            <span className="line-clamp-1 text-[12px] font-medium text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.4)]">
                              {catName}
                            </span>
                            {iconSrc ? (
                              <img
                                src={iconSrc}
                                alt={item.title}
                                className="h-11 w-11 shrink-0 object-contain drop-shadow-[0_2px_4px_rgba(0,0,0,0.3)] transition-transform group-hover:scale-105"
                              />
                            ) : (
                              <WorkIcon
                                name={item.icon}
                                className="h-11 w-11 drop-shadow-[0_2px_4px_rgba(0,0,0,0.28)] transition-transform group-hover:scale-105"
                              />
                            )}
                          </div>
                        </div>

                        {/* Card Caption Below Thumbnail */}
                        <div className="px-1 pt-2 pb-1">
                          <h3 className="line-clamp-2 text-[15px] leading-snug font-medium text-[#1b1b1b] group-hover:text-[#0058e0]">
                            {item.title}
                          </h3>
                          {item.description && (
                            <p className="mt-0.5 line-clamp-2 text-[13px] leading-snug text-[#555]">
                              {item.description}
                            </p>
                          )}
                          <p className="mt-1 text-[12px] text-[#ff0000]">
                            {item.responsible || 'กลุ่มบริหารงานวิชาการ'} • ({' '}
                            {formatThaiDate(item.updatedAt)} )
                          </p>
                        </div>
                      </a>

                      {isSubmissionOpen && onRequestSubmitWork && (
                        <div className="mt-1.5 flex items-center justify-between gap-2 border-t border-[#e2e8f0] px-1 pt-2 pb-0.5">
                          <div className="min-w-0 text-[12px] text-[#475569]">
                            {teacherAlreadySubmitted ? (
                              <span className="inline-flex items-center gap-1 font-medium text-[#0f6741]">
                                <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                                <span className="truncate">ส่งงานแล้ว</span>
                              </span>
                            ) : (
                              <span className="truncate font-medium text-[#0f6741]">
                                เปิดรับส่งงาน
                                {subSetting?.deadline
                                  ? ` · ส่งถึง ${formatThaiIsoDate(subSetting.deadline, true)}`
                                  : ''}
                              </span>
                            )}
                          </div>
                          <button
                            type="button"
                            onClick={() => onRequestSubmitWork(item)}
                            className="inline-flex h-8 shrink-0 cursor-pointer items-center gap-1.5 rounded-[6px] bg-[#0f6741] px-3 text-[12.5px] font-medium whitespace-nowrap text-white transition-colors hover:bg-[#0b5233]"
                          >
                            <Upload className="h-3.5 w-3.5" />
                            <span>{teacherAlreadySubmitted ? 'ส่งเพิ่มเติม' : 'ส่งงาน'}</span>
                          </button>
                        </div>
                      )}
                    </article>
                  );
                })}
              </div>
            ) : (
              <div className="mt-4 flex flex-col items-center justify-center rounded-[10px] border border-[#dce3ec] bg-[#f8fafc] px-6 py-12 text-center">
                <SearchX className="h-10 w-10 text-[#386188]" />
                <p className="mt-3 text-[15px] font-medium text-[#1b1b1b]">
                  ไม่พบรายการที่ค้นหา
                </p>
                <p className="mt-1 text-[13px] text-[#64748b]">
                  ลองค้นหาด้วยคำสั้น ๆ เช่น ปพ.5, หลักสูตร, ตารางสอน หรือกดแสดงทั้งหมด
                </p>
                <button
                  type="button"
                  onClick={resetFilters}
                  className="mt-4 cursor-pointer rounded-[5px] bg-[#0058e0] px-4 py-2 text-[14px] font-medium text-white hover:bg-[#0044b3]"
                >
                  แสดงทั้งหมด
                </button>
              </div>
            )}
          </div>
        </section>

        {/* RIGHT SIDEBAR */}
        <aside className="order-2 min-w-0 space-y-4 lg:order-3">
          {/* 1. Login / Signed-In Portal Banner (Teachers & Admin) */}
          <button
            type="button"
            onClick={onOpenAdmin}
            className="flex w-full cursor-pointer items-center justify-between gap-3 rounded-full border-2 border-[#0077cc] bg-white px-4 py-2 text-left shadow-xs transition-colors hover:bg-[#f0f7ff]"
          >
            <PortalIcon variant="admin-login" className="h-12 w-12" />
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[15.5px] leading-tight font-bold text-[#1b1b1b]">
                {authRole === 'teacher' && currentTeacherName
                  ? currentTeacherName
                  : authRole === 'admin'
                    ? 'ผู้ดูแลระบบ (Admin)'
                    : 'เข้าสู่ระบบ'}
              </span>
              <span className="block truncate text-[12px] text-[#64748b]">
                {authRole === 'teacher'
                  ? 'พื้นที่ครู · ส่งงาน / ประวัติการส่ง'
                  : authRole === 'admin'
                    ? 'จัดการระบบและติดตามการส่งงาน'
                    : 'สำหรับครู และ ผู้ดูแลระบบ'}
              </span>
            </span>
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#0058e0] text-white">
              <ChevronRight className="h-4 w-4" />
            </span>
          </button>

          {/* 2. BLOCK 1: กลุ่มบริหารงานวิชาการ (Hierarchical Org Chart matching school board, excluding ครูมยุรา & ครูรณ) */}
          {academicUnit && (
            <section className="overflow-hidden rounded-[8px] border border-[#dce3ec] bg-white shadow-2xs">
              <button
                type="button"
                onClick={() => setAcademicOpen((prev) => !prev)}
                style={{ backgroundColor: academicUnit.color || '#006BFF' }}
                className="flex w-full cursor-pointer items-center gap-2.5 px-3 py-2.5 text-left text-white transition-opacity hover:opacity-95"
              >
                {resolveMediaUrl(academicUnit.iconImageUrl) ? (
                  <img
                    src={resolveMediaUrl(academicUnit.iconImageUrl)}
                    alt={academicUnit.name}
                    className="h-10 w-10 shrink-0 object-contain drop-shadow-[0_1px_2px_rgba(0,0,0,0.25)]"
                  />
                ) : (
                  <PortalIcon
                    variant="academic-default"
                    className="h-9 w-9 drop-shadow-[0_1px_2px_rgba(0,0,0,0.25)]"
                  />
                )}
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[15px] leading-tight font-semibold">
                    {academicUnit.name}
                  </span>
                  <span className="block text-[11px] text-white/85">
                    บุคลากร {buildAcademicOrgChart(academicUnit).totalMembers} คน • {academicUnit.tasks.length} งาน
                  </span>
                </span>
                <ChevronDown
                  className={`h-4 w-4 shrink-0 transition-transform ${
                    academicOpen ? 'rotate-180' : ''
                  }`}
                />
              </button>

              {academicOpen && (
                <div>
                  <AcademicOrgChart
                    academicUnit={academicUnit}
                    schoolLogoUrl={settings.logoUrl}
                    resolveMediaUrl={resolveMediaUrl}
                    variant="sidebar"
                    onSelectMember={(member) =>
                      setSelectedMemberModal({
                        unitName: academicUnit.name,
                        member,
                      })
                    }
                  />

                  <div className="space-y-1.5 border-t border-[#e2edf8] bg-white px-2.5 py-2">
                    {academicGeneralTasks.length > 0 && (
                      <button
                        type="button"
                        onClick={() => setSelectedUnitModal(academicUnit)}
                        className="flex w-full cursor-pointer items-center justify-between gap-2 rounded-lg border border-[#dce3ec] bg-[#f8fafc] px-2.5 py-2 text-left text-[12.5px] font-medium text-[#1b1b1b] transition-colors hover:border-[#0058e0] hover:bg-[#eff6ff] hover:text-[#0058e0]"
                      >
                        <span className="flex items-center gap-1.5">
                          <Briefcase className="h-3.5 w-3.5 text-[#0058e0]" />
                          <span>งานส่วนกลาง ({academicGeneralTasks.length} งาน)</span>
                        </span>
                        <ChevronRight className="h-4 w-4 shrink-0 text-[#64748b]" />
                      </button>
                    )}

                    <div className="text-right">
                      <button
                        type="button"
                        onClick={() => setSelectedUnitModal(academicUnit)}
                        className="inline-flex cursor-pointer items-center gap-1 px-1 text-[12px] font-medium text-[#0058e0] hover:underline"
                      >
                        <Maximize2 className="h-3 w-3" />
                        <span>ดูโครงสร้างและงานทั้งหมด</span>
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </section>
          )}

          {/* 3. BLOCK 2 (User Requested): ทั้ง 8 กลุ่มสาระการเรียนรู้ (Interactive Dropdown!) */}
          {subjectGroups.length > 0 && (
            <section className="overflow-hidden rounded-[8px] border border-[#dce3ec] bg-white shadow-2xs">
              <button
                type="button"
                onClick={() => setSubjectDropdownOpen((prev) => !prev)}
                className="flex w-full cursor-pointer items-center gap-2.5 bg-[#0f6741] px-3 py-2.5 text-left text-white transition-opacity hover:opacity-95"
              >
                <PortalIcon
                  variant="eight-subjects"
                  className="h-9 w-9 drop-shadow-[0_1px_2px_rgba(0,0,0,0.25)]"
                />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[15px] leading-tight font-semibold">
                    ทั้ง 8 กลุ่มสาระการเรียนรู้
                  </span>
                  <span className="block text-[11px] text-white/85">
                    คลิกเลือกดูรูปบุคลากรและงานแต่ละกลุ่ม
                  </span>
                </span>
                <ChevronDown
                  className={`h-4 w-4 shrink-0 transition-transform ${
                    subjectDropdownOpen ? 'rotate-180' : ''
                  }`}
                />
              </button>

              {subjectDropdownOpen && (
                <div className="divide-y divide-[#eef2f7]">
                  {subjectGroups.map((group) => {
                    const isOpen = expandedSubjectId === group.id;
                    const groupIconSrc = resolveMediaUrl(group.iconImageUrl);
                    return (
                      <div key={group.id}>
                        <button
                          type="button"
                          onClick={() =>
                            setExpandedSubjectId((prev) => (prev === group.id ? null : group.id))
                          }
                          className={`flex w-full cursor-pointer items-center gap-2.5 px-3 py-2.5 text-left transition-colors hover:bg-[#f8fafc] ${
                            isOpen ? 'bg-[#f0f7ff]' : 'bg-white'
                          }`}
                        >
                          {groupIconSrc ? (
                            <img
                              src={groupIconSrc}
                              alt={group.shortName}
                              className="h-8 w-8 shrink-0 object-contain"
                            />
                          ) : (
                            <SubjectGroupIcon groupId={group.id} className="h-8 w-8" />
                          )}
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-[13.5px] font-medium text-[#1b1b1b]">
                              {group.shortName || group.name}
                            </span>
                            <span className="block text-[11px] text-[#64748b]">
                              บุคลากร {group.members.length} • งาน {group.tasks.length}
                            </span>
                          </span>
                          <ChevronDown
                            className={`h-4 w-4 shrink-0 text-[#64748b] transition-transform ${
                              isOpen ? 'rotate-180 text-[#0058e0]' : ''
                            }`}
                          />
                        </button>

                        {isOpen && (
                          <div className="space-y-2 border-t border-[#e2e8f0] bg-[#fafcff] px-2.5 py-2.5">
                            {/* Compact Clickable Members in this Subject Group */}
                            {group.members.length > 0 ? (
                              <div className="space-y-1.5">
                                {group.members.map((member) => {
                                  const pSrc = resolveMediaUrl(member.photoUrl);
                                  return (
                                    <button
                                      key={member.id}
                                      type="button"
                                      onClick={() =>
                                        setSelectedMemberModal({
                                          unitName: group.name,
                                          member,
                                        })
                                      }
                                      className="group flex w-full cursor-pointer items-center gap-2.5 rounded-lg border border-[#e2e8f0] bg-white p-2 text-left transition-colors hover:border-[#0058e0] hover:bg-[#eff6ff]"
                                    >
                                      <span className="h-10 w-10 shrink-0 self-start overflow-hidden rounded-full border border-[#cbd5e1] bg-[#f1f5f9]">
                                        {pSrc ? (
                                          <img
                                            src={pSrc}
                                            alt={member.fullName}
                                            className="h-full w-full object-cover"
                                          />
                                        ) : (
                                          <span className="flex h-full w-full items-center justify-center text-[#64748b]">
                                            <User className="h-5 w-5" />
                                          </span>
                                        )}
                                      </span>
                                      <span className="min-w-0 flex-1">
                                        <span className="block truncate text-[13px] font-semibold text-[#1b1b1b] group-hover:text-[#0058e0]">
                                          {member.fullName}
                                        </span>
                                        <MemberPositionList
                                          position={member.position}
                                          variant="sidebar"
                                        />
                                      </span>
                                      <ChevronRight className="h-4 w-4 shrink-0 text-[#94a3b8] group-hover:text-[#0058e0]" />
                                    </button>
                                  );
                                })}
                              </div>
                            ) : (
                              <p className="rounded-lg border border-dashed border-[#cbd5e1] bg-white px-2.5 py-2 text-[12px] text-[#64748b]">
                                ยังไม่มีรายชื่อบุคลากร (เพิ่มในหน้าแอดมิน)
                              </p>
                            )}

                            {/* Compact Click-to-View Tasks Button (opens modal instead of long list) */}
                            <button
                              type="button"
                              onClick={() => setSelectedUnitModal(group)}
                              className="flex w-full cursor-pointer items-center justify-between gap-2 rounded-lg border border-[#0058e0]/25 bg-[#e6f2ff] px-3 py-2 text-left text-[12.5px] font-medium text-[#0058e0] transition-colors hover:bg-[#0058e0] hover:text-white"
                            >
                              <span className="flex items-center gap-1.5">
                                <Briefcase className="h-3.5 w-3.5 shrink-0" />
                                <span>
                                  ดูงานและเอกสารของกลุ่มสาระฯ ({group.tasks.length} งาน)
                                </span>
                              </span>
                              <ChevronRight className="h-4 w-4 shrink-0" />
                            </button>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          )}

          {/* 4. Colorful Quick-Action Buttons (supporting Custom Uploaded Icons) */}
          <section className="overflow-hidden rounded-[8px] border border-[#dce3ec] bg-white">
            <button
              type="button"
              onClick={() => setQuickLinksOpen((prev) => !prev)}
              className="flex w-full cursor-pointer items-center justify-between bg-[#386188] px-3 py-2 text-white"
            >
              <span className="text-[16px] font-medium">เมนูลัดงานวิชาการ</span>
              <ChevronDown
                className={`h-4 w-4 transition-transform ${quickLinksOpen ? 'rotate-180' : ''}`}
              />
            </button>

            {quickLinksOpen && (
              <div className="space-y-2 p-2.5">
                {activeItems.map((item, idx) => {
                  const bg = BANNER_COLORS[idx % BANNER_COLORS.length];
                  const iconSrc = resolveMediaUrl(item.iconImageUrl);
                  return (
                    <a
                      key={`quick-${item.id}`}
                      href={item.driveUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={() => handleOpenItem(item)}
                      style={{ backgroundColor: bg }}
                      className="flex items-center gap-2.5 rounded-[5px] p-2 text-white transition-opacity hover:opacity-90"
                    >
                      {iconSrc ? (
                        <img
                          src={iconSrc}
                          alt={item.title}
                          className="h-[34px] w-[34px] shrink-0 object-contain drop-shadow-[0_1px_2px_rgba(0,0,0,0.28)]"
                        />
                      ) : (
                        <WorkIcon
                          name={item.icon}
                          className="h-[34px] w-[34px] drop-shadow-[0_1px_2px_rgba(0,0,0,0.28)]"
                        />
                      )}
                      <span className="line-clamp-1 flex-1 text-[14.5px] leading-[20px] font-medium">
                        {item.title}
                      </span>
                    </a>
                  );
                })}
              </div>
            )}
          </section>

          {/* 5. REAL Interactive ปฏิทินกิจกรรม Thai B.E. Calendar Widget */}
          <section className="overflow-hidden rounded-[10px] border border-[#dce3ec] bg-white">
            <h2 className="bg-[#386188] px-3 py-2 text-center text-[18px] font-medium text-white">
              ปฏิทินกิจกรรม
            </h2>
            <div className="p-2.5">
              {/* Month Bar (#4335A7) */}
              <div className="flex items-center justify-between rounded-t-[4px] bg-[#4335A7] px-2.5 py-1.5 text-[13px] font-bold text-white">
                <button
                  type="button"
                  onClick={handlePrevMonth}
                  aria-label="เดือนก่อนหน้า"
                  className="cursor-pointer rounded p-0.5 hover:bg-white/20"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <span>
                  {THAI_MONTHS[calMonth]} {calYear + 543}
                </span>
                <button
                  type="button"
                  onClick={handleNextMonth}
                  aria-label="เดือนถัดไป"
                  className="cursor-pointer rounded p-0.5 hover:bg-white/20"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>

              {/* Weekday Header & Clickable Event Dates */}
              <table className="w-full border-collapse text-center text-[12px]">
                <thead>
                  <tr className="bg-[#FFF6E9] font-bold">
                    {THAI_WEEKDAYS.map((day, idx) => (
                      <th
                        key={day}
                        className={`border border-white py-1 ${
                          idx === 0
                            ? 'text-[#ff0000]'
                            : idx === 6
                              ? 'text-[#009aff]'
                              : 'text-[#363636]'
                        }`}
                      >
                        {day}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {Array.from({ length: calendarCells.length / 7 }).map((_, rowIdx) => (
                    <tr key={rowIdx}>
                      {calendarCells.slice(rowIdx * 7, rowIdx * 7 + 7).map((day, colIdx) => {
                        if (day === null) {
                          return <td key={colIdx} className="border border-white bg-white py-1" />;
                        }
                        const iso = toIsoDate(calYear, calMonth, day);
                        const dayEvents = eventsByDay.get(day) || [];
                        const hasEvents = dayEvents.length > 0;
                        const isSelected = selectedDateIso === iso;
                        const isToday =
                          day === today.getDate() &&
                          calMonth === today.getMonth() &&
                          calYear === today.getFullYear();

                        return (
                          <td key={colIdx} className="border border-white p-0">
                            <button
                              type="button"
                              onClick={() =>
                                setSelectedDateIso((prev) => (prev === iso ? null : iso))
                              }
                              title={
                                hasEvents
                                  ? dayEvents.map((e) => e.title).join(' / ')
                                  : formatThaiIsoDate(iso)
                              }
                              className={`relative flex h-8 w-full cursor-pointer flex-col items-center justify-center font-medium transition-colors ${
                                isSelected
                                  ? 'bg-[#0058e0] font-bold text-white'
                                  : hasEvents
                                    ? 'bg-[#fde68a] font-bold text-[#1b1b1b] hover:bg-[#fcd34d]'
                                    : isToday
                                      ? 'bg-[#f9a8d4] font-bold text-[#1b1b1b]'
                                      : 'bg-[#DCE4C9] text-[#1b1b1b] hover:bg-[#c9d6ad]'
                              }`}
                            >
                              <span>{day}</span>
                              {hasEvents && (
                                <span
                                  style={{
                                    backgroundColor: isSelected
                                      ? '#ffffff'
                                      : dayEvents[0].color || '#0058e0',
                                  }}
                                  className="mt-0.5 h-1.5 w-1.5 rounded-full"
                                />
                              )}
                            </button>
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>

              {/* Event List Below Calendar */}
              <div className="mt-3 border-t border-[#e2e8f0] pt-2.5">
                <div className="mb-2 flex items-center justify-between gap-2">
                  <span className="text-[12px] font-semibold text-[#386188]">
                    {selectedDateIso
                      ? `กิจกรรมวันที่ ${formatThaiIsoDate(selectedDateIso, true)}`
                      : `กิจกรรมเดือน${THAI_MONTHS[calMonth]} (${monthEvents.length})`}
                  </span>
                  {selectedDateIso && (
                    <button
                      type="button"
                      onClick={() => setSelectedDateIso(null)}
                      className="cursor-pointer text-[11.5px] font-medium text-[#0058e0] hover:underline"
                    >
                      ดูทั้งเดือน
                    </button>
                  )}
                </div>

                {visibleCalendarEvents.length > 0 ? (
                  <div className="space-y-2">
                    {visibleCalendarEvents.map((evt) => {
                      const imgSrc = resolveMediaUrl(evt.imageUrl);
                      return (
                        <button
                          key={evt.id}
                          type="button"
                          onClick={() => setSelectedEventModal(evt)}
                          className="flex w-full cursor-pointer items-start gap-2 rounded-[6px] border border-[#e2e8f0] bg-[#f8fafc] p-2 text-left transition-colors hover:border-[#0058e0] hover:bg-[#eff6ff]"
                        >
                          <span
                            style={{ backgroundColor: evt.color || '#0058e0' }}
                            className="mt-0.5 w-1 self-stretch rounded-full"
                          />
                          {imgSrc && (
                            <img
                              src={imgSrc}
                              alt={evt.title}
                              className="h-10 w-10 shrink-0 rounded-[4px] object-cover"
                            />
                          )}
                          <div className="min-w-0 flex-1">
                            <p className="text-[11px] font-semibold text-[#ff0000]">
                              {formatThaiIsoDate(evt.eventDate, true)}
                              {evt.endDate && evt.endDate !== evt.eventDate
                                ? ` – ${formatThaiIsoDate(evt.endDate, true)}`
                                : ''}
                            </p>
                            <p className="line-clamp-2 text-[12.5px] leading-snug font-medium text-[#1b1b1b]">
                              {evt.title}
                            </p>
                            {evt.timeText && (
                              <p className="mt-0.5 text-[11px] text-[#64748b]">{evt.timeText}</p>
                            )}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                ) : (
                  <p className="py-2 text-center text-[12px] text-[#64748b]">
                    ไม่มีกิจกรรมใน{selectedDateIso ? 'วันที่เลือก' : 'เดือนนี้'}
                  </p>
                )}
              </div>
            </div>
          </section>
        </aside>
      </main>

      {/* 5. Royal-Blue Footer (#0058e0) */}
      <footer className="mt-8 bg-[#0058e0] px-4 py-8 text-center text-[14px] text-white">
        <div className="mx-auto w-full space-y-1.5">
          <p className="font-semibold">
            {settings.departmentName || 'กลุ่มบริหารงานวิชาการ'} {settings.schoolName}
          </p>
          <p className="text-[#D7EBFF]">
            {settings.affiliation || 'สำนักงานเขตพื้นที่การศึกษามัธยมศึกษาศรีสะเกษ ยโสธร'}
            {settings.address ? ` • ${settings.address}` : ''}
          </p>
          <div className="flex flex-wrap items-center justify-center gap-4 pt-2 text-[13px] text-[#D7EBFF]">
            <a
              href="http://www.worakhun.ac.th/mainpage"
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-white hover:underline"
            >
              เว็บไซต์หลักโรงเรียน
            </a>
            <span>•</span>
            <button
              type="button"
              onClick={onOpenAdmin}
              className="cursor-pointer hover:text-white hover:underline"
            >
              เข้าสู่ระบบ (ครู / ผู้ดูแลระบบ)
            </button>
          </div>
        </div>
      </footer>

      {/* Read-Only Modal: Unit Detail (Academic Affairs or Subject Group) */}
      {selectedUnitModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-[1px]"
          role="dialog"
          aria-modal="true"
          onClick={(e) => {
            if (e.target === e.currentTarget) setSelectedUnitModal(null);
          }}
        >
          <div
            className={`flex max-h-[92vh] w-full flex-col overflow-hidden rounded-2xl border border-[#dce3ec] bg-white shadow-2xl ${
              selectedUnitModal.unitType === 'academic' ? 'max-w-6xl' : 'max-w-3xl'
            }`}
          >
            <div
              style={{ backgroundColor: selectedUnitModal.color || '#0058e0' }}
              className="flex items-center justify-between gap-3 px-5 py-4 text-white"
            >
              <div className="flex items-center gap-3">
                {resolveMediaUrl(selectedUnitModal.iconImageUrl) && (
                  <img
                    src={resolveMediaUrl(selectedUnitModal.iconImageUrl)}
                    alt={selectedUnitModal.name}
                    className="h-11 w-11 shrink-0 object-contain drop-shadow-[0_1px_2px_rgba(0,0,0,0.25)]"
                  />
                )}
                <div>
                  <h3 className="text-[18px] font-bold">{selectedUnitModal.name}</h3>
                  {selectedUnitModal.description && (
                    <p className="text-[12.5px] text-white/90">{selectedUnitModal.description}</p>
                  )}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedUnitModal(null)}
                aria-label="ปิดหน้าต่าง"
                className="cursor-pointer rounded-lg p-1.5 text-white hover:bg-white/20"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex-1 space-y-5 overflow-y-auto p-5">
              {selectedUnitModal.unitType === 'academic' ? (
                <AcademicOrgChart
                  academicUnit={selectedUnitModal}
                  schoolLogoUrl={settings.logoUrl}
                  resolveMediaUrl={resolveMediaUrl}
                  variant="full"
                  onSelectMember={(member) =>
                    setSelectedMemberModal({
                      unitName: selectedUnitModal.name,
                      member,
                    })
                  }
                />
              ) : (
                <div>
                  <h4 className="mb-3 text-[15px] font-semibold text-[#0058e0]">
                    บุคลากร / ผู้ดูแล ({selectedUnitModal.members.length} คน)
                  </h4>
                  {selectedUnitModal.members.length > 0 ? (
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      {selectedUnitModal.members.map((member) => {
                        const pSrc = resolveMediaUrl(member.photoUrl);
                        return (
                          <div
                            key={member.id}
                            className="rounded-xl border border-[#dce3ec] bg-[#f8fafc] p-3"
                          >
                            <div className="flex items-start gap-3">
                              <div className="h-16 w-16 shrink-0 overflow-hidden rounded-full border border-[#cbd5e1] bg-white">
                                {pSrc ? (
                                  <img
                                    src={pSrc}
                                    alt={member.fullName}
                                    className="h-full w-full object-cover"
                                  />
                                ) : (
                                  <div className="flex h-full w-full items-center justify-center text-[#94a3b8]">
                                    <User className="h-8 w-8" />
                                  </div>
                                )}
                              </div>
                              <div className="min-w-0 flex-1">
                                <p className="text-[14.5px] font-semibold text-[#1b1b1b]">
                                  {member.fullName}
                                </p>
                                <MemberPositionList position={member.position} variant="card" />
                              </div>
                            </div>
                            {member.tasks.length > 0 && (
                              <div className="mt-2.5 space-y-1.5 border-t border-[#e2e8f0] pt-2.5">
                                {member.tasks.map((task) => (
                                  <TaskLinkRow key={task.id} task={task} />
                                ))}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    <p className="text-[13px] text-[#64748b]">ยังไม่มีรายชื่อบุคลากรในกลุ่มนี้</p>
                  )}
                </div>
              )}

              <div>
                <h4 className="mb-3 text-[15px] font-semibold text-[#0058e0]">
                  งานและเอกสารทั้งหมดในกลุ่มนี้ ({selectedUnitModal.tasks.length} งาน)
                </h4>
                {selectedUnitModal.tasks.length > 0 ? (
                  <div className="space-y-2">
                    {selectedUnitModal.tasks.map((task) => (
                      <TaskLinkRow key={task.id} task={task} />
                    ))}
                  </div>
                ) : (
                  <p className="text-[13px] text-[#64748b]">ยังไม่มีรายการงานในกลุ่มนี้</p>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Read-Only Modal: Single Member Detail */}
      {selectedMemberModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-[1px]"
          role="dialog"
          aria-modal="true"
          onClick={(e) => {
            if (e.target === e.currentTarget) setSelectedMemberModal(null);
          }}
        >
          <div className="w-full max-w-md overflow-hidden rounded-2xl border border-[#dce3ec] bg-white shadow-2xl">
            <div className="flex items-center justify-between bg-[#0058e0] px-5 py-3.5 text-white">
              <span className="text-[15px] font-semibold">{selectedMemberModal.unitName}</span>
              <button
                type="button"
                onClick={() => setSelectedMemberModal(null)}
                aria-label="ปิดหน้าต่าง"
                className="cursor-pointer rounded-lg p-1 text-white hover:bg-white/20"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="space-y-4 p-5">
              <div className="flex flex-col items-center text-center">
                <div className="h-32 w-32 overflow-hidden rounded-full border-2 border-[#0099ff] bg-[#f1f5f9] shadow-sm">
                  {selectedMemberModal.member.photoUrl ? (
                    <img
                      src={
                        selectedMemberModal.member.photoUrl.startsWith('/assets/')
                          ? selectedMemberModal.member.photoUrl
                          : resolveMediaUrl(selectedMemberModal.member.photoUrl)
                      }
                      alt={selectedMemberModal.member.fullName}
                      referrerPolicy="no-referrer"
                      className={`h-full w-full object-cover object-center ${
                        selectedMemberModal.member.photoUrl.startsWith('/assets/org/')
                          ? 'scale-[1.12]'
                          : ''
                      }`}
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center text-[#94a3b8]">
                      <User className="h-14 w-14" />
                    </div>
                  )}
                </div>
                <h3 className="mt-3 text-[18px] font-bold text-[#1b1b1b]">
                  {selectedMemberModal.member.fullName}
                </h3>
                <MemberPositionList
                  position={selectedMemberModal.member.position}
                  variant="modal"
                />
              </div>

              <div>
                <h4 className="mb-2 text-[13.5px] font-semibold text-[#386188]">
                  หน้าที่และงานที่รับผิดชอบ ({selectedMemberModal.member.tasks.length})
                </h4>
                {selectedMemberModal.member.tasks.length > 0 ? (
                  <div className="space-y-2">
                    {selectedMemberModal.member.tasks.map((task) => (
                      <TaskLinkRow key={task.id} task={task} />
                    ))}
                  </div>
                ) : (
                  <p className="text-[13px] text-[#64748b]">ยังไม่มีรายการงานที่ระบุไว้</p>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Read-Only Modal: Calendar Event Detail */}
      {selectedEventModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-[1px]"
          role="dialog"
          aria-modal="true"
          onClick={(e) => {
            if (e.target === e.currentTarget) setSelectedEventModal(null);
          }}
        >
          <div className="w-full max-w-md overflow-hidden rounded-2xl border border-[#dce3ec] bg-white shadow-2xl">
            <div
              style={{ backgroundColor: selectedEventModal.color || '#0058e0' }}
              className="flex items-center justify-between gap-2 px-5 py-3.5 text-white"
            >
              <div className="flex items-center gap-2">
                <CalendarIcon className="h-4 w-4" />
                <span className="text-[15px] font-semibold">รายละเอียดกิจกรรม</span>
              </div>
              <button
                type="button"
                onClick={() => setSelectedEventModal(null)}
                aria-label="ปิดหน้าต่าง"
                className="cursor-pointer rounded-lg p-1 text-white hover:bg-white/20"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {resolveMediaUrl(selectedEventModal.imageUrl) && (
              <div className="max-h-56 w-full overflow-hidden bg-[#f1f5f9]">
                <img
                  src={resolveMediaUrl(selectedEventModal.imageUrl)}
                  alt={selectedEventModal.title}
                  className="h-full max-h-56 w-full object-cover"
                />
              </div>
            )}

            <div className="space-y-3 p-5">
              <h3 className="text-[17px] leading-snug font-bold text-[#1b1b1b]">
                {selectedEventModal.title}
              </h3>

              <div className="space-y-1.5 rounded-xl border border-[#e2e8f0] bg-[#f8fafc] p-3 text-[13px] text-[#334155]">
                <div className="flex items-center gap-2">
                  <CalendarIcon className="h-4 w-4 shrink-0 text-[#0058e0]" />
                  <span>
                    {formatThaiIsoDate(selectedEventModal.eventDate)}
                    {selectedEventModal.endDate &&
                    selectedEventModal.endDate !== selectedEventModal.eventDate
                      ? ` ถึง ${formatThaiIsoDate(selectedEventModal.endDate)}`
                      : ''}
                  </span>
                </div>
                {selectedEventModal.timeText && (
                  <div className="flex items-center gap-2">
                    <Clock className="h-4 w-4 shrink-0 text-[#0058e0]" />
                    <span>{selectedEventModal.timeText}</span>
                  </div>
                )}
                {selectedEventModal.location && (
                  <div className="flex items-center gap-2">
                    <MapPin className="h-4 w-4 shrink-0 text-[#0058e0]" />
                    <span>{selectedEventModal.location}</span>
                  </div>
                )}
              </div>

              {selectedEventModal.description && (
                <p className="text-[13.5px] leading-relaxed text-[#475569]">
                  {selectedEventModal.description}
                </p>
              )}

              {selectedEventModal.linkUrl && (
                <a
                  href={selectedEventModal.linkUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-xl bg-[#0058e0] px-4 text-[14px] font-medium text-white hover:bg-[#0044b3]"
                >
                  <span>เปิดเอกสาร / รายละเอียดเพิ่มเติม</span>
                  <ExternalLink className="h-4 w-4" />
                </a>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
