import React, { useMemo, useRef, useState } from 'react';
import { ArrowDown, ArrowUp, ExternalLink, Eye, EyeOff, Plus, Search } from 'lucide-react';
import type { AdminPortalData, Category, PortalSettings, WorkItem } from '../types';
import { analyzeDriveUrl, formatThaiDate } from '../lib/driveUtils';
import { SchoolCrest } from '../lib/icons';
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
      onNotify('เพิ่มรายการแล้ว');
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
    <div className="min-h-screen bg-[#f6f5f1] text-[#1f2933]">
      {/* Admin Header */}
      <header className="border-b border-[#dcdad3] bg-white">
        <div className="mx-auto flex max-w-5xl flex-col items-start justify-between gap-4 px-4 py-4 sm:flex-row sm:items-center sm:px-6">
          <div className="flex items-center gap-4">
            <SchoolCrest
              logoUrl={data.settings.logoUrl}
              shortName={data.settings.schoolShortName}
              size={40}
            />
            <div>
              <h1 className="text-[24px] leading-[32px] font-semibold text-[#1f2933]">
                จัดการลิงก์งานวิชาการ
              </h1>
              <p className="text-[14px] leading-[20px] text-[#667085]">
                {data.settings.schoolName}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onViewPublic}
              className="cursor-pointer rounded-[6px] border border-[#c8c5bc] bg-white px-4 py-2 text-[14px] leading-[20px] font-medium text-[#1f2933] transition-colors duration-150 hover:bg-[#f6f5f1]"
            >
              ดูหน้าเว็บ
            </button>
            <button
              type="button"
              onClick={onLogout}
              className="cursor-pointer rounded-[6px] border border-[#c8c5bc] bg-white px-4 py-2 text-[14px] leading-[20px] font-medium text-[#b42318] transition-colors duration-150 hover:bg-[#fef3f2]"
            >
              ออกจากระบบ
            </button>
          </div>
        </div>

        {/* Plain Text Tab Bar */}
        <div className="border-t border-[#e8e6df] bg-white">
          <div className="mx-auto flex max-w-5xl gap-2 overflow-x-auto px-4 sm:px-6">
            {[
              { id: 'items' as const, label: 'รายการลิงก์' },
              { id: 'categories' as const, label: 'หมวดหมู่งาน' },
              { id: 'settings' as const, label: 'ข้อมูลโรงเรียนและรหัสผ่าน' },
            ].map(({ id, label }) => {
              const active = activeTab === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => {
                    setActiveTab(id);
                    if (id === 'settings') setSettingsDraft(data.settings);
                  }}
                  className={`shrink-0 cursor-pointer border-b-2 px-4 py-2 text-[14px] leading-[20px] font-medium transition-colors duration-150 ${
                    active
                      ? 'border-[#0f766e] text-[#0f766e]'
                      : 'border-transparent text-[#667085] hover:text-[#1f2933]'
                  }`}
                >
                  {label}
                </button>
              );
            })}
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl space-y-6 px-4 py-6 sm:px-6">
        {data.authInfo.isDefaultPassword && (
          <div className="flex flex-col items-start justify-between gap-2 rounded-[6px] border border-[#dcdad3] border-l-4 border-l-[#0f766e] bg-white p-4 text-[14px] leading-[20px] text-[#1f2933] sm:flex-row sm:items-center">
            <span>
              ยังใช้รหัสผ่านเริ่มต้นอยู่ แนะนำให้เปลี่ยนรหัสผ่านใหม่ในแท็บ “ข้อมูลโรงเรียนและรหัสผ่าน”
            </span>
            <button
              type="button"
              onClick={() => {
                setActiveTab('settings');
                setSettingsDraft(data.settings);
              }}
              className="shrink-0 cursor-pointer font-medium text-[#0f766e] underline hover:text-[#115e59]"
            >
              เปลี่ยนรหัสผ่าน
            </button>
          </div>
        )}

        {/* ================= TAB 1: WORK ITEMS ================= */}
        {activeTab === 'items' && (
          <div className="space-y-4">
            {/* Compact Summary + Primary Add Action */}
            <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
              <p className="text-[14px] leading-[20px] text-[#667085]">
                ทั้งหมด {stats.total} รายการ (แสดง {stats.published}, ซ่อน {stats.hidden}) • เปิดใช้งานสะสม{' '}
                {stats.totalClicks} ครั้ง
              </p>

              <button
                type="button"
                onClick={() => {
                  setEditingItem(null);
                  setModalOpen(true);
                }}
                className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-[6px] bg-[#0f766e] px-4 text-[14px] leading-[20px] font-medium text-white transition-colors duration-150 hover:bg-[#115e59]"
              >
                <Plus className="h-4 w-4" />
                <span>เพิ่มรายการ</span>
              </button>
            </div>

            {stats.sampleCount > 0 && (
              <div className="flex flex-col items-start justify-between gap-2 rounded-[6px] border border-[#dcdad3] border-l-4 border-l-[#0f766e] bg-white p-4 text-[14px] leading-[20px] text-[#1f2933] sm:flex-row sm:items-center">
                <span>
                  ยังมี {stats.sampleCount} รายการที่ใช้ลิงก์ตัวอย่าง — กด “แก้ไข” เพื่อวางลิงก์จริงของโรงเรียน
                </span>
                <span className="shrink-0 text-[#667085]">
                  อัปเดต {formatThaiDate(data.updatedAt)}
                </span>
              </div>
            )}

            {/* Search & Category Filter */}
            <div className="flex flex-col gap-2 sm:flex-row">
              <div className="relative max-w-sm flex-1">
                <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#667085]" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="ค้นหาชื่องาน หรือรหัส"
                  className="h-10 w-full rounded-[6px] border border-[#c8c5bc] bg-white pr-4 pl-10 text-[16px] leading-[24px] text-[#1f2933] placeholder:text-[#667085] focus:border-[#0f766e] focus:outline-none"
                />
              </div>
              <select
                value={filterCat}
                onChange={(e) => setFilterCat(e.target.value)}
                className="h-10 rounded-[6px] border border-[#c8c5bc] bg-white px-4 text-[16px] leading-[24px] text-[#1f2933] focus:border-[#0f766e] focus:outline-none"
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
            <div className="overflow-x-auto rounded-[6px] border border-[#dcdad3] bg-white">
              <table className="w-full min-w-[760px] border-collapse text-left">
                <thead>
                  <tr className="border-b border-[#dcdad3] bg-[#fafaf8] text-[14px] leading-[20px] font-medium text-[#667085]">
                    <th className="w-16 px-4 py-2 text-center">ลำดับ</th>
                    <th className="px-4 py-2">ชื่องาน</th>
                    <th className="w-44 px-4 py-2">หมวดหมู่</th>
                    <th className="w-40 px-4 py-2">ลิงก์ปลายทาง</th>
                    <th className="w-20 px-4 py-2 text-center">คลิก</th>
                    <th className="w-24 px-4 py-2 text-center">สถานะ</th>
                    <th className="w-36 px-4 py-2 text-right">จัดการ</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#e8e6df]">
                  {filteredItems.map((item) => {
                    const indexInAll = data.items.findIndex((i) => i.id === item.id);
                    const drive = analyzeDriveUrl(item.driveUrl);
                    const cat = categoryMap.get(item.categoryId);
                    const canReorder = !search.trim() && filterCat === 'all';

                    return (
                      <tr
                        key={item.id}
                        className={`hover:bg-[#fafaf8] ${!item.isPublished ? 'opacity-60' : ''}`}
                      >
                        <td className="px-4 py-4 text-center align-top">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              disabled={!canReorder || indexInAll === 0}
                              onClick={() => handleMoveItem(indexInAll, -1)}
                              title="เลื่อนขึ้น"
                              className="cursor-pointer rounded-[4px] p-1 text-[#667085] hover:bg-[#f6f5f1] hover:text-[#1f2933] disabled:cursor-not-allowed disabled:opacity-30"
                            >
                              <ArrowUp className="h-4 w-4" />
                            </button>
                            <button
                              type="button"
                              disabled={!canReorder || indexInAll === data.items.length - 1}
                              onClick={() => handleMoveItem(indexInAll, 1)}
                              title="เลื่อนลง"
                              className="cursor-pointer rounded-[4px] p-1 text-[#667085] hover:bg-[#f6f5f1] hover:text-[#1f2933] disabled:cursor-not-allowed disabled:opacity-30"
                            >
                              <ArrowDown className="h-4 w-4" />
                            </button>
                          </div>
                        </td>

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
                          <p className="mt-1 text-[14px] leading-[20px] text-[#667085]">
                            {item.responsible || '-'}
                          </p>
                        </td>

                        <td className="px-4 py-4 align-top text-[14px] leading-[20px] text-[#667085]">
                          {cat ? cat.name : '-'}
                        </td>

                        <td className="px-4 py-4 align-top text-[14px] leading-[20px]">
                          <a
                            href={item.driveUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-[#0f766e] hover:underline"
                          >
                            <span>{drive.shortLabel}</span>
                            <ExternalLink className="h-4 w-4 shrink-0" />
                          </a>
                          {item.isSample && (
                            <span className="mt-1 block text-[14px] leading-[20px] text-[#667085]">
                              (ลิงก์ตัวอย่าง)
                            </span>
                          )}
                        </td>

                        <td className="px-4 py-4 text-center align-top text-[14px] leading-[20px] text-[#667085]">
                          {item.clicks || 0}
                        </td>

                        <td className="px-4 py-4 text-center align-top">
                          <button
                            type="button"
                            onClick={() => handleTogglePublished(item)}
                            className="inline-flex cursor-pointer items-center gap-1 rounded-[6px] border border-[#c8c5bc] bg-white px-2 py-1 text-[14px] leading-[20px] text-[#1f2933] transition-colors duration-150 hover:bg-[#f6f5f1]"
                          >
                            {item.isPublished ? (
                              <>
                                <Eye className="h-4 w-4 text-[#0f766e]" />
                                <span>แสดง</span>
                              </>
                            ) : (
                              <>
                                <EyeOff className="h-4 w-4 text-[#667085]" />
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
                              className="cursor-pointer rounded-[6px] border border-[#c8c5bc] bg-white px-2 py-1 text-[14px] leading-[20px] font-medium text-[#1f2933] transition-colors duration-150 hover:bg-[#f6f5f1]"
                            >
                              แก้ไข
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteItem(item)}
                              aria-label={`ลบ ${item.title}`}
                              className="cursor-pointer rounded-[6px] border border-[#c8c5bc] bg-white px-2 py-1 text-[14px] leading-[20px] font-medium text-[#b42318] transition-colors duration-150 hover:bg-[#fef3f2]"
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
                        colSpan={7}
                        className="px-4 py-8 text-center text-[14px] leading-[20px] text-[#667085]"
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

        {/* ================= TAB 2: CATEGORIES ================= */}
        {activeTab === 'categories' && (
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            <div className="lg:col-span-4">
              <form
                onSubmit={handleAddCategory}
                className="space-y-4 rounded-[6px] border border-[#dcdad3] bg-white p-6"
              >
                <h2 className="text-[16px] leading-[24px] font-semibold text-[#1f2933]">
                  เพิ่มหมวดหมู่งาน
                </h2>

                <div>
                  <label className="mb-2 block text-[14px] leading-[20px] font-medium text-[#1f2933]">
                    ลำดับหมวด (เช่น 06)
                  </label>
                  <input
                    type="text"
                    value={newCatCode}
                    onChange={(e) => setNewCatCode(e.target.value)}
                    placeholder={String(data.categories.length + 1).padStart(2, '0')}
                    className="h-10 w-full rounded-[6px] border border-[#c8c5bc] bg-white px-4 text-[16px] leading-[24px] text-[#1f2933] focus:border-[#0f766e] focus:outline-none"
                  />
                </div>

                <div>
                  <label className="mb-2 block text-[14px] leading-[20px] font-medium text-[#1f2933]">
                    ชื่อหมวดหมู่ *
                  </label>
                  <input
                    type="text"
                    required
                    value={newCatName}
                    onChange={(e) => setNewCatName(e.target.value)}
                    placeholder="เช่น งานกิจกรรมพัฒนาผู้เรียน"
                    className="h-10 w-full rounded-[6px] border border-[#c8c5bc] bg-white px-4 text-[16px] leading-[24px] text-[#1f2933] focus:border-[#0f766e] focus:outline-none"
                  />
                </div>

                <div>
                  <label className="mb-2 block text-[14px] leading-[20px] font-medium text-[#1f2933]">
                    คำอธิบายสั้น
                  </label>
                  <textarea
                    rows={2}
                    value={newCatDesc}
                    onChange={(e) => setNewCatDesc(e.target.value)}
                    placeholder="ขอบเขตงานในหมวดนี้"
                    className="w-full rounded-[6px] border border-[#c8c5bc] bg-white p-4 text-[16px] leading-[24px] text-[#1f2933] focus:border-[#0f766e] focus:outline-none"
                  />
                </div>

                <button
                  type="submit"
                  className="h-10 w-full cursor-pointer rounded-[6px] bg-[#0f766e] px-4 text-[14px] leading-[20px] font-medium text-white transition-colors duration-150 hover:bg-[#115e59]"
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
                    className="rounded-[6px] border border-[#dcdad3] bg-white p-4"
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
                            className="h-10 rounded-[6px] border border-[#c8c5bc] bg-white px-4 text-[16px] leading-[24px] focus:border-[#0f766e] focus:outline-none sm:col-span-2"
                          />
                          <input
                            type="text"
                            value={editCatDraft.name}
                            onChange={(e) =>
                              setEditCatDraft((prev) => ({ ...prev, name: e.target.value }))
                            }
                            className="h-10 rounded-[6px] border border-[#c8c5bc] bg-white px-4 text-[16px] leading-[24px] focus:border-[#0f766e] focus:outline-none sm:col-span-10"
                          />
                        </div>
                        <input
                          type="text"
                          value={editCatDraft.description}
                          onChange={(e) =>
                            setEditCatDraft((prev) => ({ ...prev, description: e.target.value }))
                          }
                          placeholder="คำอธิบายหมวดหมู่"
                          className="h-10 w-full rounded-[6px] border border-[#c8c5bc] bg-white px-4 text-[16px] leading-[24px] focus:border-[#0f766e] focus:outline-none"
                        />
                        <div className="flex justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => setEditingCatId(null)}
                            className="h-10 cursor-pointer rounded-[6px] border border-[#c8c5bc] bg-white px-4 text-[14px] leading-[20px] font-medium text-[#1f2933] hover:bg-[#f6f5f1]"
                          >
                            ยกเลิก
                          </button>
                          <button
                            type="button"
                            onClick={() => handleSaveCategory(cat.id)}
                            className="h-10 cursor-pointer rounded-[6px] bg-[#0f766e] px-4 text-[14px] leading-[20px] font-medium text-white hover:bg-[#115e59]"
                          >
                            บันทึก
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="flex flex-wrap items-center justify-between gap-4">
                        <div>
                          <p className="text-[16px] leading-[24px] font-medium text-[#1f2933]">
                            {cat.code} {cat.name}
                          </p>
                          {cat.description && (
                            <p className="mt-1 text-[14px] leading-[20px] text-[#667085]">
                              {cat.description}
                            </p>
                          )}
                          <p className="mt-1 text-[14px] leading-[20px] text-[#667085]">
                            {count} รายการ
                          </p>
                        </div>

                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => startEditCategory(cat)}
                            className="cursor-pointer rounded-[6px] border border-[#c8c5bc] bg-white px-4 py-2 text-[14px] leading-[20px] font-medium text-[#1f2933] transition-colors duration-150 hover:bg-[#f6f5f1]"
                          >
                            แก้ไข
                          </button>
                          <button
                            type="button"
                            disabled={data.categories.length <= 1}
                            onClick={() => handleDeleteCategory(cat)}
                            className="cursor-pointer rounded-[6px] border border-[#c8c5bc] bg-white px-4 py-2 text-[14px] leading-[20px] font-medium text-[#b42318] transition-colors duration-150 hover:bg-[#fef3f2] disabled:cursor-not-allowed disabled:opacity-40"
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
              className="space-y-4 rounded-[6px] border border-[#dcdad3] bg-white p-6 lg:col-span-7"
            >
              <h2 className="border-b border-[#e8e6df] pb-2 text-[16px] leading-[24px] font-semibold text-[#1f2933]">
                ข้อมูลโรงเรียนและประกาศ
              </h2>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-2 block text-[14px] leading-[20px] font-medium text-[#1f2933]">
                    ชื่อโรงเรียน
                  </label>
                  <input
                    type="text"
                    value={settingsDraft.schoolName}
                    onChange={(e) =>
                      setSettingsDraft((s) => ({ ...s, schoolName: e.target.value }))
                    }
                    className="h-10 w-full rounded-[6px] border border-[#c8c5bc] bg-white px-4 text-[16px] leading-[24px] focus:border-[#0f766e] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-2 block text-[14px] leading-[20px] font-medium text-[#1f2933]">
                    อักษรย่อโรงเรียน
                  </label>
                  <input
                    type="text"
                    value={settingsDraft.schoolShortName}
                    onChange={(e) =>
                      setSettingsDraft((s) => ({ ...s, schoolShortName: e.target.value }))
                    }
                    className="h-10 w-full rounded-[6px] border border-[#c8c5bc] bg-white px-4 text-[16px] leading-[24px] focus:border-[#0f766e] focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-2 block text-[14px] leading-[20px] font-medium text-[#1f2933]">
                    ชื่อฝ่ายงาน
                  </label>
                  <input
                    type="text"
                    value={settingsDraft.departmentName}
                    onChange={(e) =>
                      setSettingsDraft((s) => ({ ...s, departmentName: e.target.value }))
                    }
                    className="h-10 w-full rounded-[6px] border border-[#c8c5bc] bg-white px-4 text-[16px] leading-[24px] focus:border-[#0f766e] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-2 block text-[14px] leading-[20px] font-medium text-[#1f2933]">
                    ภาคเรียน / ปีการศึกษา
                  </label>
                  <input
                    type="text"
                    value={settingsDraft.academicYear}
                    onChange={(e) =>
                      setSettingsDraft((s) => ({ ...s, academicYear: e.target.value }))
                    }
                    className="h-10 w-full rounded-[6px] border border-[#c8c5bc] bg-white px-4 text-[16px] leading-[24px] focus:border-[#0f766e] focus:outline-none"
                  />
                </div>
              </div>

              <div className="space-y-4 rounded-[6px] border border-[#dcdad3] bg-[#fafaf8] p-4">
                <label className="flex cursor-pointer items-center gap-2 text-[14px] leading-[20px] font-medium text-[#1f2933]">
                  <input
                    type="checkbox"
                    checked={settingsDraft.announcementEnabled}
                    onChange={(e) =>
                      setSettingsDraft((s) => ({ ...s, announcementEnabled: e.target.checked }))
                    }
                    className="h-4 w-4 accent-[#0f766e]"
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
                    className="h-10 rounded-[6px] border border-[#c8c5bc] bg-white px-4 text-[16px] leading-[24px] focus:border-[#0f766e] focus:outline-none sm:col-span-4"
                  />
                  <input
                    type="text"
                    value={settingsDraft.announcementText}
                    onChange={(e) =>
                      setSettingsDraft((s) => ({ ...s, announcementText: e.target.value }))
                    }
                    placeholder="ข้อความประกาศ"
                    className="h-10 rounded-[6px] border border-[#c8c5bc] bg-white px-4 text-[16px] leading-[24px] focus:border-[#0f766e] focus:outline-none sm:col-span-8"
                  />
                </div>
              </div>

              <div>
                <label className="mb-2 block text-[14px] leading-[20px] font-medium text-[#1f2933]">
                  ไฟล์/ลิงก์รูปตราโรงเรียน
                </label>
                <div className="flex items-center gap-4">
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
                    className="h-10 flex-1 rounded-[6px] border border-[#c8c5bc] bg-white px-4 text-[16px] leading-[24px] focus:border-[#0f766e] focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="mb-2 block text-[14px] leading-[20px] font-medium text-[#1f2933]">
                  ที่อยู่โรงเรียน
                </label>
                <input
                  type="text"
                  value={settingsDraft.address}
                  onChange={(e) =>
                    setSettingsDraft((s) => ({ ...s, address: e.target.value }))
                  }
                  className="h-10 w-full rounded-[6px] border border-[#c8c5bc] bg-white px-4 text-[16px] leading-[24px] focus:border-[#0f766e] focus:outline-none"
                />
              </div>

              <div className="flex justify-end border-t border-[#e8e6df] pt-4">
                <button
                  type="submit"
                  disabled={savingSettings}
                  className="h-10 cursor-pointer rounded-[6px] bg-[#0f766e] px-4 text-[14px] leading-[20px] font-medium text-white transition-colors duration-150 hover:bg-[#115e59] disabled:opacity-60"
                >
                  {savingSettings ? 'กำลังบันทึก...' : 'บันทึกข้อมูล'}
                </button>
              </div>
            </form>

            <div className="space-y-6 lg:col-span-5">
              <form
                onSubmit={handleChangePassword}
                className="space-y-4 rounded-[6px] border border-[#dcdad3] bg-white p-6"
              >
                <div className="border-b border-[#e8e6df] pb-2">
                  <h2 className="text-[16px] leading-[24px] font-semibold text-[#1f2933]">
                    เปลี่ยนรหัสผ่าน
                  </h2>
                  <p className="mt-1 text-[14px] leading-[20px] text-[#667085]">
                    บัญชีผู้ใช้: <strong className="text-[#1f2933]">{data.authInfo.username}</strong>
                  </p>
                </div>

                <div>
                  <label className="mb-2 block text-[14px] leading-[20px] font-medium text-[#1f2933]">
                    รหัสผ่านปัจจุบัน
                  </label>
                  <input
                    type="password"
                    required
                    value={currentPassword}
                    onChange={(e) => setCurrentPassword(e.target.value)}
                    className="h-10 w-full rounded-[6px] border border-[#c8c5bc] bg-white px-4 text-[16px] leading-[24px] focus:border-[#0f766e] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-2 block text-[14px] leading-[20px] font-medium text-[#1f2933]">
                    รหัสผ่านใหม่ (อย่างน้อย 6 ตัวอักษร)
                  </label>
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    className="h-10 w-full rounded-[6px] border border-[#c8c5bc] bg-white px-4 text-[16px] leading-[24px] focus:border-[#0f766e] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-2 block text-[14px] leading-[20px] font-medium text-[#1f2933]">
                    ยืนยันรหัสผ่านใหม่
                  </label>
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    className="h-10 w-full rounded-[6px] border border-[#c8c5bc] bg-white px-4 text-[16px] leading-[24px] focus:border-[#0f766e] focus:outline-none"
                  />
                </div>

                <button
                  type="submit"
                  disabled={savingPassword}
                  className="h-10 w-full cursor-pointer rounded-[6px] bg-[#0f766e] px-4 text-[14px] leading-[20px] font-medium text-white transition-colors duration-150 hover:bg-[#115e59] disabled:opacity-60"
                >
                  {savingPassword ? 'กำลังบันทึก...' : 'เปลี่ยนรหัสผ่าน'}
                </button>
              </form>

              <div className="space-y-4 rounded-[6px] border border-[#dcdad3] bg-white p-6">
                <div className="border-b border-[#e8e6df] pb-2">
                  <h2 className="text-[16px] leading-[24px] font-semibold text-[#1f2933]">
                    สำรองและนำเข้าข้อมูล
                  </h2>
                  <p className="mt-1 text-[14px] leading-[20px] text-[#667085]">
                    ส่งออกรายการทั้งหมดเป็นไฟล์ .json
                  </p>
                </div>

                <div className="flex flex-col gap-2 sm:flex-row">
                  <button
                    type="button"
                    onClick={handleExport}
                    className="h-10 flex-1 cursor-pointer rounded-[6px] border border-[#c8c5bc] bg-white px-4 text-[14px] leading-[20px] font-medium text-[#1f2933] transition-colors duration-150 hover:bg-[#f6f5f1]"
                  >
                    ส่งออกไฟล์
                  </button>
                  <button
                    type="button"
                    onClick={() => importInputRef.current?.click()}
                    className="h-10 flex-1 cursor-pointer rounded-[6px] border border-[#c8c5bc] bg-white px-4 text-[14px] leading-[20px] font-medium text-[#1f2933] transition-colors duration-150 hover:bg-[#f6f5f1]"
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
