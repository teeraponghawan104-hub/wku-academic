import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  FileEdit,
  FolderOpen,
  Search,
  SearchX,
  ShieldCheck,
  X,
} from 'lucide-react';
import { api } from '../lib/api';
import { formatThaiDate, matchesSearchQuery } from '../lib/driveUtils';
import { SchoolCrest, WorkIcon } from '../lib/icons';
import type { Category, PublicPortalData, WorkItem } from '../types';

interface PortalViewProps {
  data: PublicPortalData;
  onOpenAdmin: () => void;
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

const THAI_WEEKDAYS = ['อา.', 'จ.', 'อ.', 'พ.', 'พฤ.', 'ศ.', 'ส.'];

export const PortalView: React.FC<PortalViewProps> = ({ data, onOpenAdmin }) => {
  const { settings, categories, items, updatedAt } = data;
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const searchInputRef = useRef<HTMLInputElement>(null);

  const today = useMemo(() => new Date(), []);
  const [calYear, setCalYear] = useState(() => today.getFullYear());
  const [calMonth, setCalMonth] = useState(() => today.getMonth());

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (
        event.key === '/' &&
        document.activeElement?.tagName !== 'INPUT' &&
        document.activeElement?.tagName !== 'TEXTAREA'
      ) {
        event.preventDefault();
        searchInputRef.current?.focus();
      } else if (event.key === 'Escape' && document.activeElement === searchInputRef.current) {
        if (searchQuery) {
          setSearchQuery('');
        } else {
          searchInputRef.current?.blur();
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [searchQuery]);

  const categoryMap = useMemo(() => {
    const map = new Map<string, Category>();
    for (const cat of categories) {
      map.set(cat.id, cat);
    }
    return map;
  }, [categories]);

  const activeItems = useMemo(
    () => items.filter((item) => item.isPublished !== false),
    [items]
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
    [activeItems]
  );

  const featuredItems = useMemo(
    () => activeItems.filter((item) => item.featured || Boolean(item.badge)).slice(0, 6),
    [activeItems]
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
          searchQuery
        );
      }
      if (selectedCategory !== 'all' && item.categoryId !== selectedCategory) {
        return false;
      }
      return true;
    });
  }, [activeItems, categoryMap, isSearching, searchQuery, selectedCategory]);

  const calendarCells = useMemo(() => {
    const firstDay = new Date(calYear, calMonth, 1).getDay();
    const daysInMonth = new Date(calYear, calMonth + 1, 0).getDate();
    const cells: (number | null)[] = [];
    for (let i = 0; i < firstDay; i++) cells.push(null);
    for (let d = 1; d <= daysInMonth; d++) cells.push(d);
    while (cells.length % 7 !== 0) cells.push(null);
    return cells;
  }, [calYear, calMonth]);

  const handlePrevMonth = () => {
    if (calMonth === 0) {
      setCalMonth(11);
      setCalYear((y) => y - 1);
    } else {
      setCalMonth((m) => m - 1);
    }
  };

  const handleNextMonth = () => {
    if (calMonth === 11) {
      setCalMonth(0);
      setCalYear((y) => y + 1);
    } else {
      setCalMonth((m) => m + 1);
    }
  };

  const handleOpenItem = (item: WorkItem) => {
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

  return (
    <div className="flex min-h-screen flex-col bg-white text-[#1b1b1b]">
      {/* 1. Sky-Blue School Header Banner (#0099ff) */}
      <header className="bg-[#0099ff] text-white">
        <div className="mx-auto flex max-w-[1170px] items-center gap-4 px-4 py-3.5 sm:gap-5">
          <div className="hidden sm:block">
            <SchoolCrest
              logoUrl={settings.logoUrl}
              shortName={settings.schoolShortName}
              size={96}
              inverted
            />
          </div>
          <div className="sm:hidden">
            <SchoolCrest
              logoUrl={settings.logoUrl}
              shortName={settings.schoolShortName}
              size={76}
              inverted
            />
          </div>

          <div className="min-w-0 flex-1">
            <h1 className="inline-block border-b border-white pb-1 text-[20px] leading-tight font-bold text-white sm:text-[24px]">
              {settings.schoolName}
            </h1>
            <p className="mt-1 text-[13px] leading-snug text-white sm:text-[14px]">
              {settings.departmentName || 'กลุ่มบริหารงานวิชาการ'} •{' '}
              {settings.affiliation || 'สำนักงานเขตพื้นที่การศึกษามัธยมศึกษาศรีสะเกษ ยโสธร'}
            </p>
          </div>
        </div>
      </header>

      {/* 2. Sticky Royal-Blue Navbar (#0058e0) */}
      <nav className="sticky top-0 z-30 border-b border-[#0044b3] bg-[#0058e0] text-white shadow-xs">
        <div className="mx-auto flex max-w-[1170px] items-center justify-between gap-3 px-4">
          <div className="no-scrollbar flex items-center overflow-x-auto text-[14px] font-medium sm:text-[15px]">
            <button
              type="button"
              onClick={resetFilters}
              className={`shrink-0 cursor-pointer px-3.5 py-3.5 transition-colors hover:bg-[#0044b3] ${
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
                className={`shrink-0 cursor-pointer px-3.5 py-3.5 transition-colors hover:bg-[#0044b3] ${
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
              className="inline-flex shrink-0 items-center gap-1 px-3.5 py-3.5 transition-colors hover:bg-[#0044b3]"
            >
              <span>เว็บไซต์หลักโรงเรียน</span>
              <ExternalLink className="h-3.5 w-3.5 opacity-80" />
            </a>
          </div>

          {/* Thai Flag Badge */}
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
      <div className="mx-auto w-full max-w-[1170px] px-4 pt-3">
        <div className="overflow-hidden rounded-[5px] bg-[#0058e0] px-3 py-2 text-white">
          <div className="wko-marquee text-[15px] font-medium sm:text-[17px]">
            {marqueeMessage}
          </div>
        </div>
      </div>

      {/* 4. Main 3-Column Body (25% / 50% / 25% on Desktop) */}
      <main className="mx-auto grid w-full max-w-[1170px] flex-1 grid-cols-1 items-start gap-5 px-4 py-5 lg:grid-cols-12">
        {/* LEFT SIDEBAR (3 cols) */}
        <aside className="order-3 space-y-5 lg:order-1 lg:col-span-3">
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
                    <span className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-[3px] bg-[#0058e0] text-white">
                      <FolderOpen className="h-3 w-3" />
                    </span>
                    <span>งานวิชาการทั้งหมด</span>
                  </span>
                  <span className="text-xs text-[#64748b]">({activeItems.length})</span>
                </button>
              </li>
              {categories.map((cat, idx) => {
                const count = categoryCounts.get(cat.id) ?? 0;
                const active = !isSearching && selectedCategory === cat.id;
                const color = BANNER_COLORS[idx % BANNER_COLORS.length];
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
                        <span
                          style={{ backgroundColor: color }}
                          className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-[3px] text-[10px] font-bold text-white"
                        >
                          {idx + 1}
                        </span>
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
                    <div className="truncate text-[13px] font-medium leading-tight">
                      {link.label}
                    </div>
                    <div className="truncate text-[11px] text-white/80">{link.sub}</div>
                  </div>
                  <ExternalLink className="h-3.5 w-3.5 shrink-0 opacity-85" />
                </a>
              ))}
            </div>
          </section>

          {/* Box 3: สถิติระบบงานวิชาการ */}
          <section className="overflow-hidden rounded-[10px] border border-[#dce3ec] bg-white">
            <h2 className="bg-[#386188] px-3 py-2 text-center text-[18px] font-medium text-white">
              สถิติระบบงานวิชาการ
            </h2>
            <div className="divide-y divide-black/10 p-3 text-[13px]">
              <div className="flex items-center justify-between py-1.5">
                <span className="text-[#475569]">ปีการศึกษา</span>
                <span className="font-medium text-[#003399]">
                  {settings.academicYear || '2569'}
                </span>
              </div>
              <div className="flex items-center justify-between py-1.5">
                <span className="text-[#475569]">หมวดหมู่งาน</span>
                <span className="font-medium text-[#003399]">{categories.length} หมวด</span>
              </div>
              <div className="flex items-center justify-between py-1.5">
                <span className="text-[#475569]">รายการเอกสาร</span>
                <span className="font-medium text-[#003399]">{activeItems.length} รายการ</span>
              </div>
              <div className="flex items-center justify-between py-1.5">
                <span className="text-[#475569]">เปิดใช้งานสะสม</span>
                <span className="font-medium text-[#003399]">
                  {totalClicks.toLocaleString()} ครั้ง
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

        {/* CENTER CONTENT COLUMN (6 cols) */}
        <section className="order-1 space-y-6 lg:order-2 lg:col-span-6">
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

          {/* Section A: ประชาสัมพันธ์ / งานสำคัญ (News-row list) */}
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
                {featuredItems.map((item) => (
                  <li key={`feat-${item.id}`} className="py-2.5">
                    <a
                      href={item.driveUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={() => handleOpenItem(item)}
                      className="group flex items-start gap-2 text-[14px] leading-[24px] text-[#1b1b1b] hover:text-[#0058e0]"
                    >
                      <FileEdit className="mt-1 h-4 w-4 shrink-0 text-[#386188]" />
                      <span className="flex-1">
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
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Section B: คลังเอกสารและโฟลเดอร์ส่งงานวิชาการ (2-Column Gallery Cards) */}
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
              <div className="grid grid-cols-1 gap-4 pt-3 sm:grid-cols-2">
                {filteredItems.map((item, idx) => {
                  const catName = categoryMap.get(item.categoryId)?.name ?? 'งานวิชาการ';
                  const bannerColor = BANNER_COLORS[idx % BANNER_COLORS.length];
                  return (
                    <a
                      key={item.id}
                      href={item.driveUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={() => handleOpenItem(item)}
                      className="group block overflow-hidden rounded-[10px] border border-transparent p-1.5 transition-colors hover:border-[#cbd5e1] hover:bg-[#f8fafc]"
                    >
                      {/* Thumbnail Banner (matching ภาพกิจกรรม ratio) */}
                      <div
                        style={{ backgroundColor: bannerColor }}
                        className="relative flex h-[104px] flex-col justify-between overflow-hidden rounded-[10px] p-3.5 text-white shadow-2xs"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="rounded-[3px] bg-white/20 px-2 py-0.5 text-[11px] font-medium">
                            {item.code || `AC-${String(idx + 1).padStart(2, '0')}`}
                          </span>
                          <span className="inline-flex items-center gap-1 rounded-[3px] bg-black/20 px-2 py-0.5 text-[11px]">
                            <span>Google Drive</span>
                            <ExternalLink className="h-3 w-3" />
                          </span>
                        </div>

                        <div className="flex items-end justify-between gap-2">
                          <span className="line-clamp-1 text-[12px] font-medium text-white/95">
                            {catName}
                          </span>
                          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[6px] bg-white/15 transition-transform group-hover:scale-105">
                            <WorkIcon name={item.icon} className="h-5 w-5 text-white" />
                          </div>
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

        {/* RIGHT SIDEBAR (3 cols) */}
        <aside className="order-2 space-y-4 lg:order-3 lg:col-span-3">
          {/* 1. Admin Login Pill Banner (matching images/login.png) */}
          <button
            type="button"
            onClick={onOpenAdmin}
            className="flex w-full cursor-pointer items-center justify-between gap-3 rounded-full border-2 border-[#0077cc] bg-white px-4 py-2.5 text-left shadow-xs transition-colors hover:bg-[#f0f7ff]"
          >
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#e6f2ff] text-[#0058e0]">
              <ShieldCheck className="h-6 w-6" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[16px] leading-tight font-bold text-[#1b1b1b]">
                เข้าสู่ระบบผู้ดูแล
              </span>
              <span className="block truncate text-[12px] text-[#64748b]">
                Admin Login
              </span>
            </span>
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#0058e0] text-white">
              <ChevronRight className="h-4 w-4" />
            </span>
          </button>

          {/* 2. Stacked Colorful Quick-Action Buttons (.banner-four style) */}
          <div className="space-y-2">
            {activeItems.map((item, idx) => {
              const bg = BANNER_COLORS[idx % BANNER_COLORS.length];
              return (
                <a
                  key={`quick-${item.id}`}
                  href={item.driveUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => handleOpenItem(item)}
                  style={{ backgroundColor: bg }}
                  className="flex items-center gap-2.5 rounded-[5px] p-2.5 text-white transition-opacity hover:opacity-90"
                >
                  <span className="flex h-[34px] w-[34px] shrink-0 items-center justify-center rounded-[4px] bg-white/15">
                    <WorkIcon name={item.icon} className="h-5 w-5 text-white" />
                  </span>
                  <span className="line-clamp-1 flex-1 text-[15px] leading-[22px] font-medium">
                    {item.title}
                  </span>
                </a>
              );
            })}
          </div>

          {/* 3. ปฏิทินกิจกรรม Thai B.E. Calendar Widget */}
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

              {/* Weekday Header (#FFF6E9) & Day Cells (#DCE4C9) */}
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
                        const isToday =
                          day !== null &&
                          day === today.getDate() &&
                          calMonth === today.getMonth() &&
                          calYear === today.getFullYear();
                        return (
                          <td
                            key={colIdx}
                            className={`border border-white py-1 font-medium ${
                              day === null
                                ? 'bg-white'
                                : isToday
                                  ? 'bg-[#f9a8d4] font-bold text-[#1b1b1b]'
                                  : 'bg-[#DCE4C9] text-[#1b1b1b]'
                            }`}
                          >
                            {day ?? ''}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </aside>
      </main>

      {/* 5. Royal-Blue Footer (#0058e0) */}
      <footer className="mt-8 bg-[#0058e0] px-4 py-8 text-center text-[14px] text-white">
        <div className="mx-auto max-w-[1170px] space-y-1.5">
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
              เข้าสู่ระบบผู้ดูแล
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
};
