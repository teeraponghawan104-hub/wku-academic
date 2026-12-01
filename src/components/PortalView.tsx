import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowUpRight,
  Lock,
  Megaphone,
  Search,
  SearchX,
  Star,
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

export const PortalView: React.FC<PortalViewProps> = ({ data, onOpenAdmin }) => {
  const { settings, categories, items } = data;
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const searchInputRef = useRef<HTMLInputElement>(null);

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

  const handleOpenItem = (item: WorkItem) => {
    void api.trackClick(item.id);
  };

  const resetFilters = () => {
    setSearchQuery('');
    setSelectedCategory('all');
  };

  return (
    <div className="flex min-h-screen flex-col bg-[#F4F7FB] text-[#0B2149]">
      {/* Royal Blue & Gold Header */}
      <header className="relative overflow-hidden border-b-[3px] border-[#EAB308] bg-gradient-to-br from-[#081D47] via-[#0B2559] to-[#133B8A] text-white">
        <div className="mx-auto max-w-6xl px-4 pt-6 pb-12 sm:px-6 sm:pt-8 sm:pb-14">
          <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-4 sm:gap-5">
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
                  size={80}
                  inverted
                />
              </div>

              <div className="min-w-0">
                <div className="inline-flex items-center gap-2 rounded-full border border-[#F5C43D]/40 bg-[#081D47]/55 px-3 py-1 text-xs font-medium text-[#FDE68A]">
                  <span>{settings.departmentName || 'กลุ่มบริหารงานวิชาการ'}</span>
                  {settings.academicYear && (
                    <>
                      <span className="text-[#F5C43D]/60">•</span>
                      <span>{settings.academicYear}</span>
                    </>
                  )}
                </div>
                <h1 className="font-display mt-2 text-2xl leading-tight font-bold tracking-tight text-white sm:text-3xl">
                  {settings.schoolName}
                </h1>
                <p className="mt-1 text-sm text-blue-100/90 sm:text-base">
                  {settings.heroTitle}
                  {settings.heroSubtitle ? ` — ${settings.heroSubtitle}` : ''}
                </p>
              </div>
            </div>

            <div className="flex items-center justify-end self-start sm:self-center">
              <button
                type="button"
                onClick={onOpenAdmin}
                className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-white/25 bg-white/10 px-4 py-2.5 text-sm font-medium text-white transition-colors hover:border-[#F5C43D]/70 hover:bg-white/20"
              >
                <Lock className="h-4 w-4 text-[#F5C43D]" />
                <span>หน้าแอดมิน</span>
              </button>
            </div>
          </div>
        </div>
      </header>

      {/* Floating Search & Category Pill Dock */}
      <section className="relative z-10 mx-auto -mt-6 w-full max-w-6xl px-4 sm:px-6">
        <div className="rounded-2xl border border-[#DCE4F2] bg-white p-3.5 shadow-[0_12px_32px_-12px_rgba(11,37,89,0.16)] sm:p-4">
          <div className="relative flex items-center">
            <Search className="pointer-events-none absolute left-3.5 h-5 w-5 text-[#47608E]" />
            <input
              ref={searchInputRef}
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="ค้นหางานวิชาการ เช่น ปพ.5, หลักสูตร, ตารางสอน, วิจัย... (กด /)"
              aria-label="ค้นหารายการงานวิชาการ"
              className="h-11 w-full rounded-xl border border-[#D4DFEF] bg-[#F8FAFD] pr-10 pl-11 text-sm text-[#0B2149] placeholder-[#6B7FA3] transition-colors focus:border-[#15429C] focus:bg-white focus:outline-none sm:text-[15px]"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="ล้างคำค้นหา"
                className="absolute right-2.5 flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg text-[#5B7096] transition-colors hover:bg-[#E7EEF9] hover:text-[#0B2149]"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>

          <div className="no-scrollbar mt-3 flex items-center gap-2 overflow-x-auto pb-0.5 sm:flex-wrap sm:overflow-visible">
            <button
              type="button"
              onClick={() => {
                setSelectedCategory('all');
                if (isSearching) setSearchQuery('');
              }}
              className={`shrink-0 cursor-pointer rounded-full px-3.5 py-1.5 text-xs font-medium transition-colors sm:text-sm ${
                !isSearching && selectedCategory === 'all'
                  ? 'bg-[#15429C] text-white shadow-sm'
                  : 'bg-[#F1F5FB] text-[#3B527E] hover:bg-[#E3ECF9] hover:text-[#0B2149]'
              }`}
            >
              ทั้งหมด ({activeItems.length})
            </button>

            {categories.map((cat) => {
              const count = categoryCounts.get(cat.id) ?? 0;
              const active = !isSearching && selectedCategory === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => {
                    setSelectedCategory(cat.id);
                    if (isSearching) setSearchQuery('');
                  }}
                  className={`shrink-0 cursor-pointer rounded-full px-3.5 py-1.5 text-xs font-medium transition-colors sm:text-sm ${
                    active
                      ? 'bg-[#15429C] text-white shadow-sm'
                      : 'bg-[#F1F5FB] text-[#3B527E] hover:bg-[#E3ECF9] hover:text-[#0B2149]'
                  }`}
                >
                  {cat.name} ({count})
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* Main Content */}
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6 sm:py-8">
        {/* Announcement Strip */}
        {settings.announcementEnabled && settings.announcementText?.trim() && (
          <div className="mb-6 flex items-start gap-3 rounded-xl border border-[#F5C43D]/80 bg-[#FFFBEB] px-4 py-3 text-sm text-[#78350F] shadow-xs">
            <Megaphone className="mt-0.5 h-4 w-4 shrink-0 text-[#D97706]" />
            <p className="leading-relaxed">
              {settings.announcementLabel ? (
                <span className="mr-2 font-semibold text-[#92400E]">
                  [{settings.announcementLabel}]
                </span>
              ) : null}
              {settings.announcementText}
            </p>
          </div>
        )}

        {/* Search / Active Filter Summary */}
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-lg font-semibold text-[#0B2149] sm:text-xl">
              {isSearching
                ? `ผลการค้นหา "${searchQuery.trim()}"`
                : selectedCategory === 'all'
                  ? 'เมนูงานบริหารวิชาการทั้งหมด'
                  : categoryMap.get(selectedCategory)?.name ?? 'รายการงาน'}
            </h2>
            <p className="text-xs text-[#5B7096] sm:text-sm">
              {isSearching
                ? `พบ ${filteredItems.length} รายการจากทุกหมวดหมู่ — คลิกที่ปุ่มเมนูเพื่อเปิดไฟล์ Google Drive`
                : `ทั้งหมด ${filteredItems.length} เมนู — คลิกเพื่อเปิดไฟล์หรือโฟลเดอร์ Google Drive`}
            </p>
          </div>

          {(isSearching || selectedCategory !== 'all') && (
            <button
              type="button"
              onClick={resetFilters}
              className="cursor-pointer rounded-lg border border-[#D4DFEF] bg-white px-3 py-1.5 text-xs font-medium text-[#15429C] transition-colors hover:bg-[#EEF3FC]"
            >
              แสดงทุกเมนู
            </button>
          )}
        </div>

        {/* Unified 4-Column Square App-Menu Grid */}
        {filteredItems.length > 0 ? (
          <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-3 sm:gap-5 lg:grid-cols-4">
            {filteredItems.map((item) => {
              const catName = categoryMap.get(item.categoryId)?.name ?? 'งานวิชาการ';
              return (
                <a
                  key={item.id}
                  href={item.driveUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => handleOpenItem(item)}
                  title={
                    item.description
                      ? `${item.title} — ${item.description}`
                      : item.title
                  }
                  className="app-btn group relative flex min-h-[168px] flex-col items-center justify-between rounded-2xl border border-[#DCE4F2] bg-white p-3.5 text-center shadow-[0_4px_14px_-4px_rgba(11,37,89,0.08)] hover:border-[#15429C]/45 sm:aspect-square sm:p-5"
                >
                  {/* Top Row: Category Pill + Featured / Arrow */}
                  <div className="flex w-full items-center justify-between gap-1.5">
                    <span className="max-w-[78%] truncate rounded-full bg-[#F1F5FB] px-2.5 py-0.5 text-[11px] font-medium text-[#47608E]">
                      {catName}
                    </span>
                    <div className="flex shrink-0 items-center gap-1">
                      {item.featured && (
                        <span
                          title="เมนูแนะนำ"
                          className="inline-flex h-5 w-5 items-center justify-center rounded-full border border-[#F5C43D]/70 bg-[#FEF3C7] text-[#B45309]"
                        >
                          <Star className="h-3 w-3 fill-current" />
                        </span>
                      )}
                      <ArrowUpRight className="h-4 w-4 text-[#8CA0C2] transition-colors group-hover:text-[#15429C]" />
                    </div>
                  </div>

                  {/* Centerpiece: Prominent Square-Rounded Icon */}
                  <div className="app-btn-icon my-2 flex h-14 w-14 items-center justify-center rounded-2xl bg-[#EEF3FC] text-[#15429C] ring-1 ring-[#15429C]/15 group-hover:bg-[#15429C] group-hover:text-white group-hover:ring-[#15429C] sm:h-16 sm:w-16">
                    <WorkIcon name={item.icon} className="h-7 w-7 sm:h-8 sm:w-8" />
                  </div>

                  {/* Bottom: Menu Title & Short Caption */}
                  <div className="w-full">
                    <h3 className="font-display line-clamp-2 text-sm leading-snug font-semibold text-[#0B2149] group-hover:text-[#15429C] sm:text-[15px]">
                      {item.title}
                    </h3>
                    {item.description ? (
                      <p className="mt-1 line-clamp-1 text-[11px] text-[#5B7096] sm:text-xs">
                        {item.description}
                      </p>
                    ) : (
                      <p className="mt-1 text-[11px] text-[#7A8FB3] sm:text-xs">
                        อัปเดต {formatThaiDate(item.updatedAt)}
                      </p>
                    )}
                  </div>
                </a>
              );
            })}
          </div>
        ) : (
          <div className="flex flex-col items-center justify-center rounded-2xl border border-[#DCE4F2] bg-white px-6 py-14 text-center shadow-xs">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[#EEF3FC] text-[#15429C]">
              <SearchX className="h-7 w-7" />
            </div>
            <h3 className="font-display mt-4 text-base font-semibold text-[#0B2149]">
              ไม่พบรายการที่ค้นหา
            </h3>
            <p className="mt-1 max-w-md text-sm text-[#5B7096]">
              ลองค้นหาด้วยคำสั้น ๆ เช่น ปพ.5, หลักสูตร, ตารางสอน หรือกดปุ่มด้านล่างเพื่อแสดงเมนูทั้งหมด
            </p>
            <button
              type="button"
              onClick={resetFilters}
              className="mt-5 cursor-pointer rounded-xl bg-[#15429C] px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-[#0F337A]"
            >
              แสดงเมนูทั้งหมด
            </button>
          </div>
        )}
      </main>

      {/* Navy & Gold Footer */}
      <footer className="mt-auto border-t-[3px] border-[#EAB308] bg-[#081D47] text-blue-100/90">
        <div className="mx-auto flex max-w-6xl flex-col gap-2 px-4 py-5 text-xs sm:flex-row sm:items-center sm:justify-between sm:px-6 sm:text-sm">
          <div className="font-medium text-white">
            {settings.schoolName} · {settings.departmentName || 'กลุ่มบริหารงานวิชาการ'}
          </div>
          <div className="text-blue-200/80">
            {settings.affiliation || 'คลิกเมนูเพื่อเปิดเอกสารและแบบฟอร์ม Google Drive โดยตรง'}
          </div>
        </div>
      </footer>
    </div>
  );
};
