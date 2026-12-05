import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Calendar,
  ClipboardCheck,
  ExternalLink,
  Eye,
  EyeOff,
  FolderKanban,
  Link2,
  Plus,
  Search,
  Settings,
  Upload,
  Users,
} from 'lucide-react';
import type {
  AdminPortalData,
  Category,
  PortalSettings,
  WorkItem,
  WorkSubmissionSetting,
} from '../types';
import { analyzeDriveUrl, formatThaiDate, matchesSearchQuery } from '../lib/driveUtils';
import { SchoolCrest, WorkIcon } from '../lib/icons';
import { api } from '../lib/api';
import { WorkItemModal, type WorkItemSubmissionConfig } from './WorkItemModal';
import { AdminUnitsTab } from './AdminUnitsTab';
import { AdminCalendarTab } from './AdminCalendarTab';
import { AdminSubmissionsTab } from './AdminSubmissionsTab';
import { ImageUploadField } from './ImageUploadField';

interface AdminPanelProps {
  data: AdminPortalData;
  initialTab?: AdminTab;
  onDataChange: (next: AdminPortalData | ((prev: AdminPortalData) => AdminPortalData)) => void;
  onViewPublic: () => void;
  onLogout: () => void;
  onNotify: (message: string, tone?: 'success' | 'error') => void;
}

export type AdminTab = 'items' | 'submissions' | 'units' | 'calendar' | 'categories' | 'settings';

