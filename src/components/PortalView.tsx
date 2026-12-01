import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ExternalLink, Search, X } from 'lucide-react';
import type { Category, PublicPortalData, WorkItem } from '../types';
import { analyzeDriveUrl, formatThaiDate, matchesSearchQuery } from '../lib/driveUtils';
import { SchoolCrest } from '../lib/icons';
import { api } from '../lib/api';

interface PortalViewProps {
  data: PublicPortalData;
  onOpenAdmin: () => void;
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
    const hasQuery = query.trim().length > 0;
    return items.filter((item) => {
      if (!hasQuery) {
        if (filter === 'featured' && !item.featured) return false;
        if (filter !== 'all' && filter !== 'featured' && item.categoryId !== filter) return false;
      }
      if (!hasQuery) return true;
      const cat = categoryMap.get(item.categoryId)?.name || '';
      return matchesSearchQuery(
        [item.title, item.description, item.code, item.responsible, item.badge, cat],
        query,
      );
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
    ...(featuredCount > 0 ? [{ id: 'featured', label: 'งานใช้บ่อย' }] : []),
    ...categories.map((c) => ({ id: c.id, label: c.name })),
  ];

  const singleTitle =
    query.trim()
      ? `ผลการค้นหา “${query.trim()}”`
      : filter === 'featured'
        ? 'งานใช้บ่อย'
        : categoryMap.get(filter)?.name || '';

  return (
    <div className="flex min-h-screen flex-col bg-[#f6f5f1] text-[#1f2933]">
      {/* Left-aligned clean institutional header */}
      <header className="border-b border-[#dcdad3] bg-white">
        <div className="mx-auto flex max-w-5xl flex-col items-start justify-between gap-4 px-4 py-6 sm:flex-row sm:items-center sm:px-6">
          <div className="flex items-center gap-4">
            <SchoolCrest
              logoUrl={settings.logoUrl}
              shortName={settings.schoolShortName}
              size={56}
            />
            <div>
              <h1 className="text-[24px] leading-[32px] font-semibold text-[#1f2933]">
                {settings.departmentName} {settings.schoolName}
              </h1>
              <p className="mt-1 text-[14px] leading-[20px] text-[#667085]">
                {settings.affiliation}
                {settings.academicYear ? ` • ${settings.academicYear}` : ''}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onOpenAdmin}
            className="shrink-0 cursor-pointer rounded-[6px] border border-[#c8c5bc] bg-white px-4 py-2 text-[14px] leading-[20px] font-medium text-[#1f2933] transition-colors duration-150 hover:bg-[#f6f5f1]"
          >
            จัดการลิงก์
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto w-full max-w-5xl flex-1 space-y-6 px-4 py-6 sm:px-6">
        {/* Announcement notice */}
        {settings.announcementEnabled && settings.announcementText && (
          <div className="rounded-[6px] border border-[#dcdad3] border-l-4 border-l-[#0f766e] bg-white p-4">
            <p className="text-[14px] leading-[20px] text-[#1f2933]">
              <strong className="font-semibold text-[#0f766e]">
                {settings.announcementLabel || 'ประกาศ'}:
              </strong>{' '}
              {settings.announcementText}
            </p>
          </div>
        )}

        {/* Search & Category Filter Box */}
        <section className="space-y-4 rounded-[6px] border border-[#dcdad3] bg-white p-4">
          <div className="relative max-w-md">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#667085]" />
            <input
              ref={searchRef}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="ค้นหาชื่องาน หรือผู้รับผิดชอบ"
              className="h-10 w-full rounded-[6px] border border-[#c8c5bc] bg-white pr-8 pl-10 text-[16px] leading-[24px] text-[#1f2933] placeholder:text-[#667085] focus:border-[#0f766e] focus:outline-none"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery('')}
                aria-label="ล้างคำค้นหา"
                className="absolute top-1/2 right-2 -translate-y-1/2 cursor-pointer rounded-[4px] p-1 text-[#667085] hover:bg-[#f6f5f1] hover:text-[#1f2933]"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>

