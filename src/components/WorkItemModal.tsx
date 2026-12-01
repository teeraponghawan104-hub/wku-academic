import React, { useEffect, useState } from 'react';
import { ExternalLink, X } from 'lucide-react';
import type { Category, WorkItem } from '../types';
import { analyzeDriveUrl } from '../lib/driveUtils';
import { ACADEMIC_ICONS, WorkIcon } from '../lib/icons';

interface WorkItemModalProps {
  open: boolean;
  item: WorkItem | null;
  categories: Category[];
  nextAutoCode: string;
  onClose: () => void;
  onSave: (payload: Partial<WorkItem>, editId?: string) => Promise<void>;
}

const BADGE_PRESETS = ['', 'ส่งด่วน', '2569', 'สำคัญ', 'เปิดรับส่ง'];

export function WorkItemModal({
  open,
  item,
  categories,
  nextAutoCode,
  onClose,
  onSave,
}: WorkItemModalProps) {
  const [title, setTitle] = useState('');
  const [code, setCode] = useState('');
  const [driveUrl, setDriveUrl] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [description, setDescription] = useState('');
  const [responsible, setResponsible] = useState('');
  const [icon, setIcon] = useState('book-open');
  const [badge, setBadge] = useState('');
  const [featured, setFeatured] = useState(false);
  const [isPublished, setIsPublished] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    setError('');
    if (item) {
      setTitle(item.title);
      setCode(item.code);
      setDriveUrl(item.driveUrl);
      setCategoryId(item.categoryId);
      setDescription(item.description);
      setResponsible(item.responsible);
      setIcon(item.icon || 'folder');
      setBadge(item.badge || '');
      setFeatured(Boolean(item.featured));
      setIsPublished(item.isPublished !== false);
    } else {
      setTitle('');
      setCode(nextAutoCode);
      setDriveUrl('');
      setCategoryId(categories[0]?.id || '');
      setDescription('');
      setResponsible('กลุ่มบริหารงานวิชาการ');
      setIcon('folder-check');
      setBadge('');
      setFeatured(false);
      setIsPublished(true);
    }
  }, [open, item, categories, nextAutoCode]);

  if (!open) return null;

  const linkInfo = analyzeDriveUrl(driveUrl);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (!title.trim()) {
      setError('กรุณาระบุชื่องาน');
      return;
    }
    if (!linkInfo.valid) {
      setError('กรุณาวางลิงก์ Google Drive ที่ถูกต้อง (ต้องขึ้นต้นด้วย https://)');
      return;
    }

    setSaving(true);
    try {
      await onSave(
        {
          title: title.trim(),
          code: code.trim() || nextAutoCode,
          driveUrl: driveUrl.trim(),
          categoryId,
          description: description.trim(),
          responsible: responsible.trim() || 'กลุ่มบริหารงานวิชาการ',
          icon,
          badge: badge.trim(),
          featured,
          isPublished,
          isSample: false,
        },
        item?.id,
      );
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'บันทึกข้อมูลไม่สำเร็จ');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#081D47]/55 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="modal-work-title"
    >
      <div className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-[#DCE4F2] bg-white shadow-[0_24px_48px_-12px_rgba(8,29,71,0.3)]">
        {/* Header */}
        <div className="flex items-center justify-between border-b-[3px] border-[#EAB308] bg-gradient-to-r from-[#081D47] via-[#0B2559] to-[#133B8A] px-6 py-4 text-white">
          <h2 id="modal-work-title" className="font-display text-[20px] leading-[28px] font-bold text-white">
            {item ? 'แก้ไขปุ่มเมนูงานวิชาการ' : 'เพิ่มปุ่มเมนูงานวิชาการ'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="ปิดหน้าต่าง"
            className="cursor-pointer rounded-lg p-2 text-blue-100 transition-colors duration-150 hover:bg-white/15 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="flex min-h-0 flex-1 flex-col">
          <div className="flex-1 space-y-4 overflow-y-auto p-6">
            {error && (
              <div className="rounded-xl border border-[#FECACA] bg-[#FEF2F2] px-4 py-2.5 text-[14px] leading-[20px] text-[#B91C1C]">
                {error}
              </div>
            )}

            {/* Google Drive URL */}
            <div className="rounded-xl border border-[#DCE4F2] bg-[#F8FAFD] p-4">
              <div className="mb-2 flex items-center justify-between gap-2">
                <label className="text-[14px] leading-[20px] font-medium text-[#0B2149]">
                  ลิงก์ Google Drive *
                </label>
                {linkInfo.valid && (
                  <a
                    href={driveUrl.trim()}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-[13px] leading-[20px] font-medium text-[#15429C] hover:underline"
                  >
                    <span>ทดสอบเปิดลิงก์</span>
                    <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                )}
              </div>

              <input
                type="url"
                required
                value={driveUrl}
                onChange={(e) => setDriveUrl(e.target.value)}
                placeholder="https://drive.google.com/drive/folders/..."
                className="h-10 w-full rounded-xl border border-[#D4DFEF] bg-white px-4 text-[15px] leading-[24px] text-[#0B2149] placeholder:text-[#6B7FA3] focus:border-[#15429C] focus:outline-none"
              />

              <p className="mt-2 text-[13px] leading-[18px] text-[#5B7096]">
                {driveUrl.trim()
                  ? linkInfo.valid
                    ? `ประเภทลิงก์: ${linkInfo.label}`
                    : 'กรุณาวางลิงก์ที่ขึ้นต้นด้วย https://'
                  : 'ตั้งสิทธิ์แชร์ใน Google Drive เป็น “ทุกคนที่มีลิงก์ดูได้” เพื่อให้ครูเปิดใช้งานได้ทันที'}
              </p>
            </div>

            {/* Title & Code */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-12">
              <div className="sm:col-span-9">
                <label className="mb-1.5 block text-[14px] leading-[20px] font-medium text-[#0B2149]">
                  ชื่อปุ่มเมนู / ชื่องาน *
                </label>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="เช่น ส่งแผนการจัดการเรียนรู้, แบบบันทึก ปพ.5"
                  className="h-10 w-full rounded-xl border border-[#D4DFEF] bg-white px-4 text-[15px] leading-[24px] text-[#0B2149] placeholder:text-[#6B7FA3] focus:border-[#15429C] focus:outline-none"
                />
              </div>
              <div className="sm:col-span-3">
                <label className="mb-1.5 block text-[14px] leading-[20px] font-medium text-[#0B2149]">
                  รหัสงาน
                </label>
                <input
                  type="text"
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                  placeholder="AC-01"
                  className="h-10 w-full rounded-xl border border-[#D4DFEF] bg-white px-4 text-[15px] leading-[24px] text-[#0B2149] focus:border-[#15429C] focus:outline-none"
                />
              </div>
            </div>

            {/* Category & Responsible */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-[14px] leading-[20px] font-medium text-[#0B2149]">
                  หมวดหมู่
                </label>
                <select
                  value={categoryId}
                  onChange={(e) => setCategoryId(e.target.value)}
                  className="h-10 w-full rounded-xl border border-[#D4DFEF] bg-white px-4 text-[15px] leading-[24px] text-[#0B2149] focus:border-[#15429C] focus:outline-none"
                >
                  {categories.map((cat) => (
                    <option key={cat.id} value={cat.id}>
                      {cat.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1.5 block text-[14px] leading-[20px] font-medium text-[#0B2149]">
                  ผู้รับผิดชอบ
                </label>
                <input
                  type="text"
                  value={responsible}
                  onChange={(e) => setResponsible(e.target.value)}
                  placeholder="เช่น งานวัดและประเมินผล"
                  className="h-10 w-full rounded-xl border border-[#D4DFEF] bg-white px-4 text-[15px] leading-[24px] text-[#0B2149] placeholder:text-[#6B7FA3] focus:border-[#15429C] focus:outline-none"
                />
              </div>
            </div>

            {/* Description */}
            <div>
              <label className="mb-1.5 block text-[14px] leading-[20px] font-medium text-[#0B2149]">
                คำอธิบายสั้นใต้ปุ่ม
              </label>
              <textarea
                rows={2}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="รายละเอียดเอกสารในโฟลเดอร์ (ถ้ามี)"
                className="w-full rounded-xl border border-[#D4DFEF] bg-white p-3.5 text-[15px] leading-[24px] text-[#0B2149] placeholder:text-[#6B7FA3] focus:border-[#15429C] focus:outline-none"
              />
            </div>

            {/* Visual Icon Grid Picker */}
            <div>
              <div className="mb-2 flex items-center justify-between">
                <label className="text-[14px] leading-[20px] font-medium text-[#0B2149]">
                  ไอคอนประจำปุ่มเมนู
                </label>
                <span className="text-xs text-[#5B7096]">
                  เลือกแล้ว:{' '}
                  <strong className="text-[#15429C]">
                    {ACADEMIC_ICONS.find((i) => i.key === icon)?.label || icon}
                  </strong>
                </span>
              </div>
              <div className="grid grid-cols-4 gap-2 sm:grid-cols-6">
                {ACADEMIC_ICONS.map(({ key, label }) => {
                  const selected = icon === key;
                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setIcon(key)}
                      title={label}
                      className={`flex cursor-pointer flex-col items-center justify-center gap-1 rounded-xl border p-2.5 text-center transition-colors ${
                        selected
                          ? 'border-[#15429C] bg-[#15429C] text-white shadow-xs'
                          : 'border-[#DCE4F2] bg-[#F8FAFD] text-[#3B527E] hover:border-[#15429C]/40 hover:bg-[#EEF3FC] hover:text-[#15429C]'
                      }`}
                    >
                      <WorkIcon name={key} className="h-5 w-5" />
                      <span className="line-clamp-1 text-[11px] leading-tight">
                        {label}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Badge + Toggles */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-[14px] leading-[20px] font-medium text-[#0B2149]">
                  ป้ายกำกับ (ถ้ามี)
                </label>
                <input
                  type="text"
                  value={badge}
                  onChange={(e) => setBadge(e.target.value)}
                  placeholder="เช่น ส่งด่วน, 2569"
                  className="h-10 w-full rounded-xl border border-[#D4DFEF] bg-white px-4 text-[15px] leading-[24px] text-[#0B2149] placeholder:text-[#6B7FA3] focus:border-[#15429C] focus:outline-none"
                />
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {BADGE_PRESETS.map((preset) => (
                    <button
                      key={preset || 'none'}
                      type="button"
                      onClick={() => setBadge(preset)}
                      className={`cursor-pointer rounded-lg border px-2.5 py-1 text-[13px] leading-[18px] transition-colors duration-150 ${
                        badge === preset
                          ? 'border-[#15429C] bg-[#15429C] text-white'
                          : 'border-[#D4DFEF] bg-white text-[#3B527E] hover:bg-[#F1F5FB]'
                      }`}
                    >
                      {preset || 'ไม่ใส่'}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex flex-col justify-center space-y-2.5 rounded-xl border border-[#DCE4F2] bg-[#F8FAFD] p-4">
                <label className="flex cursor-pointer items-center gap-2.5 text-[14px] leading-[20px] text-[#0B2149]">
                  <input
                    type="checkbox"
                    checked={featured}
                    onChange={(e) => setFeatured(e.target.checked)}
                    className="h-4 w-4 accent-[#15429C]"
                  />
                  <span>ติดดาวเมนูสำคัญ / ใช้บ่อย</span>
                </label>

                <label className="flex cursor-pointer items-center gap-2.5 text-[14px] leading-[20px] text-[#0B2149]">
                  <input
                    type="checkbox"
                    checked={isPublished}
                    onChange={(e) => setIsPublished(e.target.checked)}
                    className="h-4 w-4 accent-[#15429C]"
                  />
                  <span>แสดงบนหน้าเว็บ</span>
                </label>
              </div>
            </div>
          </div>

          {/* Footer */}
          <div className="flex shrink-0 items-center justify-end gap-2 border-t border-[#DCE4F2] bg-[#F8FAFD] px-6 py-4">
            <button
              type="button"
              onClick={onClose}
              className="h-10 cursor-pointer rounded-xl border border-[#D4DFEF] bg-white px-4 text-[14px] leading-[20px] font-medium text-[#0B2149] transition-colors duration-150 hover:bg-[#EEF3FC]"
            >
              ยกเลิก
            </button>
            <button
              type="submit"
              disabled={saving}
              className="h-10 cursor-pointer rounded-xl bg-[#15429C] px-5 text-[14px] leading-[20px] font-medium text-white transition-colors duration-150 hover:bg-[#0F337A] disabled:opacity-60"
            >
              {saving ? 'กำลังบันทึก...' : 'บันทึกข้อมูล'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