export function AdminPanel({
  data,
  initialTab = 'items',
  onDataChange,
  onViewPublic,
  onLogout,
  onNotify,
}: AdminPanelProps) {
  const [activeTab, setActiveTab] = useState<AdminTab>(initialTab);
  const [search, setSearch] = useState('');
  const [filterCat, setFilterCat] = useState('all');
  const [togglingSubId, setTogglingSubId] = useState<string | null>(null);

  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab]);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<WorkItem | null>(null);

  const [newCatName, setNewCatName] = useState('');
  const [newCatCode, setNewCatCode] = useState('');
  const [newCatDesc, setNewCatDesc] = useState('');
  const [newCatIconUrl, setNewCatIconUrl] = useState('');
  const [editingCatId, setEditingCatId] = useState<string | null>(null);
  const [editCatDraft, setEditCatDraft] = useState({
    code: '',
    name: '',
    description: '',
    iconImageUrl: '',
  });

  const [settingsDraft, setSettingsDraft] = useState<PortalSettings>(data.settings);
  const [savingSettings, setSavingSettings] = useState(false);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [savingPassword, setSavingPassword] = useState(false);

  const importInputRef = useRef<HTMLInputElement>(null);

  const categoryMap = useMemo(
    () => new Map(data.categories.map((cat) => [cat.id, cat])),
    [data.categories],
  );

  const stats = useMemo(() => {
    const published = data.items.filter((i) => i.isPublished).length;
    const hidden = data.items.length - published;
    const totalClicks = data.items.reduce((sum, i) => sum + (i.clicks || 0), 0);
    const sampleCount = data.items.filter((i) => i.isSample).length;
    const totalMembers = data.units.reduce((sum, u) => sum + u.members.length, 0);
    const openSubmissions = data.items.filter((i) => data.submissionSettings?.[i.id]?.enabled).length;
    return {
      total: data.items.length,
      published,
      hidden,
      totalClicks,
      sampleCount,
      totalMembers,
      openSubmissions,
    };
  }, [data.items, data.units, data.submissionSettings]);

  const filteredItems = useMemo(() => {
    return data.items.filter((item) => {
      if (filterCat !== 'all' && item.categoryId !== filterCat) return false;
      return matchesSearchQuery(
        [item.title, item.description, item.code, item.responsible, item.driveUrl, item.badge],
        search,
      );
    });
  }, [data.items, search, filterCat]);

  const nextAutoCode = useMemo(() => {
    const nextNum = data.items.length + 1;
    return `AC-${String(nextNum).padStart(2, '0')}`;
  }, [data.items.length]);

  const handleSubmissionSettingsChange = useCallback(
    (nextSettings: Record<string, WorkSubmissionSetting>) => {
      onDataChange((prev) => ({
        ...prev,
        submissionSettings: nextSettings,
      }));
    },
    [onDataChange],
  );

  const handleRelayStatusChange = useCallback(
    (active: boolean) => {
      onDataChange((prev) =>
        prev.driveRelayActive === active
          ? prev
          : {
              ...prev,
              driveRelayActive: active,
            },
      );
    },
    [onDataChange],
  );

  const handleSaveItem = async (
    payload: Partial<WorkItem>,
    editId?: string,
    submissionConfig?: WorkItemSubmissionConfig,
  ) => {
    if (editId) {
      const res = await api.updateItem(editId, payload);
      let nextData = res.data;
      if (submissionConfig) {
        const nextSettings = await api.updateSubmissionSetting(editId, submissionConfig);
        nextData = { ...nextData, submissionSettings: nextSettings };
      }
      onDataChange(nextData);
      onNotify('บันทึกการแก้ไขแล้ว');
    } else {
      const existingIds = new Set(data.items.map((i) => i.id));
      const res = await api.createItem(payload);
      let nextData = res.data;
      if (submissionConfig?.enabled) {
        const createdItem = nextData.items.find((i) => !existingIds.has(i.id));
        if (createdItem) {
          const nextSettings = await api.updateSubmissionSetting(createdItem.id, submissionConfig);
          nextData = { ...nextData, submissionSettings: nextSettings };
        }
      }
      onDataChange(nextData);
      onNotify('เพิ่มรายการแล้ว');
    }
  };

  const handleToggleSubmission = async (item: WorkItem) => {
    const current = data.submissionSettings?.[item.id];
    const nextEnabled = !current?.enabled;
    setTogglingSubId(item.id);
    try {
      const nextSettings = await api.updateSubmissionSetting(item.id, {
        enabled: nextEnabled,
        deadline: current?.deadline || '',
        note: current?.note || '',
        targetDriveUrl: current?.targetDriveUrl,
      });
      onDataChange({
        ...data,
        submissionSettings: nextSettings,
      });
      onNotify(
        nextEnabled
          ? `เปิดรับส่งงาน “${item.title}” แล้ว`
          : `ปิดรับส่งงาน “${item.title}” แล้ว`,
      );
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'ไม่สามารถเปลี่ยนสถานะรับส่งงานได้', 'error');
    } finally {
      setTogglingSubId(null);
    }
  };

  const handleTogglePublished = async (item: WorkItem) => {
    try {
      const res = await api.updateItem(item.id, { isPublished: !item.isPublished });
      onDataChange(res.data);
      onNotify(!item.isPublished ? `เปิดแสดง "${item.title}" แล้ว` : `ซ่อน "${item.title}" แล้ว`);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'ไม่สามารถเปลี่ยนสถานะได้', 'error');
    }
  };

  const handleDeleteItem = async (item: WorkItem) => {
    const confirmed = window.confirm(`ต้องการลบ "${item.title}" ใช่หรือไม่?`);
    if (!confirmed) return;
    try {
      const res = await api.deleteItem(item.id);
      onDataChange(res.data);
      onNotify(`ลบ "${item.title}" แล้ว`);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'ลบรายการไม่สำเร็จ', 'error');
    }
  };

  const handleMoveItem = async (indexInAll: number, direction: -1 | 1) => {
    const targetIndex = indexInAll + direction;
    if (targetIndex < 0 || targetIndex >= data.items.length) return;
    const reordered = [...data.items];
    const [moved] = reordered.splice(indexInAll, 1);
    reordered.splice(targetIndex, 0, moved);
    try {
      const res = await api.reorderItems(reordered.map((i) => i.id));
      onDataChange(res.data);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'จัดเรียงลำดับไม่สำเร็จ', 'error');
    }
  };

  const handleAddCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCatName.trim()) return;
    try {
      const res = await api.createCategory({
        code: newCatCode.trim() || String(data.categories.length + 1).padStart(2, '0'),
        name: newCatName.trim(),
        description: newCatDesc.trim(),
        iconImageUrl: newCatIconUrl.trim(),
      });
      onDataChange(res.data);
      setNewCatName('');
      setNewCatCode('');
      setNewCatDesc('');
      setNewCatIconUrl('');
      onNotify('เพิ่มหมวดหมู่แล้ว');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'เพิ่มหมวดหมู่ไม่สำเร็จ', 'error');
    }
  };

  const startEditCategory = (cat: Category) => {
    setEditingCatId(cat.id);
    setEditCatDraft({
      code: cat.code,
      name: cat.name,
      description: cat.description,
      iconImageUrl: cat.iconImageUrl || '',
    });
  };

  const handleSaveCategory = async (id: string) => {
    try {
      const res = await api.updateCategory(id, editCatDraft);
      onDataChange(res.data);
      setEditingCatId(null);
      onNotify('บันทึกหมวดหมู่แล้ว');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'แก้ไขหมวดหมู่ไม่สำเร็จ', 'error');
    }
  };

  const handleDeleteCategory = async (cat: Category) => {
    const count = data.items.filter((i) => i.categoryId === cat.id).length;
    const msg =
      count > 0
        ? `หมวดหมู่ "${cat.name}" มีงานอยู่ ${count} รายการ หากลบ งานจะถูกย้ายไปยังหมวดแรก ยืนยันหรือไม่?`
        : `ต้องการลบหมวดหมู่ "${cat.name}" ใช่หรือไม่?`;
    if (!window.confirm(msg)) return;
    try {
      const res = await api.deleteCategory(cat.id);
      onDataChange(res.data);
      onNotify('ลบหมวดหมู่แล้ว');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'ลบหมวดหมู่ไม่สำเร็จ', 'error');
    }
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingSettings(true);
    try {
      const next = await api.updateSettings(settingsDraft);
      onDataChange(next);
      setSettingsDraft(next.settings);
      onNotify('บันทึกข้อมูลแล้ว');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'บันทึกการตั้งค่าไม่สำเร็จ', 'error');
    } finally {
      setSavingSettings(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPassword !== confirmPassword) {
      onNotify('รหัสผ่านใหม่และยืนยันรหัสผ่านไม่ตรงกัน', 'error');
      return;
    }
    setSavingPassword(true);
    try {
      await api.changePassword(currentPassword, newPassword);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      const refreshed = await api.getAdminData();
      onDataChange(refreshed);
      onNotify('เปลี่ยนรหัสผ่านแล้ว');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'เปลี่ยนรหัสผ่านไม่สำเร็จ', 'error');
    } finally {
      setSavingPassword(false);
    }
  };

  const handleExport = async () => {
    try {
      const backup = await api.exportBackup();
      const blob = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `worakhun-academic-backup-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
      onNotify('ส่งออกไฟล์แล้ว');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'สำรองข้อมูลไม่สำเร็จ', 'error');
    }
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      const res = await api.importBackup(parsed);
      onDataChange(res.data);
      setSettingsDraft(res.data.settings);
      onNotify('นำเข้าไฟล์แล้ว');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'ไฟล์สำรองข้อมูลไม่ถูกต้อง', 'error');
    } finally {
      e.target.value = '';
    }
  };

  return (
    <div className="min-h-screen bg-[#f8fafc] text-[#1b1b1b]">
      {/* Admin Header */}
      <header className="border-b-[3px] border-[#0058e0] bg-[#0099ff] text-white">
        <div className="mx-auto flex w-full max-w-[1680px] flex-col items-start justify-between gap-4 px-4 py-4 sm:flex-row sm:items-center sm:px-6 lg:px-8">
          <div className="flex items-center gap-4">
            <SchoolCrest
              logoUrl={data.settings.logoUrl}
              shortName={data.settings.schoolShortName}
              size={48}
              inverted
            />
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="font-display text-[20px] leading-[28px] font-bold text-white sm:text-[22px]">
                  จัดการระบบงานวิชาการ
                </h1>
                <span className="rounded-full bg-white/20 px-2.5 py-0.5 text-[11.5px] font-medium text-white">
                  ผู้ดูแลระบบ (Admin)
                </span>
              </div>
              <p className="text-[13px] leading-[18px] text-white/95">
                {data.settings.schoolName}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onViewPublic}
              className="cursor-pointer rounded-xl border border-white/25 bg-white/10 px-4 py-2 text-[14px] leading-[20px] font-medium text-white transition-colors duration-150 hover:border-[#F5C43D]/70 hover:bg-white/20"
            >
              ดูหน้าเว็บ
            </button>
            <button
              type="button"
              onClick={onLogout}
              className="cursor-pointer rounded-xl border border-red-300/40 bg-red-500/20 px-4 py-2 text-[14px] leading-[20px] font-medium text-red-100 transition-colors duration-150 hover:bg-red-500/35"
            >
              ออกจากระบบ
            </button>
          </div>
        </div>

        {/* Clean Tab Bar with Icons & Count Badges */}
        <div className="border-t border-white/15 bg-white text-[#1b1b1b]">
          <div className="mx-auto flex w-full max-w-[1680px] gap-1 overflow-x-auto px-4 sm:px-6 lg:px-8">
            {[
              { id: 'items' as const, label: 'รายการลิงก์', count: stats.total, icon: Link2 },
              {
                id: 'submissions' as const,
                label: 'ติดตามการส่งงาน',
                count: stats.openSubmissions,
                icon: ClipboardCheck,
              },
              {
                id: 'units' as const,
                label: 'บุคลากรและรหัสครู',
                count: stats.totalMembers,
                icon: Users,
              },
              {
                id: 'calendar' as const,
                label: 'ปฏิทินกิจกรรม',
                count: data.calendarEvents.length,
                icon: Calendar,
              },
              {
                id: 'categories' as const,
                label: 'หมวดหมู่งาน',
                count: data.categories.length,
                icon: FolderKanban,
              },
              { id: 'settings' as const, label: 'ตั้งค่าระบบ', count: null, icon: Settings },
            ].map(({ id, label, count, icon: Icon }) => {
              const active = activeTab === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => {
                    setActiveTab(id);
                    if (id === 'settings') setSettingsDraft(data.settings);
                  }}
                  className={`inline-flex shrink-0 cursor-pointer items-center gap-2 border-b-2 px-3.5 py-3 text-[14px] leading-[20px] font-medium transition-colors duration-150 ${
                    active
                      ? 'border-[#0058e0] text-[#0058e0]'
                      : 'border-transparent text-[#64748b] hover:text-[#1b1b1b]'
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  <span>{label}</span>
                  {count !== null && (
                    <span
                      className={`rounded-full px-2 py-0.5 text-[11.5px] font-semibold ${
                        active ? 'bg-[#e6f2ff] text-[#0058e0]' : 'bg-[#f1f5f9] text-[#64748b]'
                      }`}
                    >
                      {count}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-[1680px] space-y-6 px-4 py-6 sm:px-6 lg:px-8">
        {data.authInfo.isDefaultPassword && (
          <div className="flex flex-col items-start justify-between gap-2 rounded-xl border border-[#dce3ec] border-l-4 border-l-[#0058e0] bg-white p-4 text-[14px] leading-[20px] text-[#1b1b1b] sm:flex-row sm:items-center">
            <span>
              ยังใช้รหัสผ่านเริ่มต้นอยู่ แนะนำให้เปลี่ยนรหัสผ่านใหม่ในแท็บ “ตั้งค่าระบบ”
            </span>
            <button
              type="button"
              onClick={() => {
                setActiveTab('settings');
                setSettingsDraft(data.settings);
              }}
              className="shrink-0 cursor-pointer font-medium text-[#0058e0] underline hover:text-[#0044b3]"
            >
              เปลี่ยนรหัสผ่าน
            </button>
          </div>
        )}

        {/* ================= TAB 1: WORK ITEMS ================= */}
        {activeTab === 'items' && (
          <div className="space-y-4">
            {/* 4 Compact Stat Cards (Live Usage + Menu Counts) */}
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div className="rounded-xl border border-[#dce3ec] bg-white p-4 shadow-2xs">
                <p className="text-xs font-medium text-[#64748b]">เข้าชมวันนี้ / สะสม</p>
                <p className="font-display mt-1 text-2xl font-bold text-[#0058e0]">
                  {(data.usageStats?.todayPageViews ?? 0).toLocaleString()}
                  <span className="ml-1.5 text-sm font-medium text-[#64748b]">
                    / {(data.usageStats?.totalPageViews ?? 0).toLocaleString()}
                  </span>
                </p>
              </div>
              <div className="rounded-xl border border-[#dce3ec] bg-white p-4 shadow-2xs">
                <p className="text-xs font-medium text-[#64748b]">ผู้เยี่ยมชมทั้งหมด</p>
                <p className="font-display mt-1 text-2xl font-bold text-[#0f6741]">
                  {(data.usageStats?.totalVisitors ?? 0).toLocaleString()}
                  <span className="ml-1 text-sm font-normal text-[#64748b]">คน</span>
                </p>
              </div>
              <div className="rounded-xl border border-[#dce3ec] bg-white p-4 shadow-2xs">
                <p className="text-xs font-medium text-[#64748b]">เมนูทั้งหมด (แสดง/ซ่อน)</p>
                <p className="font-display mt-1 text-2xl font-bold text-[#1b1b1b]">
                  {stats.total}
                  <span className="ml-1.5 text-sm font-normal text-[#64748b]">
                    ({stats.published}/{stats.hidden})
                  </span>
                </p>
              </div>
              <div className="rounded-xl border border-[#F5C43D]/70 bg-[#FFFBEB] p-4 shadow-2xs">
                <p className="text-xs font-medium text-[#92400E]">ยอดคลิกเอกสารสะสม</p>
                <p className="font-display mt-1 text-2xl font-bold text-[#B45309]">
                  {stats.totalClicks.toLocaleString()}
                </p>
              </div>
            </div>

            {/* Primary Add Action */}
            <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
              <p className="text-[14px] leading-[20px] text-[#64748b]">
                จัดการปุ่มเมนูที่จะแสดงบนหน้าหลักของโรงเรียน
              </p>

              <button
                type="button"
                onClick={() => {
                  setEditingItem(null);
                  setModalOpen(true);
                }}
                className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-xl bg-[#0058e0] px-4 text-[14px] leading-[20px] font-medium text-white transition-colors duration-150 hover:bg-[#0044b3]"
              >
                <Plus className="h-4 w-4" />
                <span>เพิ่มรายการ</span>
              </button>
            </div>

            {stats.sampleCount > 0 && (
              <div className="flex flex-col items-start justify-between gap-2 rounded-xl border border-[#dce3ec] border-l-4 border-l-[#0058e0] bg-white p-4 text-[14px] leading-[20px] text-[#1b1b1b] sm:flex-row sm:items-center">
                <span>
                  ยังมี {stats.sampleCount} รายการที่ใช้ลิงก์ตัวอย่าง — กด “แก้ไข” เพื่อวางลิงก์จริงของโรงเรียน
                </span>
                <span className="shrink-0 text-[#64748b]">
                  อัปเดต {formatThaiDate(data.updatedAt)}
                </span>
              </div>
            )}

            {/* Search & Category Filter */}
            <div className="flex flex-col gap-2 sm:flex-row">
              <div className="relative max-w-sm flex-1">
                <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#64748b]" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="ค้นหาชื่องาน หรือรหัส"
                  className="h-10 w-full rounded-xl border border-[#cbd5e1] bg-white pr-4 pl-10 text-[16px] leading-[24px] text-[#1b1b1b] placeholder:text-[#64748b] focus:border-[#0058e0] focus:outline-none"
                />
              </div>
              <select
                value={filterCat}
                onChange={(e) => setFilterCat(e.target.value)}
                className="h-10 rounded-xl border border-[#cbd5e1] bg-white px-4 text-[16px] leading-[24px] text-[#1b1b1b] focus:border-[#0058e0] focus:outline-none"
              >
                <option value="all">ทุกหมวดหมู่ ({data.items.length})</option>
                {data.categories.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.name}
                  </option>
                ))}
              </select>
            </div>

            {/* Wide Scrollable Table inside its own frame */}
            <div className="overflow-x-auto rounded-xl border border-[#dce3ec] bg-white">
              <table className="w-full min-w-[760px] border-collapse text-left">
                <thead>
                  <tr className="border-b border-[#dce3ec] bg-[#F8FAFD] text-[14px] leading-[20px] font-medium text-[#64748b]">
                    <th className="w-16 px-4 py-2 text-center">ลำดับ</th>
                    <th className="px-4 py-2">ชื่องาน</th>
                    <th className="w-40 px-4 py-2">หมวดหมู่</th>
                    <th className="w-36 px-4 py-2">ลิงก์ปลายทาง</th>
                    <th className="w-32 px-4 py-2 text-center">รับส่งงาน</th>
                    <th className="w-16 px-4 py-2 text-center">คลิก</th>
                    <th className="w-24 px-4 py-2 text-center">สถานะ</th>
                    <th className="w-32 px-4 py-2 text-right">จัดการ</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E6EDF7]">
                  {filteredItems.map((item) => {
                    const indexInAll = data.items.findIndex((i) => i.id === item.id);
                    const drive = analyzeDriveUrl(item.driveUrl);
                    const cat = categoryMap.get(item.categoryId);
                    const canReorder = !search.trim() && filterCat === 'all';

                    return (
                      <tr
                        key={item.id}
                        className={`hover:bg-[#F8FAFD] ${!item.isPublished ? 'opacity-60' : ''}`}
                      >
                        <td className="px-4 py-4 text-center align-top">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              disabled={!canReorder || indexInAll === 0}
                              onClick={() => handleMoveItem(indexInAll, -1)}
                              title="เลื่อนขึ้น"
                              className="cursor-pointer rounded-[4px] p-1 text-[#64748b] hover:bg-[#f8fafc] hover:text-[#1b1b1b] disabled:cursor-not-allowed disabled:opacity-30"
                            >
                              <ArrowUp className="h-4 w-4" />
                            </button>
                            <button
                              type="button"
                              disabled={!canReorder || indexInAll === data.items.length - 1}
                              onClick={() => handleMoveItem(indexInAll, 1)}
                              title="เลื่อนลง"
                              className="cursor-pointer rounded-[4px] p-1 text-[#64748b] hover:bg-[#f8fafc] hover:text-[#1b1b1b] disabled:cursor-not-allowed disabled:opacity-30"
                            >
                              <ArrowDown className="h-4 w-4" />
                            </button>
                          </div>
                        </td>

                        <td className="px-4 py-4 align-top">
                          <div className="flex items-start gap-3">
                            <div className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-xl">
                              {item.iconImageUrl ? (
                                <img
                                  src={item.iconImageUrl}
                                  alt={item.title}
                                  className="h-full w-full object-contain"
                                />
                              ) : (
                                <WorkIcon name={item.icon} className="h-9 w-9" />
                              )}
                            </div>
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="text-[15px] leading-[22px] font-medium text-[#1b1b1b]">
                                  {item.title}
                                </span>
                                {item.badge && (
                                  <span className="rounded-lg border border-[#0058e0]/30 bg-[#e6f2ff] px-2 py-0.5 text-[12px] leading-[18px] font-medium text-[#0058e0]">
                                    {item.badge}
                                  </span>
                                )}
                                {item.coverImageUrl && (
                                  <span className="rounded-lg border border-[#0f6741]/30 bg-[#ecfdf5] px-2 py-0.5 text-[11px] font-medium text-[#0f6741]">
                                    มีรูปปก
                                  </span>
                                )}
                              </div>
                              <p className="mt-0.5 text-[13px] leading-[18px] text-[#64748b]">
                                {item.responsible || '-'}
                              </p>
                            </div>
                          </div>
                        </td>

                        <td className="px-4 py-4 align-top text-[14px] leading-[20px] text-[#64748b]">
                          {cat ? cat.name : '-'}
                        </td>

                        <td className="px-4 py-4 align-top text-[14px] leading-[20px]">
                          <a
                            href={item.driveUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-[#0058e0] hover:underline"
                          >
                            <span>{drive.shortLabel}</span>
                            <ExternalLink className="h-4 w-4 shrink-0" />
                          </a>
                          {item.isSample && (
                            <span className="mt-1 block text-[14px] leading-[20px] text-[#64748b]">
                              (ลิงก์ตัวอย่าง)
                            </span>
                          )}
                        </td>

                        <td className="px-4 py-4 text-center align-top">
                          <button
                            type="button"
                            disabled={togglingSubId === item.id}
                            onClick={() => void handleToggleSubmission(item)}
                            className={`inline-flex cursor-pointer items-center gap-1 rounded-xl border px-2.5 py-1 text-[13px] font-medium whitespace-nowrap transition-colors disabled:opacity-50 ${
                              data.submissionSettings?.[item.id]?.enabled
                                ? 'border-[#0f6741]/35 bg-[#ecfdf5] text-[#0f6741] hover:bg-[#d1fae5]'
                                : 'border-[#cbd5e1] bg-white text-[#64748b] hover:bg-[#f8fafc] hover:text-[#1b1b1b]'
                            }`}
                          >
                            <Upload className="h-3.5 w-3.5" />
                            <span>
                              {data.submissionSettings?.[item.id]?.enabled ? 'เปิดรับส่ง' : 'ปิด'}
                            </span>
                          </button>
                        </td>

                        <td className="px-4 py-4 text-center align-top text-[14px] leading-[20px] text-[#64748b] tabular-nums">
                          {item.clicks || 0}
                        </td>

                        <td className="px-4 py-4 text-center align-top">
                          <button
                            type="button"
                            onClick={() => handleTogglePublished(item)}
                            className="inline-flex cursor-pointer items-center gap-1 rounded-xl border border-[#cbd5e1] bg-white px-2 py-1 text-[14px] leading-[20px] text-[#1b1b1b] transition-colors duration-150 hover:bg-[#f8fafc]"
                          >
                            {item.isPublished ? (
                              <>
                                <Eye className="h-4 w-4 text-[#0058e0]" />
                                <span>แสดง</span>
                              </>
                            ) : (
                              <>
                                <EyeOff className="h-4 w-4 text-[#64748b]" />
                                <span>ซ่อน</span>
                              </>
                            )}
                          </button>
                        </td>

                        <td className="px-4 py-4 text-right align-top">
                          <div className="inline-flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => {
                                setEditingItem(item);
                                setModalOpen(true);
                              }}
                              aria-label={`แก้ไข ${item.title}`}
                              className="cursor-pointer rounded-xl border border-[#cbd5e1] bg-white px-2 py-1 text-[14px] leading-[20px] font-medium text-[#1b1b1b] transition-colors duration-150 hover:bg-[#f8fafc]"
                            >
                              แก้ไข
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteItem(item)}
                              aria-label={`ลบ ${item.title}`}
                              className="cursor-pointer rounded-xl border border-[#cbd5e1] bg-white px-2 py-1 text-[14px] leading-[20px] font-medium text-[#b42318] transition-colors duration-150 hover:bg-[#fef3f2]"
                            >
                              ลบ
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}

                  {filteredItems.length === 0 && (
                    <tr>
                      <td
                        colSpan={8}
                        className="px-4 py-8 text-center text-[14px] leading-[20px] text-[#64748b]"
                      >
                        ไม่พบรายการงานที่ค้นหา
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* ================= TAB: SUBMISSIONS TRACKING REPORT ================= */}
        {activeTab === 'submissions' && (
          <AdminSubmissionsTab
            items={data.items}
            units={data.units}
            submissionSettings={data.submissionSettings || {}}
            onSettingsChange={handleSubmissionSettingsChange}
            onRelayStatusChange={handleRelayStatusChange}
            onNotify={onNotify}
          />
        )}

        {/* ================= TAB: ACADEMIC TEAM & 8 SUBJECT GROUPS ================= */}
        {activeTab === 'units' && (
          <AdminUnitsTab
            data={data}
            onDataChange={onDataChange}
            onNotify={onNotify}
          />
        )}

        {/* ================= TAB: CALENDAR EVENTS ================= */}
        {activeTab === 'calendar' && (
          <AdminCalendarTab
            data={data}
            onDataChange={onDataChange}
            onNotify={onNotify}
          />
        )}

        {/* ================= TAB 2: CATEGORIES ================= */}
        {activeTab === 'categories' && (
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            <div className="lg:col-span-4">
              <form
                onSubmit={handleAddCategory}
                className="space-y-4 rounded-xl border border-[#dce3ec] bg-white p-6"
              >
                <h2 className="text-[16px] leading-[24px] font-semibold text-[#1b1b1b]">
                  เพิ่มหมวดหมู่งาน
                </h2>

                <div>
                  <label className="mb-2 block text-[14px] leading-[20px] font-medium text-[#1b1b1b]">
                    ลำดับหมวด (เช่น 06)
                  </label>
                  <input
                    type="text"
                    value={newCatCode}
                    onChange={(e) => setNewCatCode(e.target.value)}
                    placeholder={String(data.categories.length + 1).padStart(2, '0')}
                    className="h-10 w-full rounded-xl border border-[#cbd5e1] bg-white px-4 text-[16px] leading-[24px] text-[#1b1b1b] focus:border-[#0058e0] focus:outline-none"
                  />
                </div>

                <div>
                  <label className="mb-2 block text-[14px] leading-[20px] font-medium text-[#1b1b1b]">
                    ชื่อหมวดหมู่ *
                  </label>
                  <input
                    type="text"
                    required
                    value={newCatName}
                    onChange={(e) => setNewCatName(e.target.value)}
                    placeholder="เช่น งานกิจกรรมพัฒนาผู้เรียน"
                    className="h-10 w-full rounded-xl border border-[#cbd5e1] bg-white px-4 text-[16px] leading-[24px] text-[#1b1b1b] focus:border-[#0058e0] focus:outline-none"
                  />
                </div>

                <div>
                  <label className="mb-2 block text-[14px] leading-[20px] font-medium text-[#1b1b1b]">
                    คำอธิบายสั้น
                  </label>
                  <textarea
                    rows={2}
                    value={newCatDesc}
                    onChange={(e) => setNewCatDesc(e.target.value)}
                    placeholder="ขอบเขตงานในหมวดนี้"
                    className="w-full rounded-xl border border-[#cbd5e1] bg-white p-4 text-[16px] leading-[24px] text-[#1b1b1b] focus:border-[#0058e0] focus:outline-none"
                  />
                </div>

                <ImageUploadField
                  label="รูปไอคอนหมวดหมู่ (ถ้าต้องการ)"
                  value={newCatIconUrl}
                  onChange={setNewCatIconUrl}
                  folder="categories"
                  shape="square"
                />

                <button
                  type="submit"
                  className="h-10 w-full cursor-pointer rounded-xl bg-[#0058e0] px-4 text-[14px] leading-[20px] font-medium text-white transition-colors duration-150 hover:bg-[#0044b3]"
                >
                  เพิ่มหมวดหมู่
                </button>
              </form>
            </div>

            <div className="space-y-4 lg:col-span-8">
              {data.categories.map((cat) => {
                const count = data.items.filter((i) => i.categoryId === cat.id).length;
                const isEditing = editingCatId === cat.id;

                return (
                  <div
                    key={cat.id}
                    className="rounded-xl border border-[#dce3ec] bg-white p-4"
                  >
                    {isEditing ? (
                      <div className="space-y-4">
                        <div className="grid grid-cols-1 gap-4 sm:grid-cols-12">
                          <input
                            type="text"
                            value={editCatDraft.code}
                            onChange={(e) =>
                              setEditCatDraft((prev) => ({ ...prev, code: e.target.value }))
                            }
                            className="h-10 rounded-xl border border-[#cbd5e1] bg-white px-4 text-[16px] leading-[24px] focus:border-[#0058e0] focus:outline-none sm:col-span-2"
                          />
                          <input
                            type="text"
                            value={editCatDraft.name}
                            onChange={(e) =>
                              setEditCatDraft((prev) => ({ ...prev, name: e.target.value }))
                            }
                            className="h-10 rounded-xl border border-[#cbd5e1] bg-white px-4 text-[16px] leading-[24px] focus:border-[#0058e0] focus:outline-none sm:col-span-10"
                          />
                        </div>
                        <input
                          type="text"
                          value={editCatDraft.description}
                          onChange={(e) =>
                            setEditCatDraft((prev) => ({ ...prev, description: e.target.value }))
                          }
                          placeholder="คำอธิบายหมวดหมู่"
                          className="h-10 w-full rounded-xl border border-[#cbd5e1] bg-white px-4 text-[16px] leading-[24px] focus:border-[#0058e0] focus:outline-none"
                        />
                        <ImageUploadField
                          label="รูปไอคอนหมวดหมู่ (ถ้าต้องการ)"
                          value={editCatDraft.iconImageUrl}
                          onChange={(nextUrl) =>
                            setEditCatDraft((prev) => ({ ...prev, iconImageUrl: nextUrl }))
                          }
                          folder="categories"
                          shape="square"
                        />
                        <div className="flex justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => setEditingCatId(null)}
                            className="h-10 cursor-pointer rounded-xl border border-[#cbd5e1] bg-white px-4 text-[14px] leading-[20px] font-medium text-[#1b1b1b] hover:bg-[#f8fafc]"
                          >
                            ยกเลิก
                          </button>
                          <button
                            type="button"
                            onClick={() => handleSaveCategory(cat.id)}
                            className="h-10 cursor-pointer rounded-xl bg-[#0058e0] px-4 text-[14px] leading-[20px] font-medium text-white hover:bg-[#0044b3]"
                          >
                            บันทึก
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="flex flex-wrap items-center justify-between gap-4">
                        <div className="flex items-center gap-3">
                          {cat.iconImageUrl && (
                            <img
                              src={cat.iconImageUrl}
                              alt={cat.name}
                              className="h-11 w-11 shrink-0 rounded-xl border border-[#dce3ec] object-cover"
                            />
                          )}
                          <div>
                            <p className="text-[16px] leading-[24px] font-medium text-[#1b1b1b]">
                              {cat.code} {cat.name}
                            </p>
                            {cat.description && (
                              <p className="mt-1 text-[14px] leading-[20px] text-[#64748b]">
                                {cat.description}
                              </p>
                            )}
                            <p className="mt-1 text-[14px] leading-[20px] text-[#64748b]">
                              {count} รายการ
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => startEditCategory(cat)}
                            className="cursor-pointer rounded-xl border border-[#cbd5e1] bg-white px-4 py-2 text-[14px] leading-[20px] font-medium text-[#1b1b1b] transition-colors duration-150 hover:bg-[#f8fafc]"
                          >
                            แก้ไข
                          </button>
                          <button
                            type="button"
                            disabled={data.categories.length <= 1}
                            onClick={() => handleDeleteCategory(cat)}
                            className="cursor-pointer rounded-xl border border-[#cbd5e1] bg-white px-4 py-2 text-[14px] leading-[20px] font-medium text-[#b42318] transition-colors duration-150 hover:bg-[#fef3f2] disabled:cursor-not-allowed disabled:opacity-40"
                          >
                            ลบ
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* ================= TAB 3: SETTINGS & SECURITY ================= */}
        {activeTab === 'settings' && (
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            <form
              onSubmit={handleSaveSettings}
              className="space-y-4 rounded-xl border border-[#dce3ec] bg-white p-6 lg:col-span-7"
            >
              <h2 className="border-b border-[#E6EDF7] pb-2 text-[16px] leading-[24px] font-semibold text-[#1b1b1b]">
                ข้อมูลโรงเรียนและประกาศ
              </h2>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-2 block text-[14px] leading-[20px] font-medium text-[#1b1b1b]">
                    ชื่อโรงเรียน
                  </label>
                  <input
                    type="text"
                    value={settingsDraft.schoolName}
                    onChange={(e) =>
                      setSettingsDraft((s) => ({ ...s, schoolName: e.target.value }))
                    }
                    className="h-10 w-full rounded-xl border border-[#cbd5e1] bg-white px-4 text-[16px] leading-[24px] focus:border-[#0058e0] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-2 block text-[14px] leading-[20px] font-medium text-[#1b1b1b]">
                    อักษรย่อโรงเรียน
                  </label>
                  <input
                    type="text"
                    value={settingsDraft.schoolShortName}
                    onChange={(e) =>
                      setSettingsDraft((s) => ({ ...s, schoolShortName: e.target.value }))
                    }
                    className="h-10 w-full rounded-xl border border-[#cbd5e1] bg-white px-4 text-[16px] leading-[24px] focus:border-[#0058e0] focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-2 block text-[14px] leading-[20px] font-medium text-[#1b1b1b]">
                    ชื่อฝ่ายงาน
                  </label>
                  <input
                    type="text"
                    value={settingsDraft.departmentName}
                    onChange={(e) =>
                      setSettingsDraft((s) => ({ ...s, departmentName: e.target.value }))
                    }
                    className="h-10 w-full rounded-xl border border-[#cbd5e1] bg-white px-4 text-[16px] leading-[24px] focus:border-[#0058e0] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-2 block text-[14px] leading-[20px] font-medium text-[#1b1b1b]">
                    ภาคเรียน / ปีการศึกษา
                  </label>
                  <input
                    type="text"
                    value={settingsDraft.academicYear}
                    onChange={(e) =>
                      setSettingsDraft((s) => ({ ...s, academicYear: e.target.value }))
                    }
                    className="h-10 w-full rounded-xl border border-[#cbd5e1] bg-white px-4 text-[16px] leading-[24px] focus:border-[#0058e0] focus:outline-none"
                  />
                </div>
              </div>

              <div className="space-y-4 rounded-xl border border-[#dce3ec] bg-[#F8FAFD] p-4">
                <label className="flex cursor-pointer items-center gap-2 text-[14px] leading-[20px] font-medium text-[#1b1b1b]">
                  <input
                    type="checkbox"
                    checked={settingsDraft.announcementEnabled}
                    onChange={(e) =>
                      setSettingsDraft((s) => ({ ...s, announcementEnabled: e.target.checked }))
                    }
                    className="h-4 w-4 accent-[#0058e0]"
                  />
                  <span>แสดงแถบประกาศหน้าแรก</span>
                </label>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-12">
                  <input
                    type="text"
                    value={settingsDraft.announcementLabel}
                    onChange={(e) =>
                      setSettingsDraft((s) => ({ ...s, announcementLabel: e.target.value }))
                    }
                    placeholder="หัวข้อ"
                    className="h-10 rounded-xl border border-[#cbd5e1] bg-white px-4 text-[16px] leading-[24px] focus:border-[#0058e0] focus:outline-none sm:col-span-4"
                  />
                  <input
                    type="text"
                    value={settingsDraft.announcementText}
                    onChange={(e) =>
                      setSettingsDraft((s) => ({ ...s, announcementText: e.target.value }))
                    }
                    placeholder="ข้อความประกาศ"
                    className="h-10 rounded-xl border border-[#cbd5e1] bg-white px-4 text-[16px] leading-[24px] focus:border-[#0058e0] focus:outline-none sm:col-span-8"
                  />
                </div>
              </div>

              <ImageUploadField
                label="รูปตราโรงเรียน (โลโก้)"
                value={settingsDraft.logoUrl}
                onChange={(nextUrl) =>
                  setSettingsDraft((s) => ({ ...s, logoUrl: nextUrl }))
                }
                folder="branding"
                shape="square"
                placeholder="/school-logo.png หรือ https://..."
                hint="อัปโหลดไฟล์โลโก้พื้นหลังโปร่งใส (PNG/SVG/WebP)"
              />

              <ImageUploadField
                label="รูปภาพพื้นหลังแถบหัวเว็บ (ถ้าต้องการ)"
                value={settingsDraft.headerBannerUrl || ''}
                onChange={(nextUrl) =>
                  setSettingsDraft((s) => ({ ...s, headerBannerUrl: nextUrl }))
                }
                folder="branding"
                shape="banner"
                hint="อัปโหลดภาพต้นฉบับความละเอียดสูงได้โดยไม่ย่อขนาด (รองรับสูงสุด 10 MB หากภาพเดิมเคยถูกย่อ แนะนำอัปโหลดภาพต้นฉบับใหม่อีกครั้ง)"
              />

              <div>
                <label className="mb-2 block text-[14px] leading-[20px] font-medium text-[#1b1b1b]">
                  ที่อยู่โรงเรียน
                </label>
                <input
                  type="text"
                  value={settingsDraft.address}
                  onChange={(e) =>
                    setSettingsDraft((s) => ({ ...s, address: e.target.value }))
                  }
                  className="h-10 w-full rounded-xl border border-[#cbd5e1] bg-white px-4 text-[16px] leading-[24px] focus:border-[#0058e0] focus:outline-none"
                />
              </div>

              <div className="flex justify-end border-t border-[#E6EDF7] pt-4">
                <button
                  type="submit"
                  disabled={savingSettings}
                  className="h-10 cursor-pointer rounded-xl bg-[#0058e0] px-4 text-[14px] leading-[20px] font-medium text-white transition-colors duration-150 hover:bg-[#0044b3] disabled:opacity-60"
                >
                  {savingSettings ? 'กำลังบันทึก...' : 'บันทึกข้อมูล'}
                </button>
              </div>
            </form>

            <div className="space-y-6 lg:col-span-5">
              <form
                onSubmit={handleChangePassword}
                className="space-y-4 rounded-xl border border-[#dce3ec] bg-white p-6"
              >
                <div className="border-b border-[#E6EDF7] pb-2">
                  <h2 className="text-[16px] leading-[24px] font-semibold text-[#1b1b1b]">
                    เปลี่ยนรหัสผ่าน
                  </h2>
                  <p className="mt-1 text-[14px] leading-[20px] text-[#64748b]">
                    บัญชีผู้ใช้: <strong className="text-[#1b1b1b]">{data.authInfo.username}</strong>
                  </p>
                </div>

                <div>
                  <label className="mb-2 block text-[14px] leading-[20px] font-medium text-[#1b1b1b]">
                    รหัสผ่านปัจจุบัน
                  </label>
                  <input
                    type="password"
                    required
                    value={currentPassword}
                    onChange={(e) => setCurrentPassword(e.target.value)}
                    className="h-10 w-full rounded-xl border border-[#cbd5e1] bg-white px-4 text-[16px] leading-[24px] focus:border-[#0058e0] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-2 block text-[14px] leading-[20px] font-medium text-[#1b1b1b]">
                    รหัสผ่านใหม่ (อย่างน้อย 6 ตัวอักษร)
                  </label>
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    className="h-10 w-full rounded-xl border border-[#cbd5e1] bg-white px-4 text-[16px] leading-[24px] focus:border-[#0058e0] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-2 block text-[14px] leading-[20px] font-medium text-[#1b1b1b]">
                    ยืนยันรหัสผ่านใหม่
                  </label>
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    className="h-10 w-full rounded-xl border border-[#cbd5e1] bg-white px-4 text-[16px] leading-[24px] focus:border-[#0058e0] focus:outline-none"
                  />
                </div>

                <button
                  type="submit"
                  disabled={savingPassword}
                  className="h-10 w-full cursor-pointer rounded-xl bg-[#0058e0] px-4 text-[14px] leading-[20px] font-medium text-white transition-colors duration-150 hover:bg-[#0044b3] disabled:opacity-60"
                >
                  {savingPassword ? 'กำลังบันทึก...' : 'เปลี่ยนรหัสผ่าน'}
                </button>
              </form>

              <div className="space-y-4 rounded-xl border border-[#dce3ec] bg-white p-6">
                <div className="border-b border-[#E6EDF7] pb-2">
                  <h2 className="text-[16px] leading-[24px] font-semibold text-[#1b1b1b]">
                    สำรองและนำเข้าข้อมูล
                  </h2>
                  <p className="mt-1 text-[14px] leading-[20px] text-[#64748b]">
                    ส่งออกรายการทั้งหมดเป็นไฟล์ .json
                  </p>
                </div>

                <div className="flex flex-col gap-2 sm:flex-row">
                  <button
                    type="button"
                    onClick={handleExport}
                    className="h-10 flex-1 cursor-pointer rounded-xl border border-[#cbd5e1] bg-white px-4 text-[14px] leading-[20px] font-medium text-[#1b1b1b] transition-colors duration-150 hover:bg-[#f8fafc]"
                  >
                    ส่งออกไฟล์
                  </button>
                  <button
                    type="button"
                    onClick={() => importInputRef.current?.click()}
                    className="h-10 flex-1 cursor-pointer rounded-xl border border-[#cbd5e1] bg-white px-4 text-[14px] leading-[20px] font-medium text-[#1b1b1b] transition-colors duration-150 hover:bg-[#f8fafc]"
                  >
                    นำเข้าไฟล์
                  </button>
                  <input
                    ref={importInputRef}
                    type="file"
                    accept="application/json,.json"
                    onChange={handleImportFile}
                    className="hidden"
                  />
                </div>
              </div>

              <details className="rounded-xl border border-[#dce3ec] bg-white p-5">
                <summary className="cursor-pointer text-[14.5px] font-semibold text-[#1b1b1b]">
                  ตั้งค่าโดเมนโรงเรียน (สำหรับผู้ดูแลโดเมน)
                </summary>
                <div className="mt-3 space-y-3 border-t border-[#E6EDF7] pt-3">
                  <div className="rounded-lg border border-[#dce3ec] bg-[#f8fafc] p-3 text-[13px] leading-[20px]">
                    <p className="font-semibold text-[#0058e0]">
                      เชื่อมต่อโดเมนโรงเรียน: academic.worakhun.ac.th
                    </p>
                    <p className="mt-1 text-[#475569]">
                      ให้ผู้ดูแลโดเมนตั้ง DNS (CNAME) ดังนี้:
                    </p>
                    <div className="mt-1.5 space-y-0.5 font-mono text-[12px] text-[#1b1b1b]">
                      <div>Type: <strong>CNAME</strong></div>
                      <div>Name: <strong>academic</strong></div>
                      <div>Target: <strong>cname.vercel-dns.com</strong></div>
                    </div>
                  </div>
                </div>
              </details>
            </div>
          </div>
        )}
      </main>

      <WorkItemModal
        open={modalOpen}
        item={editingItem}
        submissionSetting={
          editingItem ? data.submissionSettings?.[editingItem.id] || null : null
        }
        categories={data.categories}
        nextAutoCode={nextAutoCode}
        onClose={() => setModalOpen(false)}
        onSave={handleSaveItem}
      />
    </div>
  );
}