          <nav aria-label="หมวดหมู่งาน" className="flex flex-wrap gap-2">
            {pills.map((p) => {
              const active = filter === p.id;
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setFilter(p.id)}
                  className={`cursor-pointer rounded-[6px] border px-4 py-2 text-[14px] leading-[20px] font-medium transition-colors duration-150 ${
                    active
                      ? 'border-[#0f766e] bg-[#0f766e] text-white'
                      : 'border-[#c8c5bc] bg-white text-[#1f2933] hover:bg-[#f6f5f1]'
                  }`}
                >
                  {p.label}
                </button>
              );
            })}
          </nav>
        </section>

        {/* Document Directory Tables */}
        {filtered.length === 0 ? (
          <div className="rounded-[6px] border border-[#dcdad3] bg-white p-6">
            <p className="text-[16px] leading-[24px] font-medium text-[#1f2933]">
              ไม่พบรายการที่ค้นหา
            </p>
            <p className="mt-1 text-[14px] leading-[20px] text-[#667085]">
              ลองค้นหาด้วยคำอื่น หรือล้างตัวกรองเพื่อดูรายการทั้งหมด
            </p>
            <button
              type="button"
              onClick={() => {
                setQuery('');
                setFilter('all');
              }}
              className="mt-4 cursor-pointer rounded-[6px] bg-[#0f766e] px-4 py-2 text-[14px] leading-[20px] font-medium text-white transition-colors duration-150 hover:bg-[#115e59]"
            >
              ล้างตัวกรอง
            </button>
          </div>
        ) : groups ? (
          <div className="space-y-6">
            {groups.map(({ cat, list }) => (
              <DocumentTableSection key={cat.id} title={cat.name} list={list} />
            ))}
          </div>
        ) : (
          <DocumentTableSection title={singleTitle} list={filtered} />
        )}
      </main>

      {/* Clean Footer */}
      <footer className="border-t border-[#dcdad3] bg-white">
        <div className="mx-auto flex max-w-5xl flex-col items-start justify-between gap-2 px-4 py-4 text-[14px] leading-[20px] text-[#667085] sm:flex-row sm:items-center sm:px-6">
          <p>
            {settings.schoolName} • {settings.address}
          </p>
          <p className="shrink-0">อัปเดตล่าสุด {formatThaiDate(updatedAt)}</p>
        </div>
      </footer>
    </div>
  );
}

function DocumentTableSection({ title, list }: { title: string; list: WorkItem[] }) {
  return (
    <section>
      <div className="mb-2 flex items-baseline justify-between gap-4">
        <h2 className="text-[16px] leading-[24px] font-semibold text-[#1f2933]">{title}</h2>
        <span className="shrink-0 text-[14px] leading-[20px] text-[#667085]">
          {list.length} รายการ
        </span>
      </div>

      <div className="overflow-x-auto rounded-[6px] border border-[#dcdad3] bg-white">
        <table className="w-full min-w-[640px] border-collapse text-left">
          <thead>
            <tr className="border-b border-[#dcdad3] bg-[#fafaf8] text-[14px] leading-[20px] font-medium text-[#667085]">
              <th className="px-4 py-2">ชื่องาน / เอกสาร</th>
              <th className="w-48 px-4 py-2">ผู้รับผิดชอบ</th>
              <th className="w-36 px-4 py-2">รูปแบบ</th>
              <th className="w-40 px-4 py-2 text-right">ลิงก์</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#e8e6df]">
            {list.map((item) => {
              const drive = analyzeDriveUrl(item.driveUrl);
              return (
                <tr key={item.id} className="hover:bg-[#fafaf8]">
                  <td className="px-4 py-4 align-top">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-[16px] leading-[24px] font-medium text-[#1f2933]">
                        {item.title}
                      </span>
                      {item.badge && (
                        <span className="rounded-[4px] border border-[#0f766e] bg-[#f0fdfa] px-2 py-0.5 text-[14px] leading-[20px] text-[#0f766e]">
                          {item.badge}
                        </span>
                      )}
                    </div>
                    {item.description && (
                      <p className="mt-1 text-[14px] leading-[20px] text-[#667085]">
                        {item.description}
                      </p>
                    )}
                  </td>
                  <td className="px-4 py-4 align-top text-[14px] leading-[20px] text-[#667085]">
                    {item.responsible || '-'}
                  </td>
                  <td className="px-4 py-4 align-top text-[14px] leading-[20px] text-[#667085]">
                    {drive.shortLabel}
                  </td>
                  <td className="px-4 py-4 align-top text-right">
                    <a
                      href={item.driveUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={() => api.trackClick(item.id)}
                      className="inline-flex items-center gap-2 whitespace-nowrap rounded-[6px] bg-[#0f766e] px-4 py-2 text-[14px] leading-[20px] font-medium text-white transition-colors duration-150 hover:bg-[#115e59]"
                    >
                      <span>{drive.kind === 'folder' ? 'เปิดโฟลเดอร์' : 'เปิดไฟล์'}</span>
                      <ExternalLink className="h-4 w-4" />
                    </a>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}
