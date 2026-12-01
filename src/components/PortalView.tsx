import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Lock, Megaphone, Search, X } from 'lucide-react';
import type { Category, PublicPortalData, WorkItem } from '../types';
import { analyzeDriveUrl, formatThaiDate } from '../lib/driveUtils';
import { SchoolCrest, WorkIcon } from '../lib/icons';
import { api } from '../lib/api';

interface PortalViewProps {
  data: PublicPortalData;
  onOpenAdmin: () => void;
}

function badgeTone(badge: string) {
  if (badge.includes('ด่วน') || badge.includes('สำคัญ')) {
    return 'bg-[#FEE2E2] text-[#B91C1C]';
  }
  return 'bg-[#FEF3C7] text-[#92400E]';
}

function WorkTile({ item }: { item: WorkItem }) {
  const drive = analyzeDriveUrl(item.driveUrl);

  return (
    <a
      href={item.driveUrl}
      target="_blank"
      rel="noopener noreferrer"
      title={item.description || item.title}
      onClick={() => api.trackClick(item.id)}
      className="tile group flex h-full flex-col items-center rounded-xl p-4 text-center focus:outline-none focus-visible:ring-2 focus-visible:ring-[#143E96] sm:p-5"
    >
      {item.badge && (
        <span
          className={`absolute top-2.5 right-2.5 rounded px-1.5 py-0.5 text-[10.5px] font-medium ${badgeTone(item.badge)}`}
        >
          {item.badge}
        </span>
      )}

      <div className="tile-icon flex h-12 w-12 items-center justify-center rounded-xl sm:h-13 sm:w-13">
        <WorkIcon name={item.icon} className="h-6 w-6" strokeWidth={1.7} />
      </div>

      <h3 className="font-heading mt-3 line-clamp-2 [text-wrap:balance] text-[14px] leading-[1.4] font-semibold text-[#0F2147] group-hover:text-[#143E96] sm:text-[14.5px]">
        {item.title}
      </h3>

      <span className="mt-auto inline-flex items-center gap-1.5 pt-2.5 text-[11.5px] text-[#64748B]">
        <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: drive.accentDot }} />
        {drive.shortLabel}
      </span>
    </a>
  );
}

