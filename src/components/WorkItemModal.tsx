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
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="modal-work-title"
    >
      <div className="flex max-h-[90vh] w-full max-w-xl flex-col overflow-hidden rounded-[6px] border border-[#dcdad3] bg-white">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#dcdad3] px-6 py-4">
          <h2 id="modal-work-title" className="text-[24px] leading-[32px] font-semibold text-[#1f2933]">
            {item ? 'แก้ไขรายการลิงก์' : 'เพิ่มรายการลิงก์'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="ปิดหน้าต่าง"
            className="cursor-pointer rounded-[6px] p-2 text-[#667085] transition-colors duration-150 hover:bg-[#f6f5f1] hover:text-[#1f2933]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="flex min-h-0 flex-1 flex-col">
          <div className="flex-1 space-y-4 overflow-y-auto p-6">
            {error && (
              <div className="rounded-[6px] border border-[#f5c2c0] bg-[#fef3f2] px-4 py-2 text-[14px] leading-[20px] text-[#b42318]">
                {error}
              </div>
            )}

            {/* Google Drive URL */}
            <div className="rounded-[6px] border border-[#dcdad3] bg-[#fafaf8] p-4">
              <div className="mb-2 flex items-center justify-between gap-2">
                <label className="text-[14px] leading-[20px] font-medium text-[#1f2933]">
                  ลิงก์ Google Drive *
                </label>
                {linkInfo.valid && (
                  <a
                    href={driveUrl.trim()}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-[14px] leading-[20px] font-medium text-[#0f766e] hover:underline"
                  >
                    <span>ทดสอบเปิดลิงก์</span>
                    <ExternalLink className="h-4 w-4" />
                  </a>
                )}
              </div>

              <input
                type="url"
                required
                value={driveUrl}
                onChange={(e) => setDriveUrl(e.target.value)}
                placeholder="https://drive.google.com/drive/folders/..."
                className="h-10 w-full rounded-[6px] border border-[#c8c5bc] bg-white px-4 text-[16px] leading-[24px] text-[#1f2933] placeholder:text-[#667085] focus:border-[#0f766e] focus:outline-none"
              />

              <p className="mt-2 text-[14px] leading-[20px] text-[#667085]">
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
                <label className="mb-2 block text-[14px] leading-[20px] font-medium text-[#1f2933]">
                  ชื่องาน *
                </label>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="เช่น ส่งแผนการจัดการเรียนรู้, แบบบันทึก ปพ.5"
                  className="h-10 w-full rounded-[6px] border border-[#c8c5bc] bg-white px-4 text-[16px] leading-[24px] text-[#1f2933] placeholder:text-[#667085] focus:border-[#0f766e] focus:outline-none"
                />
              </div>
              <div className="sm:col-span-3">
                <label className="mb-2 block text-[14px] leading-[20px] font-medium text-[#1f2933]">
                  รหัสงาน
                </label>
                <input
                  type="text"
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                  placeholder="AC-01"
                  className="h-10 w-full rounded-[6px] border border-[#c8c5bc] bg-white px-4 text-[16px] leading-[24px] text-[#1f2933] focus:border-[#0f766e] focus:outline-none"
                />
              </div>
            </div>

            {/* Category & Responsible */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-2 block text-[14px] leading-[20px] font-medium text-[#1f2933]">
                  หมวดหมู่
                </label>
                <select
                  value={categoryId}
                  onChange={(e) => setCategoryId(e.target.value)}
                  className="h-10 w-full rounded-[6px] border border-[#c8c5bc] bg-white px-4 text-[16px] leading-[24px] text-[#1f2933] focus:border-[#0f766e] focus:outline-none"
                >
                  {categories.map((cat) => (
                    <option key={cat.id} value={cat.id}>
                      {cat.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-2 block text-[14px] leading-[20px] font-medium text-[#1f2933]">
                  ผู้รับผิดชอบ
                </label>
                <input
                  type="text"
                  value={responsible}
                  onChange={(e) => setResponsible(e.target.value)}
                  placeholder="เช่น งานวัดและประเมินผล"
                  className="h-10 w-full rounded-[6px] border border-[#c8c5bc] bg-white px-4 text-[16px] leading-[24px] text-[#1f2933] placeholder:text-[#667085] focus:border-[#0f766e] focus:outline-none"
                />
              </div>
            </div>

            {/* Description */}
            <div>
              <label className="mb-2 block text-[14px] leading-[20px] font-medium text-[#1f2933]">
                คำอธิบายเพิ่มเติม
              </label>
              <textarea
                rows={2}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="รายละเอียดเอกสารในโฟลเดอร์ (ถ้ามี)"
                className="w-full rounded-[6px] border border-[#c8c5bc] bg-white p-4 text-[16px] leading-[24px] text-[#1f2933] placeholder:text-[#667085] focus:border-[#0f766e] focus:outline-none"
              />
            </div>

            {/* Badge + Icon Select + Toggles */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-2 block text-[14px] leading-[20px] font-medium text-[#1f2933]">
                  ป้ายกำกับ (ถ้ามี)
                </label>
                <input
                  type="text"
                  value={badge}
                  onChange={(e) => setBadge(e.target.value)}
                  placeholder="เช่น ส่งด่วน, 2569"
                  className="h-10 w-full rounded-[6px] border border-[#c8c5bc] bg-white px-4 text-[16px] leading-[24px] text-[#1f2933] placeholder:text-[#667085] focus:border-[#0f766e] focus:outline-none"
                />
                <div className="mt-2 flex flex-wrap gap-2">
                  {BADGE_PRESETS.map((preset) => (
                    <button
                      key={preset || 'none'}
                      type="button"
                      onClick={() => setBadge(preset)}
                      className={`cursor-pointer rounded-[6px] border px-2 py-1 text-[14px] leading-[20px] transition-colors duration-150 ${
                        badge === preset
                          ? 'border-[#0f766e] bg-[#0f766e] text-white'
                          : 'border-[#c8c5bc] bg-white text-[#1f2933] hover:bg-[#f6f5f1]'
                      }`}
                    >
                      {preset || 'ไม่ใส่'}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-4">
                <div>
                  <label className="mb-2 block text-[14px] leading-[20px] font-medium text-[#1f2933]">
                    สัญลักษณ์หมวดงาน
                  </label>
                  <div className="flex items-center gap-2">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[6px] border border-[#dcdad3] bg-[#fafaf8] text-[#1f2933]">
                      <WorkIcon name={icon} className="h-4 w-4" />
                    </div>
                    <select
                      value={icon}
                      onChange={(e) => setIcon(e.target.value)}
                      className="h-10 flex-1 rounded-[6px] border border-[#c8c5bc] bg-white px-4 text-[16px] leading-[24px] text-[#1f2933] focus:border-[#0f766e] focus:outline-none"
                    >
                      {ACADEMIC_ICONS.map(({ key, label }) => (
                        <option key={key} value={key}>
                          {label}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="space-y-2 rounded-[6px] border border-[#dcdad3] bg-[#fafaf8] p-4">
                  <label className="flex cursor-pointer items-center gap-2 text-[14px] leading-[20px] text-[#1f2933]">
                    <input
                      type="checkbox"
                      checked={featured}
                      onChange={(e) => setFeatured(e.target.checked)}
                      className="h-4 w-4 accent-[#0f766e]"
                    />
                    <span>แสดงในหมวดงานใช้บ่อย</span>
                  </label>

                  <label className="flex cursor-pointer items-center gap-2 text-[14px] leading-[20px] text-[#1f2933]">
                    <input
                      type="checkbox"
                      checked={isPublished}
                      onChange={(e) => setIsPublished(e.target.checked)}
                      className="h-4 w-4 accent-[#0f766e]"
                    />
                    <span>แสดงบนหน้าเว็บ</span>
                  </label>
                </div>
              </div>
            </div>
          </div>

          {/* Footer */}
          <div className="flex shrink-0 items-center justify-end gap-2 border-t border-[#dcdad3] bg-[#fafaf8] px-6 py-4">
            <button
              type="button"
              onClick={onClose}
              className="h-10 cursor-pointer rounded-[6px] border border-[#c8c5bc] bg-white px-4 text-[14px] leading-[20px] font-medium text-[#1f2933] transition-colors duration-150 hover:bg-[#f6f5f1]"
            >
              ยกเลิก
            </button>
            <button
              type="submit"
              disabled={saving}
              className="h-10 cursor-pointer rounded-[6px] bg-[#0f766e] px-4 text-[14px] leading-[20px] font-medium text-white transition-colors duration-150 hover:bg-[#115e59] disabled:opacity-60"
            >
              {saving ? 'กำลังบันทึก...' : 'บันทึกข้อมูล'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
