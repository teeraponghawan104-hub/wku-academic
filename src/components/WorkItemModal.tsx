import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  ExternalLink,
  Link2,
  Save,
  Star,
  X,
} from 'lucide-react';
import type { Category, WorkItem } from '../types';
import { analyzeDriveUrl } from '../lib/driveUtils';
import { ACADEMIC_ICONS } from '../lib/icons';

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
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0B2559]/45 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="modal-work-title"
    >
      <div className="flex max-h-[92vh] w-full max-w-xl flex-col overflow-hidden rounded-xl border border-[#DCE4F0] bg-white shadow-xl">
        {/* Clean White Header */}
        <div className="flex items-center justify-between border-b border-[#E5EAF2] px-5 py-3.5">
          <h2 id="modal-work-title" className="font-heading text-[1.08rem] font-bold text-[#0B2559]">
            {item ? 'แก้ไขรายการงาน' : 'เพิ่มรายการงาน'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="ปิดหน้าต่าง"
            className="cursor-pointer rounded-lg p-1.5 text-[#64748B] transition-colors duration-150 hover:bg-[#F1F5FB] hover:text-[#0F2147]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="flex min-h-0 flex-1 flex-col">
          <div className="flex-1 space-y-4 overflow-y-auto p-5">
          {error && (
            <div className="flex items-start gap-2 rounded-lg border border-[#FECACA] bg-[#FEF2F2] px-3 py-2 text-[13px] text-[#B91C1C]">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* Highlighted Google Drive URL Field */}
          <div className="rounded-xl border border-[#D4E4FC] bg-[#F3F7FE] p-3.5">
            <div className="mb-1.5 flex items-center justify-between gap-2">
              <label className="flex items-center gap-1.5 text-[13px] font-semibold text-[#0F2147]">
                <Link2 className="h-4 w-4 text-[#143E96]" />
                ลิงก์ Google Drive *
              </label>
              {linkInfo.valid && (
                <a
                  href={driveUrl.trim()}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-[12px] font-semibold text-[#143E96] hover:underline"
                >
                  ทดสอบเปิดลิงก์
                  <ExternalLink className="h-3.5 w-3.5" />
                </a>
              )}
            </div>

            <input
              type="url"
              required
              value={driveUrl}
              onChange={(e) => setDriveUrl(e.target.value)}
              placeholder="วางลิงก์จาก Google Drive เช่น https://drive.google.com/drive/folders/..."
              className="h-10 w-full rounded-lg border border-[#CBD9F2] bg-white px-3 text-[14px] text-[#0F2147] placeholder:text-[#8A9BB5] focus:border-[#143E96] focus:outline-none"
            />

            <div className="mt-1.5 flex flex-wrap items-center justify-between gap-2 text-[12px]">
              {driveUrl.trim() ? (
                linkInfo.valid ? (
                  <span className="inline-flex items-center gap-1.5 font-medium text-[#15803D]">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    ตรวจพบ: {linkInfo.label}
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1.5 font-medium text-[#B91C1C]">
                    <AlertCircle className="h-3.5 w-3.5" />
                    กรุณาวางลิงก์ที่ขึ้นต้นด้วย https://
                  </span>
                )
              ) : (
                <span className="text-[#4B6694]">
                  ตั้งสิทธิ์แชร์ใน Google Drive เป็น “ทุกคนที่มีลิงก์ดูได้” เพื่อให้ครูเปิดใช้งานได้ทันที
                </span>
              )}
            </div>
          </div>

          {/* Title & Code */}
          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-12">
            <div className="sm:col-span-9">
              <label className="mb-1.5 block text-[13px] font-medium text-[#1E293B]">
                ชื่องาน *
              </label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="เช่น ส่งแผนการจัดการเรียนรู้, แบบบันทึก ปพ.5"
                className="h-10 w-full rounded-lg border border-[#CFD8E6] bg-white px-3 text-[14px] text-[#0F2147] focus:border-[#143E96] focus:outline-none"
              />
            </div>
            <div className="sm:col-span-3">
              <label className="mb-1.5 block text-[13px] font-medium text-[#1E293B]">
                รหัสงาน
              </label>
              <input
                type="text"
                value={code}
                onChange={(e) => setCode(e.target.value)}
                placeholder="AC-01"
                className="h-10 w-full rounded-lg border border-[#CFD8E6] bg-white px-3 text-[14px] font-semibold text-[#0F2147] focus:border-[#143E96] focus:outline-none"
              />
            </div>
          </div>

          {/* Category & Responsible */}
          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-[13px] font-medium text-[#1E293B]">
                หมวดหมู่
              </label>
              <select
                value={categoryId}
                onChange={(e) => setCategoryId(e.target.value)}
                className="h-10 w-full rounded-lg border border-[#CFD8E6] bg-white px-3 text-[14px] text-[#0F2147] focus:border-[#143E96] focus:outline-none"
              >
                {categories.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1.5 block text-[13px] font-medium text-[#1E293B]">
                ผู้รับผิดชอบ
              </label>
              <input
                type="text"
                value={responsible}
                onChange={(e) => setResponsible(e.target.value)}
                placeholder="เช่น งานวัดและประเมินผล"
                className="h-10 w-full rounded-lg border border-[#CFD8E6] bg-white px-3 text-[14px] text-[#0F2147] focus:border-[#143E96] focus:outline-none"
              />
            </div>
          </div>

          {/* Description */}
          <div>
            <label className="mb-1.5 block text-[13px] font-medium text-[#1E293B]">
              คำอธิบายเพิ่มเติม
            </label>
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="รายละเอียดเอกสารในโฟลเดอร์ (ถ้ามี)..."
              className="w-full rounded-lg border border-[#CFD8E6] bg-white p-3 text-[14px] leading-relaxed text-[#0F2147] focus:border-[#143E96] focus:outline-none"
            />
          </div>

          {/* Badge + Toggles */}
          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-[13px] font-medium text-[#1E293B]">
                ป้ายกำกับ (ถ้ามี)
              </label>
              <input
                type="text"
                value={badge}
                onChange={(e) => setBadge(e.target.value)}
                placeholder="เช่น ส่งด่วน, 2569"
                className="h-10 w-full rounded-lg border border-[#CFD8E6] bg-white px-3 text-[14px] text-[#0F2147] focus:border-[#143E96] focus:outline-none"
              />
              <div className="mt-2 flex flex-wrap gap-1.5">
                {BADGE_PRESETS.map((preset) => (
                  <button
                    key={preset || 'none'}
                    type="button"
                    onClick={() => setBadge(preset)}
                    className={`cursor-pointer rounded-md px-2 py-0.5 text-[11.5px] font-medium transition-colors duration-150 ${
                      badge === preset
                        ? 'bg-[#0B2559] text-white'
                        : 'bg-[#F1F5FB] text-[#475569] hover:bg-[#E2ECF9]'
                    }`}
                  >
                    {preset || 'ไม่ใส่'}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2.5 rounded-xl border border-[#DCE4F0] bg-[#F8FAFC] p-3">
              <label className="flex cursor-pointer items-start gap-2.5">
                <input
                  type="checkbox"
                  checked={featured}
                  onChange={(e) => setFeatured(e.target.checked)}
                  className="mt-0.5 h-4 w-4 accent-[#143E96]"
                />
                <div>
                  <span className="flex items-center gap-1 text-[13px] font-semibold text-[#0F2147]">
                    <Star className="h-3.5 w-3.5 text-[#143E96]" />
                    ปักหมุดงานใช้บ่อย
                  </span>
                  <span className="block text-[11.5px] text-[#64748B]">
                    แสดงในหมวดงานใช้บ่อย
                  </span>
                </div>
              </label>

              <label className="flex cursor-pointer items-start gap-2.5 border-t border-[#E6EDF8] pt-2.5">
                <input
                  type="checkbox"
                  checked={isPublished}
                  onChange={(e) => setIsPublished(e.target.checked)}
                  className="mt-0.5 h-4 w-4 accent-[#143E96]"
                />
                <div>
                  <span className="block text-[13px] font-semibold text-[#0F2147]">
                    แสดงบนหน้าเว็บ
                  </span>
                  <span className="block text-[11.5px] text-[#64748B]">
                    ปิดไว้เพื่อซ่อนชั่วคราวโดยไม่ลบ
                  </span>
                </div>
              </label>
            </div>
          </div>

          {/* Compact Icon Picker */}
          <div>
            <label className="mb-1.5 block text-[13px] font-medium text-[#1E293B]">
              ไอคอนปุ่มงาน
            </label>
            <div className="grid grid-cols-4 gap-1.5 sm:grid-cols-6">
              {ACADEMIC_ICONS.map(({ key, label, Icon }) => {
                const active = icon === key;
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setIcon(key)}
                    className={`flex cursor-pointer flex-col items-center gap-1 rounded-lg border px-1 py-1.5 text-center transition-colors duration-150 ${
                      active
                        ? 'border-[#0B2559] bg-[#0B2559] text-white'
                        : 'border-[#E2E8F2] bg-white text-[#475569] hover:border-[#143E96] hover:bg-[#F3F6FB]'
                    }`}
                  >
                    <Icon className="h-4 w-4" strokeWidth={1.7} />
                    <span className="w-full truncate text-[10.5px]">{label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          </div>

          {/* Sticky Modal Footer Actions */}
          <div className="flex shrink-0 items-center justify-end gap-2.5 border-t border-[#E5EAF2] bg-[#FAFBFD] px-5 py-3">
            <button
              type="button"
              onClick={onClose}
              className="h-9 cursor-pointer rounded-lg border border-[#CFD8E6] bg-white px-4 text-[13.5px] font-medium text-[#475569] transition-colors duration-150 hover:bg-[#F4F7FC]"
            >
              ยกเลิก
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg bg-[#0B2559] px-4 text-[13.5px] font-semibold text-white transition-colors duration-150 hover:bg-[#143E96] disabled:opacity-60"
            >
              <Save className="h-4 w-4" />
              <span>{saving ? 'กำลังบันทึก...' : 'บันทึก'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