export function PortalView({ data, onOpenAdmin }: PortalViewProps) {
  const { settings, categories, items, updatedAt } = data;
  const [filter, setFilter] = useState<string>('all');
  const [query, setQuery] = useState('');
  const searchRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = document.activeElement?.tagName;
      if (e.key === '/' && tag !== 'INPUT' && tag !== 'TEXTAREA') {
        e.preventDefault();
        searchRef.current?.focus();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const categoryMap = useMemo(
    () => new Map<string, Category>(categories.map((c) => [c.id, c])),
    [categories],
  );

  const featuredCount = useMemo(() => items.filter((i) => i.featured).length, [items]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return items.filter((item) => {
      if (filter === 'featured' && !item.featured) return false;
      if (filter !== 'all' && filter !== 'featured' && item.categoryId !== filter) return false;
      if (!q) return true;
      const cat = categoryMap.get(item.categoryId)?.name || '';
      return [item.title, item.description, item.code, item.responsible, item.badge, cat]
        .join(' ')
        .toLowerCase()
        .includes(q);
    });
  }, [items, filter, query, categoryMap]);

  const groups = useMemo(() => {
    if (filter !== 'all' || query.trim()) return null;
    return categories
      .map((cat) => ({ cat, list: filtered.filter((i) => i.categoryId === cat.id) }))
      .filter((g) => g.list.length > 0);
  }, [filter, query, categories, filtered]);

  const pills: { id: string; label: string }[] = [
    { id: 'all', label: 'ทั้งหมด' },
    ...(featuredCount > 0 ? [{ id: 'featured', label: 'ใช้บ่อย' }] : []),
    ...categories.map((c) => ({ id: c.id, label: c.name })),
  ];

  const singleTitle =
    query.trim()
      ? `ผลการค้นหา “${query.trim()}”`
      : filter === 'featured'
        ? 'งานใช้บ่อย'
        : categoryMap.get(filter)?.name || '';

  return (
    <div className="flex min-h-screen flex-col bg-[#F3F6FB]">
      {/* ===== Official Header ===== */}
      <header className="border-b-2 border-[#E5B82E] bg-[#0B2559] text-white">
        {/* Top utility bar */}
        <div className="border-b border-white/10">
          <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-2 text-[12.5px] text-[#CBD9F2] sm:px-6">
            <span className="hidden truncate sm:inline">{settings.affiliation}</span>
            <span className="font-heading truncate font-medium text-white sm:hidden">
              {settings.schoolShortName} • {settings.departmentName}
            </span>
            <button
              type="button"
              onClick={onOpenAdmin}
              className="inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-lg border border-white/20 px-2.5 py-1 text-[12px] font-medium text-white transition-colors duration-150 hover:bg-white/10"
            >
              <Lock className="h-3 w-3" />
              หน้าแอดมิน
            </button>
          </div>
        </div>

        {/* Balanced identity band */}
        <div className="mx-auto flex max-w-6xl flex-col items-center gap-4 px-4 py-5 text-center sm:flex-row sm:px-6 sm:py-6 sm:text-left">
          <div className="flex h-[84px] w-[84px] shrink-0 items-center justify-center rounded-full bg-white ring-2 ring-[#E5B82E] sm:h-[92px] sm:w-[92px]">
            <SchoolCrest logoUrl={settings.logoUrl} shortName={settings.schoolShortName} size={68} />
          </div>

          <div className="min-w-0">
            <h1 className="font-heading text-[1.45rem] leading-snug font-bold sm:text-[1.75rem]">
              {settings.schoolName}
            </h1>
            <p className="font-heading mt-0.5 text-[14px] font-medium text-[#FCD34D] sm:text-[15px]">
              {settings.departmentName}
              {settings.academicYear ? ` • ${settings.academicYear}` : ''}
            </p>
            {settings.heroSubtitle && (
              <p className="mt-1 text-[13.5px] text-[#CBD9F2]">{settings.heroSubtitle}</p>
            )}
          </div>
        </div>
      </header>

      {/* ===== Clean Toolbar Bar ===== */}
      <div className="border-b border-[#E2E8F2] bg-white">
        <div className="mx-auto flex max-w-6xl flex-col gap-2.5 px-4 py-3 sm:px-6 md:flex-row md:items-center md:gap-4">
          <div className="relative w-full shrink-0 md:w-72">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#64748B]" />
            <input
              ref={searchRef}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="ค้นหาชื่องาน เช่น ปพ.5, แผนการสอน..."
              className="h-10 w-full rounded-lg border border-[#CFD8E6] bg-[#F8FAFC] pr-8 pl-9 text-[14px] text-[#0F2147] placeholder:text-[#8A9BB8] focus:border-[#143E96] focus:bg-white focus:outline-none"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery('')}
                aria-label="ล้างคำค้นหา"
                className="absolute top-1/2 right-2 -translate-y-1/2 cursor-pointer rounded p-1 text-[#64748B] hover:bg-[#EAF0FA]"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>

          <nav
            aria-label="หมวดหมู่งาน"
            className="no-scrollbar flex items-center gap-1.5 overflow-x-auto md:flex-wrap md:overflow-visible"
          >
            {pills.map((p) => {
              const active = filter === p.id;
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setFilter(p.id)}
                  className={`font-heading h-8 shrink-0 cursor-pointer rounded-lg border px-3 text-[13px] font-medium transition-colors duration-150 ${
                    active
                      ? 'border-[#0B2559] bg-[#0B2559] text-white'
                      : 'border-[#D5DFEC] bg-white text-[#334155] hover:border-[#143E96] hover:text-[#143E96]'
                  }`}
                >
                  {p.label}
                </button>
              );
            })}
          </nav>
        </div>
      </div>

      {/* ===== Announcement ===== */}
      {settings.announcementEnabled && settings.announcementText && (
        <div className="mx-auto w-full max-w-6xl px-4 pt-5 sm:px-6">
          <div className="flex items-start gap-2.5 rounded-lg border border-[#EED382] bg-[#FFFBEB] px-3.5 py-2.5 text-[13.5px] text-[#5C4508] sm:items-center">
            <span className="inline-flex shrink-0 items-center gap-1 rounded bg-[#E5B82E] px-2 py-0.5 text-[12px] font-semibold text-[#3A2A00]">
              <Megaphone className="h-3.5 w-3.5" />
              {settings.announcementLabel || 'ประกาศ'}
            </span>
            <p className="leading-relaxed">{settings.announcementText}</p>
          </div>
        </div>
      )}

      {/* ===== Main Work Grid ===== */}
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6 sm:py-7">
        {filtered.length === 0 ? (
          <div className="rounded-xl border border-dashed border-[#C9D6EC] bg-white px-6 py-14 text-center">
            <p className="font-heading text-[16px] font-semibold text-[#0F2147]">ไม่พบงานที่ค้นหา</p>
            <p className="mt-1 text-[13.5px] text-[#64748B]">ลองใช้คำอื่น หรือดูงานทั้งหมด</p>
            <button
              type="button"
              onClick={() => {
                setQuery('');
                setFilter('all');
              }}
              className="mt-4 h-9 cursor-pointer rounded-lg bg-[#0B2559] px-4 text-[13.5px] font-medium text-white transition-colors duration-150 hover:bg-[#143E96]"
            >
              ดูงานทั้งหมด
            </button>
          </div>
        ) : groups ? (
          <div className="space-y-8">
            {groups.map(({ cat, list }) => (
              <section key={cat.id}>
                <SectionTitle title={cat.name} count={list.length} />
                <TileGrid list={list} />
              </section>
            ))}
          </div>
        ) : (
          <section>
            <SectionTitle title={singleTitle} count={filtered.length} />
            <TileGrid list={filtered} />
          </section>
        )}
      </main>

      {/* ===== Footer ===== */}
      <footer className="border-t border-[#D8E1EE] bg-white text-[12.5px] text-[#475569]">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-3 px-4 py-5 text-center sm:flex-row sm:px-6 sm:text-left">
          <div>
            <p className="font-heading font-semibold text-[#0F2147]">
              {settings.departmentName} {settings.schoolName}
            </p>
            <p className="mt-0.5 text-[#64748B]">{settings.address}</p>
          </div>
          <p className="shrink-0 text-[#64748B]">อัปเดตล่าสุด {formatThaiDate(updatedAt)}</p>
        </div>
      </footer>
    </div>
  );
}

function SectionTitle({ title, count }: { title: string; count: number }) {
  return (
    <div className="mb-3.5 flex items-baseline justify-between border-b border-[#E2E8F2] pb-2">
      <h2 className="font-heading text-[1.08rem] font-semibold text-[#0B2559] sm:text-[1.15rem]">
        {title}
      </h2>
      <span className="text-[12.5px] text-[#64748B]">{count} งาน</span>
    </div>
  );
}

function TileGrid({ list }: { list: WorkItem[] }) {
  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4">
      {list.map((item) => (
        <WorkTile key={item.id} item={item} />
      ))}
    </div>
  );
}
