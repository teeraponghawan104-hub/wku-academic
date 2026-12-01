import React, { useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Check,
  Download,
  ExternalLink,
  Eye,
  EyeOff,
  FolderKanban,
  KeyRound,
  LayoutDashboard,
  LogOut,
  Pencil,
  Plus,
  Search,
  Settings,
  Star,
  Trash2,
  Upload,
} from 'lucide-react';
import type { AdminPortalData, Category, PortalSettings, WorkItem } from '../types';
import { analyzeDriveUrl, formatThaiDate } from '../lib/driveUtils';
import { SchoolCrest, WorkIcon } from '../lib/icons';
import { api } from '../lib/api';
import { WorkItemModal } from './WorkItemModal';

interface AdminPanelProps {
  data: AdminPortalData;
  onDataChange: (next: AdminPortalData) => void;
  onViewPublic: () => void;
  onLogout: () => void;
  onNotify: (message: string, tone?: 'success' | 'error') => void;
}

type AdminTab = 'items' | 'categories' | 'settings';

export function AdminPanel({
  data,
  onDataChange,
  onViewPublic,
  onLogout,
  onNotify,
}: AdminPanelProps) {
  const [activeTab, setActiveTab] = useState<AdminTab>('items');
  const [search, setSearch] = useState('');
  const [filterCat, setFilterCat] = useState('all');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<WorkItem | null>(null);

  const [newCatName, setNewCatName] = useState('');
  const [newCatCode, setNewCatCode] = useState('');
  const [newCatDesc, setNewCatDesc] = useState('');
  const [editingCatId, setEditingCatId] = useState<string | null>(null);
  const [editCatDraft, setEditCatDraft] = useState({ code: '', name: '', description: '' });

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
    return { total: data.items.length, published, hidden, totalClicks, sampleCount };
  }, [data.items]);

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    return data.items.filter((item) => {
      if (filterCat !== 'all' && item.categoryId !== filterCat) return false;
      if (!q) return true;
      return (
        item.title.toLowerCase().includes(q) ||
        item.code.toLowerCase().includes(q) ||
        item.responsible.toLowerCase().includes(q) ||
        item.driveUrl.toLowerCase().includes(q)
      );
    });
  }, [data.items, search, filterCat]);

  const nextAutoCode = useMemo(() => {
    const nextNum = data.items.length + 1;
    return `AC-${String(nextNum).padStart(2, '0')}`;
  }, [data.items.length]);

  const handleSaveItem = async (payload: Partial<WorkItem>, editId?: string) => {
    if (editId) {
      const res = await api.updateItem(editId, payload);
      onDataChange(res.data);
      onNotify('บันทึกการแก้ไขแล้ว');
    } else {
      const res = await api.createItem(payload);
      onDataChange(res.data);
      onNotify('เพิ่มรายการงานแล้ว');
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
      });
      onDataChange(res.data);
      setNewCatName('');
      setNewCatCode('');
      setNewCatDesc('');
      onNotify('เพิ่มหมวดหมู่แล้ว');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'เพิ่มหมวดหมู่ไม่สำเร็จ', 'error');
    }
  };

  const startEditCategory = (cat: Category) => {
    setEditingCatId(cat.id);
    setEditCatDraft({ code: cat.code, name: cat.name, description: cat.description });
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
      onNotify('บันทึกการตั้งค่าแล้ว');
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
      onNotify('ส่งออกไฟล์สำรองแล้ว');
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
      onNotify('นำเข้าข้อมูลสำรองแล้ว');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'ไฟล์สำรองข้อมูลไม่ถูกต้อง', 'error');
    } finally {
      e.target.value = '';
    }
  };

  return (
    <div className="min-h-screen bg-[#F3F6FB]">
      {/* Admin Header */}
      <header className="sticky top-0 z-30 border-b border-[#E2E8F2] bg-white">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            <SchoolCrest
              logoUrl={data.settings.logoUrl}
              shortName={data.settings.schoolShortName}
              size={42}
            />
            <div>
              <h1 className="font-heading text-[1.05rem] font-bold text-[#0B2559]">
                จัดการลิงก์งานวิชาการ
              </h1>
              <p className="text-[12.5px] text-[#64748B]">{data.settings.schoolName}</p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onViewPublic}
              className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg border border-[#D5DFEC] bg-white px-3 text-[13px] font-medium text-[#143E96] transition-colors duration-150 hover:bg-[#F3F6FB]"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              ดูหน้าเว็บ
            </button>
            <button
              type="button"
              onClick={onLogout}
              className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg border border-[#D5DFEC] bg-white px-3 text-[13px] font-medium text-[#475569] transition-colors duration-150 hover:border-[#FECACA] hover:bg-[#FEF2F2] hover:text-[#B91C1C]"
            >
              <LogOut className="h-3.5 w-3.5" />
              ออกจากระบบ
            </button>
          </div>
        </div>

        {/* Tab Bar */}
        <div className="border-t border-[#EDF1F7] bg-[#FAFBFD]">
          <div className="mx-auto flex max-w-6xl gap-1 overflow-x-auto px-4 sm:px-6">
            {[
              { id: 'items' as const, label: 'รายการงาน', Icon: LayoutDashboard },
              { id: 'categories' as const, label: 'หมวดหมู่', Icon: FolderKanban },
              { id: 'settings' as const, label: 'ตั้งค่าเว็บ', Icon: Settings },
            ].map(({ id, label, Icon }) => {
              const active = activeTab === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => {
                    setActiveTab(id);
                    if (id === 'settings') setSettingsDraft(data.settings);
                  }}
                  className={`inline-flex shrink-0 cursor-pointer items-center gap-2 border-b-2 px-4 py-2.5 text-[13.5px] font-semibold transition-colors duration-150 ${
                    active
                      ? 'border-[#0B2559] text-[#0B2559]'
                      : 'border-transparent text-[#64748B] hover:text-[#0F2147]'
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  <span>{label}</span>
                </button>
              );
            })}
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-5 sm:px-6">
        {data.authInfo.isDefaultPassword && (
          <div className="mb-4 flex flex-col justify-between gap-2 rounded-xl border border-[#EED382] bg-[#FFFBEB] px-4 py-2.5 text-[13px] text-[#5C4508] sm:flex-row sm:items-center">
            <span>
              คุณกำลังใช้รหัสผ่านเริ่มต้น แนะนำให้เปลี่ยนรหัสผ่านใหม่ในแท็บ “ตั้งค่าเว็บ” เพื่อความปลอดภัย
            </span>
            <button
              type="button"
              onClick={() => {
                setActiveTab('settings');
                setSettingsDraft(data.settings);
              }}
              className="shrink-0 cursor-pointer text-left font-semibold text-[#92400E] underline hover:text-[#78350F]"
            >
              ไปตั้งค่ารหัสผ่าน
            </button>
          </div>
        )}
        {/* ================= TAB 1: WORK ITEMS ================= */}
        {activeTab === 'items' && (
          <div className="space-y-5">
            {/* Compact Stat Strip */}
            <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
              {[
                { label: 'งานทั้งหมด', value: stats.total },
                { label: 'แสดงอยู่', value: stats.published },
                { label: 'ซ่อนไว้', value: stats.hidden },
                { label: 'จำนวนคลิก', value: stats.totalClicks },
              ].map((stat) => (
                <div
                  key={stat.label}
                  className="rounded-xl border border-[#DCE4F0] bg-white px-4 py-3"
                >
                  <p className="text-[12.5px] font-medium text-[#64748B]">{stat.label}</p>
                  <p className="font-heading mt-1 text-[1.55rem] leading-none font-bold text-[#0F2147]">
                    {stat.value}
                  </p>
                </div>
              ))}
            </div>

            {stats.sampleCount > 0 && (
              <div className="flex flex-col justify-between gap-2 rounded-xl border border-[#D4E4FC] bg-[#EFF5FF] px-4 py-3 text-[13px] text-[#1E3A6E] sm:flex-row sm:items-center">
                <span>
                  ยังมี <strong>{stats.sampleCount} รายการ</strong> ที่ใช้ลิงก์ตัวอย่าง — กด “แก้ไข” เพื่อวางลิงก์จริงของโรงเรียน
                </span>
                <span className="shrink-0 text-[12px] font-medium text-[#143E96]">
                  อัปเดต {formatThaiDate(data.updatedAt)}
                </span>
              </div>
            )}

            {/* Controls Bar */}
            <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex flex-1 flex-col gap-2.5 sm:flex-row">
                <div className="relative max-w-sm flex-1">
                  <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#64748B]" />
                  <input
                    type="text"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="ค้นหาชื่องาน, รหัส..."
                    className="h-10 w-full rounded-lg border border-[#CFD8E6] bg-white pr-3 pl-9 text-[14px] text-[#0F2147] focus:border-[#143E96] focus:outline-none"
                  />
                </div>
                <select
                  value={filterCat}
                  onChange={(e) => setFilterCat(e.target.value)}
                  className="h-10 rounded-lg border border-[#CFD8E6] bg-white px-3 text-[13.5px] text-[#0F2147] focus:border-[#143E96] focus:outline-none"
                >
                  <option value="all">ทุกหมวดหมู่ ({data.items.length})</option>
                  {data.categories.map((cat) => (
                    <option key={cat.id} value={cat.id}>
                      {cat.name}
                    </option>
                  ))}
                </select>
              </div>

              <button
                type="button"
                onClick={() => {
                  setEditingItem(null);
                  setModalOpen(true);
                }}
                className="inline-flex h-10 cursor-pointer items-center justify-center gap-1.5 rounded-lg bg-[#0B2559] px-4 text-[13.5px] font-semibold text-white transition-colors duration-150 hover:bg-[#143E96]"
              >
                <Plus className="h-4 w-4" />
                เพิ่มงานใหม่
              </button>
            </div>

            {/* Responsive Work Items Table */}
            <div className="overflow-hidden rounded-xl border border-[#DCE4F0] bg-white">
              <table className="w-full border-collapse text-left text-[13px]">
                <thead>
                  <tr className="border-b border-[#E5EAF2] bg-[#F8FAFC] text-[12px] font-semibold text-[#475569]">
                    <th className="hidden w-14 px-3 py-2.5 text-center md:table-cell">ลำดับ</th>
                    <th className="px-3.5 py-2.5">ชื่องาน / หมวดหมู่</th>
                    <th className="hidden px-3.5 py-2.5 md:table-cell">ลิงก์ Google Drive</th>
                    <th className="hidden w-20 px-3 py-2.5 text-center md:table-cell">คลิก</th>
                    <th className="hidden w-24 px-3 py-2.5 text-center sm:table-cell">สถานะ</th>
                    <th className="w-28 px-3.5 py-2.5 text-right sm:w-32">จัดการ</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EEF2F7]">
                  {filteredItems.map((item) => {
                    const indexInAll = data.items.findIndex((i) => i.id === item.id);
                    const drive = analyzeDriveUrl(item.driveUrl);
                    const cat = categoryMap.get(item.categoryId);
                    const canReorder = !search.trim() && filterCat === 'all';

                    return (
                      <tr
                        key={item.id}
                        className={`transition-colors duration-150 hover:bg-[#F8FAFD] ${
                          !item.isPublished ? 'opacity-60' : ''
                        }`}
                      >
                        <td className="hidden px-3 py-2.5 text-center md:table-cell">
                          <div className="inline-flex flex-col items-center gap-0.5">
                            <button
                              type="button"
                              disabled={!canReorder || indexInAll === 0}
                              onClick={() => handleMoveItem(indexInAll, -1)}
                              title="เลื่อนขึ้น"
                              className="cursor-pointer rounded p-0.5 text-[#64748B] hover:bg-[#E8EFFA] hover:text-[#0F2147] disabled:cursor-not-allowed disabled:opacity-25"
                            >
                              <ArrowUp className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              disabled={!canReorder || indexInAll === data.items.length - 1}
                              onClick={() => handleMoveItem(indexInAll, 1)}
                              title="เลื่อนลง"
                              className="cursor-pointer rounded p-0.5 text-[#64748B] hover:bg-[#E8EFFA] hover:text-[#0F2147] disabled:cursor-not-allowed disabled:opacity-25"
                            >
                              <ArrowDown className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </td>

                        <td className="px-3.5 py-2.5">
                          <div className="flex items-start gap-2.5">
                            <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#EEF3FC] text-[#143E96]">
                              <WorkIcon name={item.icon} className="h-4 w-4" />
                            </div>
                            <div className="min-w-0 flex-1">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span className="font-heading font-semibold text-[#0F2147]">
                                  {item.title}
                                </span>
                                {item.featured && (
                                  <Star
                                    className="h-3.5 w-3.5 fill-[#E5B82E] text-[#E5B82E]"
                                    aria-label="ใช้บ่อย"
                                  />
                                )}
                                {item.badge && (
                                  <span className="rounded bg-[#F1F5FB] px-1.5 py-0.5 text-[10.5px] font-medium text-[#334155]">
                                    {item.badge}
                                  </span>
                                )}
                              </div>
                              <p className="mt-0.5 truncate text-[12px] text-[#64748B]">
                                {cat ? cat.name : 'ไม่ระบุหมวดหมู่'}
                              </p>

                              {/* Compact mobile-only Drive & Status row */}
                              <div className="mt-1.5 flex flex-wrap items-center gap-2 md:hidden">
                                <a
                                  href={item.driveUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-1 text-[11.5px] font-medium text-[#143E96]"
                                >
                                  <span
                                    className="h-1.5 w-1.5 rounded-full"
                                    style={{ backgroundColor: drive.accentDot }}
                                  />
                                  <span>{drive.shortLabel}</span>
                                </a>
                                <button
                                  type="button"
                                  onClick={() => handleTogglePublished(item)}
                                  className={`inline-flex cursor-pointer items-center gap-1 rounded px-1.5 py-0.5 text-[11px] font-medium sm:hidden ${
                                    item.isPublished
                                      ? 'bg-[#ECFDF5] text-[#15803D]'
                                      : 'bg-[#F1F5FB] text-[#64748B]'
                                  }`}
                                >
                                  {item.isPublished ? 'แสดงอยู่' : 'ซ่อนอยู่'}
                                </button>
                              </div>
                            </div>
                          </div>
                        </td>

                        <td className="hidden px-3.5 py-2.5 md:table-cell">
                          <a
                            href={item.driveUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex max-w-[220px] items-center gap-1.5 text-[12.5px] font-medium text-[#143E96] hover:underline"
                          >
                            <span
                              className="h-2 w-2 shrink-0 rounded-full"
                              style={{ backgroundColor: drive.accentDot }}
                            />
                            <span className="truncate">{drive.shortLabel}</span>
                            <ExternalLink className="h-3 w-3 shrink-0 opacity-60" />
                          </a>
                          {item.isSample && (
                            <span className="mt-0.5 block text-[11px] text-[#7A8CA8]">
                              ลิงก์ตัวอย่าง
                            </span>
                          )}
                        </td>

                        <td className="hidden px-3 py-2.5 text-center font-heading text-[13px] font-semibold text-[#475569] md:table-cell">
                          {item.clicks || 0}
                        </td>

                        <td className="hidden px-3 py-2.5 text-center sm:table-cell">
                          <button
                            type="button"
                            onClick={() => handleTogglePublished(item)}
                            className={`inline-flex cursor-pointer items-center gap-1 rounded-md px-2 py-1 text-[11.5px] font-medium transition-colors duration-150 ${
                              item.isPublished
                                ? 'bg-[#ECFDF5] text-[#15803D] hover:bg-[#DCFCE7]'
                                : 'bg-[#F1F5FB] text-[#64748B] hover:bg-[#E2EAF5]'
                            }`}
                          >
                            {item.isPublished ? (
                              <>
                                <Eye className="h-3 w-3" />
                                แสดง
                              </>
                            ) : (
                              <>
                                <EyeOff className="h-3 w-3" />
                                ซ่อน
                              </>
                            )}
                          </button>
                        </td>

                        <td className="px-3.5 py-2.5 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => {
                                setEditingItem(item);
                                setModalOpen(true);
                              }}
                              aria-label={`แก้ไข ${item.title}`}
                              className="inline-flex h-8 cursor-pointer items-center gap-1 rounded-lg border border-[#D5DFEC] bg-white px-2.5 text-[12px] font-medium text-[#143E96] transition-colors duration-150 hover:border-[#143E96] hover:bg-[#143E96] hover:text-white"
                            >
                              <Pencil className="h-3 w-3" />
                              <span className="hidden sm:inline">แก้ไข</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteItem(item)}
                              aria-label={`ลบ ${item.title}`}
                              className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border border-[#FECACA] bg-white text-[#B91C1C] transition-colors duration-150 hover:bg-[#B91C1C] hover:text-white"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}

                  {filteredItems.length === 0 && (
                    <tr>
                      <td colSpan={6} className="px-6 py-10 text-center text-[#64748B]">
                        ไม่พบรายการงานที่ค้นหา
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* ================= TAB 2: CATEGORIES ================= */}
        {activeTab === 'categories' && (
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
            <div className="lg:col-span-4">
              <form
                onSubmit={handleAddCategory}
                className="space-y-4 rounded-xl border border-[#DCE4F0] bg-white p-5"
              >
                <div className="border-b border-[#E5EAF2] pb-3">
                  <h2 className="font-heading text-[1.02rem] font-bold text-[#0F2147]">
                    เพิ่มหมวดหมู่
                  </h2>
                  <p className="mt-0.5 text-[12.5px] text-[#64748B]">
                    จัดกลุ่มปุ่มงานบนหน้าเว็บ
                  </p>
                </div>

                <div>
                  <label className="mb-1.5 block text-[13px] font-medium text-[#1E293B]">
                    ลำดับหมวด (เช่น 06)
                  </label>
                  <input
                    type="text"
                    value={newCatCode}
                    onChange={(e) => setNewCatCode(e.target.value)}
                    placeholder={String(data.categories.length + 1).padStart(2, '0')}
                    className="h-10 w-full rounded-lg border border-[#CFD8E6] bg-white px-3 text-[14px] text-[#0F2147] focus:border-[#143E96] focus:outline-none"
                  />
                </div>

                <div>
                  <label className="mb-1.5 block text-[13px] font-medium text-[#1E293B]">
                    ชื่อหมวดหมู่ *
                  </label>
                  <input
                    type="text"
                    required
                    value={newCatName}
                    onChange={(e) => setNewCatName(e.target.value)}
                    placeholder="เช่น งานกิจกรรมพัฒนาผู้เรียน"
                    className="h-10 w-full rounded-lg border border-[#CFD8E6] bg-white px-3 text-[14px] text-[#0F2147] focus:border-[#143E96] focus:outline-none"
                  />
                </div>

                <div>
                  <label className="mb-1.5 block text-[13px] font-medium text-[#1E293B]">
                    คำอธิบายสั้น
                  </label>
                  <textarea
                    rows={2}
                    value={newCatDesc}
                    onChange={(e) => setNewCatDesc(e.target.value)}
                    placeholder="ขอบเขตงานในหมวดนี้..."
                    className="w-full rounded-lg border border-[#CFD8E6] bg-white p-3 text-[14px] text-[#0F2147] focus:border-[#143E96] focus:outline-none"
                  />
                </div>

                <button
                  type="submit"
                  className="inline-flex h-10 w-full cursor-pointer items-center justify-center gap-1.5 rounded-lg bg-[#0B2559] px-4 text-[13.5px] font-semibold text-white transition-colors duration-150 hover:bg-[#143E96]"
                >
                  <Plus className="h-4 w-4" />
                  เพิ่มหมวดหมู่
                </button>
              </form>
            </div>

            <div className="space-y-3 lg:col-span-8">
              {data.categories.map((cat) => {
                const count = data.items.filter((i) => i.categoryId === cat.id).length;
                const isEditing = editingCatId === cat.id;

                return (
                  <div
                    key={cat.id}
                    className="rounded-xl border border-[#DCE4F0] bg-white p-4"
                  >
                    {isEditing ? (
                      <div className="space-y-3">
                        <div className="grid grid-cols-1 gap-3 sm:grid-cols-12">
                          <input
                            type="text"
                            value={editCatDraft.code}
                            onChange={(e) =>
                              setEditCatDraft((prev) => ({ ...prev, code: e.target.value }))
                            }
                            className="h-10 rounded-lg border border-[#CFD8E6] bg-white px-3 text-[14px] focus:border-[#143E96] focus:outline-none sm:col-span-2"
                          />
                          <input
                            type="text"
                            value={editCatDraft.name}
                            onChange={(e) =>
                              setEditCatDraft((prev) => ({ ...prev, name: e.target.value }))
                            }
                            className="h-10 rounded-lg border border-[#CFD8E6] bg-white px-3 text-[14px] focus:border-[#143E96] focus:outline-none sm:col-span-10"
                          />
                        </div>
                        <input
                          type="text"
                          value={editCatDraft.description}
                          onChange={(e) =>
                            setEditCatDraft((prev) => ({ ...prev, description: e.target.value }))
                          }
                          placeholder="คำอธิบายหมวดหมู่"
                          className="h-10 w-full rounded-lg border border-[#CFD8E6] bg-white px-3 text-[14px] focus:border-[#143E96] focus:outline-none"
                        />
                        <div className="flex justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => setEditingCatId(null)}
                            className="h-9 cursor-pointer rounded-lg border border-[#CFD8E6] px-3 text-[13px] text-[#475569] hover:bg-[#F4F7FC]"
                          >
                            ยกเลิก
                          </button>
                          <button
                            type="button"
                            onClick={() => handleSaveCategory(cat.id)}
                            className="inline-flex h-9 cursor-pointer items-center gap-1 rounded-lg bg-[#0B2559] px-3.5 text-[13px] font-medium text-white hover:bg-[#143E96]"
                          >
                            <Check className="h-3.5 w-3.5" />
                            บันทึก
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div className="flex items-start gap-3">
                          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#EEF3FC] font-heading text-[13.5px] font-bold text-[#143E96]">
                            {cat.code}
                          </span>
                          <div>
                            <h3 className="font-heading text-[15px] font-semibold text-[#0F2147]">
                              {cat.name}
                            </h3>
                            {cat.description && (
                              <p className="mt-0.5 text-[12.5px] text-[#64748B]">
                                {cat.description}
                              </p>
                            )}
                            <p className="mt-1 text-[11.5px] font-medium text-[#143E96]">
                              {count} รายการ
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => startEditCategory(cat)}
                            className="inline-flex h-8 cursor-pointer items-center gap-1 rounded-lg border border-[#D5DFEC] bg-white px-2.5 text-[12px] font-medium text-[#143E96] transition-colors duration-150 hover:bg-[#143E96] hover:text-white"
                          >
                            <Pencil className="h-3 w-3" />
                            แก้ไข
                          </button>
                          <button
                            type="button"
                            disabled={data.categories.length <= 1}
                            onClick={() => handleDeleteCategory(cat)}
                            className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border border-[#FECACA] bg-white text-[#B91C1C] transition-colors duration-150 hover:bg-[#B91C1C] hover:text-white disabled:cursor-not-allowed disabled:opacity-35"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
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
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
            <form
              onSubmit={handleSaveSettings}
              className="space-y-4 rounded-xl border border-[#DCE4F0] bg-white p-5 lg:col-span-7"
            >
              <div className="border-b border-[#E5EAF2] pb-3">
                <h2 className="font-heading text-[1.05rem] font-bold text-[#0F2147]">
                  ข้อมูลเว็บไซต์และประกาศ
                </h2>
                <p className="mt-0.5 text-[12.5px] text-[#64748B]">
                  แก้ไขชื่อโรงเรียน ปีการศึกษา ข้อความประกาศ และโลโก้
                </p>
              </div>

              <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-[13px] font-medium text-[#1E293B]">
                    ชื่อโรงเรียน
                  </label>
                  <input
                    type="text"
                    value={settingsDraft.schoolName}
                    onChange={(e) =>
                      setSettingsDraft((s) => ({ ...s, schoolName: e.target.value }))
                    }
                    className="h-10 w-full rounded-lg border border-[#CFD8E6] bg-white px-3 text-[14px] focus:border-[#143E96] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-[13px] font-medium text-[#1E293B]">
                    อักษรย่อโรงเรียน
                  </label>
                  <input
                    type="text"
                    value={settingsDraft.schoolShortName}
                    onChange={(e) =>
                      setSettingsDraft((s) => ({ ...s, schoolShortName: e.target.value }))
                    }
                    className="h-10 w-full rounded-lg border border-[#CFD8E6] bg-white px-3 text-[14px] focus:border-[#143E96] focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-[13px] font-medium text-[#1E293B]">
                    ชื่อฝ่ายงาน
                  </label>
                  <input
                    type="text"
                    value={settingsDraft.departmentName}
                    onChange={(e) =>
                      setSettingsDraft((s) => ({ ...s, departmentName: e.target.value }))
                    }
                    className="h-10 w-full rounded-lg border border-[#CFD8E6] bg-white px-3 text-[14px] focus:border-[#143E96] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-[13px] font-medium text-[#1E293B]">
                    ภาคเรียน / ปีการศึกษา
                  </label>
                  <input
                    type="text"
                    value={settingsDraft.academicYear}
                    onChange={(e) =>
                      setSettingsDraft((s) => ({ ...s, academicYear: e.target.value }))
                    }
                    className="h-10 w-full rounded-lg border border-[#CFD8E6] bg-white px-3 text-[14px] focus:border-[#143E96] focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-[13px] font-medium text-[#1E293B]">
                  คำอธิบายใต้ชื่อฝ่ายงาน
                </label>
                <textarea
                  rows={2}
                  value={settingsDraft.heroSubtitle}
                  onChange={(e) =>
                    setSettingsDraft((s) => ({ ...s, heroSubtitle: e.target.value }))
                  }
                  className="w-full rounded-lg border border-[#CFD8E6] bg-white p-3 text-[14px] focus:border-[#143E96] focus:outline-none"
                />
              </div>

              <div className="space-y-3 rounded-xl border border-[#D4E4FC] bg-[#F3F7FE] p-3.5">
                <label className="flex cursor-pointer items-center gap-2.5 text-[13px] font-semibold text-[#0F2147]">
                  <input
                    type="checkbox"
                    checked={settingsDraft.announcementEnabled}
                    onChange={(e) =>
                      setSettingsDraft((s) => ({ ...s, announcementEnabled: e.target.checked }))
                    }
                    className="h-4 w-4 accent-[#143E96]"
                  />
                  แสดงแถบประกาศหน้าแรก
                </label>
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-12">
                  <input
                    type="text"
                    value={settingsDraft.announcementLabel}
                    onChange={(e) =>
                      setSettingsDraft((s) => ({ ...s, announcementLabel: e.target.value }))
                    }
                    placeholder="ป้ายหัวข้อ"
                    className="h-10 rounded-lg border border-[#CBD9F2] bg-white px-3 text-[13.5px] focus:border-[#143E96] focus:outline-none sm:col-span-4"
                  />
                  <input
                    type="text"
                    value={settingsDraft.announcementText}
                    onChange={(e) =>
                      setSettingsDraft((s) => ({ ...s, announcementText: e.target.value }))
                    }
                    placeholder="ข้อความประกาศ..."
                    className="h-10 rounded-lg border border-[#CBD9F2] bg-white px-3 text-[13.5px] focus:border-[#143E96] focus:outline-none sm:col-span-8"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-[13px] font-medium text-[#1E293B]">
                  ไฟล์/ลิงก์รูปตราโรงเรียน
                </label>
                <div className="flex items-center gap-3">
                  <SchoolCrest
                    logoUrl={settingsDraft.logoUrl}
                    shortName={settingsDraft.schoolShortName}
                    size={48}
                  />
                  <input
                    type="text"
                    value={settingsDraft.logoUrl}
                    onChange={(e) =>
                      setSettingsDraft((s) => ({ ...s, logoUrl: e.target.value }))
                    }
                    placeholder="/school-logo.png หรือ https://..."
                    className="h-10 flex-1 rounded-lg border border-[#CFD8E6] bg-white px-3 text-[14px] focus:border-[#143E96] focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-[13px] font-medium text-[#1E293B]">
                  ที่อยู่โรงเรียน
                </label>
                <input
                  type="text"
                  value={settingsDraft.address}
                  onChange={(e) =>
                    setSettingsDraft((s) => ({ ...s, address: e.target.value }))
                  }
                  className="h-10 w-full rounded-lg border border-[#CFD8E6] bg-white px-3 text-[14px] focus:border-[#143E96] focus:outline-none"
                />
              </div>

              <div className="flex justify-end border-t border-[#E5EAF2] pt-3.5">
                <button
                  type="submit"
                  disabled={savingSettings}
                  className="h-10 cursor-pointer rounded-lg bg-[#0B2559] px-5 text-[13.5px] font-semibold text-white transition-colors duration-150 hover:bg-[#143E96] disabled:opacity-60"
                >
                  {savingSettings ? 'กำลังบันทึก...' : 'บันทึก'}
                </button>
              </div>
            </form>

            <div className="space-y-5 lg:col-span-5">
              <form
                onSubmit={handleChangePassword}
                className="space-y-3.5 rounded-xl border border-[#DCE4F0] bg-white p-5"
              >
                <div className="border-b border-[#E5EAF2] pb-3">
                  <h2 className="font-heading flex items-center gap-2 text-[1.02rem] font-bold text-[#0F2147]">
                    <KeyRound className="h-4 w-4 text-[#143E96]" />
                    เปลี่ยนรหัสผ่าน
                  </h2>
                  <p className="mt-0.5 text-[12.5px] text-[#64748B]">
                    ชื่อผู้ใช้: <strong>{data.authInfo.username}</strong>
                  </p>
                </div>

                <div>
                  <label className="mb-1.5 block text-[13px] font-medium text-[#1E293B]">
                    รหัสผ่านปัจจุบัน
                  </label>
                  <input
                    type="password"
                    required
                    value={currentPassword}
                    onChange={(e) => setCurrentPassword(e.target.value)}
                    className="h-10 w-full rounded-lg border border-[#CFD8E6] bg-white px-3 text-[14px] focus:border-[#143E96] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-[13px] font-medium text-[#1E293B]">
                    รหัสผ่านใหม่ (อย่างน้อย 6 ตัวอักษร)
                  </label>
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    className="h-10 w-full rounded-lg border border-[#CFD8E6] bg-white px-3 text-[14px] focus:border-[#143E96] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-[13px] font-medium text-[#1E293B]">
                    ยืนยันรหัสผ่านใหม่
                  </label>
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    className="h-10 w-full rounded-lg border border-[#CFD8E6] bg-white px-3 text-[14px] focus:border-[#143E96] focus:outline-none"
                  />
                </div>

                <button
                  type="submit"
                  disabled={savingPassword}
                  className="h-10 w-full cursor-pointer rounded-lg bg-[#0B2559] px-4 text-[13.5px] font-semibold text-white transition-colors duration-150 hover:bg-[#143E96] disabled:opacity-60"
                >
                  {savingPassword ? 'กำลังบันทึก...' : 'บันทึกรหัสผ่าน'}
                </button>
              </form>

              <div className="space-y-3 rounded-xl border border-[#DCE4F0] bg-white p-5">
                <div className="border-b border-[#E5EAF2] pb-3">
                  <h2 className="font-heading text-[1.02rem] font-bold text-[#0F2147]">
                    สำรองและนำเข้าข้อมูล
                  </h2>
                  <p className="mt-0.5 text-[12.5px] text-[#64748B]">
                    ส่งออกรายการงานทั้งหมดเป็นไฟล์ .json
                  </p>
                </div>

                <div className="flex flex-col gap-2.5 sm:flex-row">
                  <button
                    type="button"
                    onClick={handleExport}
                    className="inline-flex h-10 flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-[#D5DFEC] bg-white px-3 text-[13px] font-semibold text-[#143E96] transition-colors duration-150 hover:bg-[#F3F6FB]"
                  >
                    <Download className="h-4 w-4" />
                    ส่งออกไฟล์ (.json)
                  </button>
                  <button
                    type="button"
                    onClick={() => importInputRef.current?.click()}
                    className="inline-flex h-10 flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-[#D5DFEC] bg-white px-3 text-[13px] font-semibold text-[#143E96] transition-colors duration-150 hover:bg-[#F3F6FB]"
                  >
                    <Upload className="h-4 w-4" />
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
            </div>
          </div>
        )}
      </main>

      <WorkItemModal
        open={modalOpen}
        item={editingItem}
        categories={data.categories}
        nextAutoCode={nextAutoCode}
        onClose={() => setModalOpen(false)}
        onSave={handleSaveItem}
      />
    </div>
  );
}
