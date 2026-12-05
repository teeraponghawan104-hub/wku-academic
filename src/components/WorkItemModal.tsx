import React, { useEffect, useState } from 'react';
import { ExternalLink, X } from 'lucide-react';
import type { Category, WorkItem, WorkSubmissionSetting } from '../types';
import { analyzeDriveUrl, extractGoogleDriveFolderId } from '../lib/driveUtils';
import { ACADEMIC_ICONS, WorkIcon } from '../lib/icons';
import { ImageUploadField } from './ImageUploadField';

export interface WorkItemSubmissionConfig {
  enabled: boolean;
  deadline: string;
  note: string;
  targetDriveUrl?: string;
}

interface WorkItemModalProps {
  open: boolean;
  item: WorkItem | null;
  submissionSetting?: WorkSubmissionSetting | null;
  categories: Category[];
  nextAutoCode: string;
  onClose: () => void;
  onSave: (
    payload: Partial<WorkItem>,
    editId?: string,
    submissionConfig?: WorkItemSubmissionConfig,
  ) => Promise<void>;
}

const BADGE_PRESETS = ['', 'ส่งด่วน', '2569', 'สำคัญ', 'เปิดรับส่ง'];

export function WorkItemModal({
  open,
  item,
  submissionSetting,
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
  const [iconImageUrl, setIconImageUrl] = useState('');
  const [coverImageUrl, setCoverImageUrl] = useState('');
  const [badge, setBadge] = useState('');
  const [featured, setFeatured] = useState(false);
  const [isPublished, setIsPublished] = useState(true);
  const [acceptsSubmissions, setAcceptsSubmissions] = useState(false);
  const [submissionDeadline, setSubmissionDeadline] = useState('');
  const [submissionNote, setSubmissionNote] = useState('');
  const [targetDriveUrl, setTargetDriveUrl] = useState('');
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
      setIconImageUrl(item.iconImageUrl || '');
      setCoverImageUrl(item.coverImageUrl || '');
      setBadge(item.badge || '');
      setFeatured(Boolean(item.featured));
      setIsPublished(item.isPublished !== false);
      setAcceptsSubmissions(Boolean(submissionSetting?.enabled));
      setSubmissionDeadline(submissionSetting?.deadline || '');
      setSubmissionNote(submissionSetting?.note || '');
      setTargetDriveUrl(submissionSetting?.targetDriveUrl || '');
    } else {
      setTitle('');
      setCode(nextAutoCode);
      setDriveUrl('');
      setCategoryId(categories[0]?.id || '');
      setDescription('');
      setResponsible('กลุ่มบริหารงานวิชาการ');
      setIcon('folder-check');
      setIconImageUrl('');
      setCoverImageUrl('');
      setBadge('');
      setFeatured(false);
      setIsPublished(true);
      setAcceptsSubmissions(false);
      setSubmissionDeadline('');
      setSubmissionNote('');
      setTargetDriveUrl('');
    }
  }, [open, item, submissionSetting, categories, nextAutoCode]);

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
          iconImageUrl: iconImageUrl.trim(),
          coverImageUrl: coverImageUrl.trim(),
          badge: badge.trim(),
          featured,
          isPublished,
          isSample: false,
        },
        item?.id,
        {
          enabled: acceptsSubmissions,
          deadline: submissionDeadline.trim(),
          note: submissionNote.trim(),
          targetDriveUrl: targetDriveUrl.trim(),
        },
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
      <div className="flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-[#dce3ec] bg-white shadow-[0_24px_48px_-12px_rgba(8,29,71,0.3)]">
        {/* Header */}
        <div className="flex items-center justify-between border-b-[3px] border-[#0058e0] bg-[#0099ff] px-6 py-4 text-white">
          <h2 id="modal-work-title" className="font-display text-[20px] leading-[28px] font-bold text-white">
            {item ? 'แก้ไขปุ่มเมนูงานวิชาการ' : 'เพิ่มปุ่มเมนูงานวิชาการ'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="ปิดหน้าต่าง"
            className="cursor-pointer rounded-lg p-2 text-white transition-colors duration-150 hover:bg-white/15 hover:text-white"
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
            <div className="rounded-xl border border-[#dce3ec] bg-[#F8FAFD] p-4">
              <div className="mb-2 flex items-center justify-between gap-2">
                <label className="text-[14px] leading-[20px] font-medium text-[#1b1b1b]">
                  ลิงก์ Google Drive *
                </label>
                {linkInfo.valid && (
                  <a
                    href={driveUrl.trim()}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-[13px] leading-[20px] font-medium text-[#0058e0] hover:underline"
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
                className="h-10 w-full rounded-xl border border-[#cbd5e1] bg-white px-4 text-[15px] leading-[24px] text-[#1b1b1b] placeholder:text-[#6B7FA3] focus:border-[#0058e0] focus:outline-none"
              />

              <p className="mt-2 text-[13px] leading-[18px] text-[#64748b]">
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
                <label className="mb-1.5 block text-[14px] leading-[20px] font-medium text-[#1b1b1b]">
                  ชื่อปุ่มเมนู / ชื่องาน *
                </label>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="เช่น ส่งแผนการจัดการเรียนรู้, แบบบันทึก ปพ.5"
                  className="h-10 w-full rounded-xl border border-[#cbd5e1] bg-white px-4 text-[15px] leading-[24px] text-[#1b1b1b] placeholder:text-[#6B7FA3] focus:border-[#0058e0] focus:outline-none"
                />
              </div>
              <div className="sm:col-span-3">
                <label className="mb-1.5 block text-[14px] leading-[20px] font-medium text-[#1b1b1b]">
                  รหัสงาน
                </label>
                <input
                  type="text"
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                  placeholder="AC-01"
                  className="h-10 w-full rounded-xl border border-[#cbd5e1] bg-white px-4 text-[15px] leading-[24px] text-[#1b1b1b] focus:border-[#0058e0] focus:outline-none"
                />
              </div>
            </div>

            {/* Category & Responsible */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-[14px] leading-[20px] font-medium text-[#1b1b1b]">
                  หมวดหมู่
                </label>
                <select
                  value={categoryId}
                  onChange={(e) => setCategoryId(e.target.value)}
                  className="h-10 w-full rounded-xl border border-[#cbd5e1] bg-white px-4 text-[15px] leading-[24px] text-[#1b1b1b] focus:border-[#0058e0] focus:outline-none"
                >
                  {categories.map((cat) => (
                    <option key={cat.id} value={cat.id}>
                      {cat.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1.5 block text-[14px] leading-[20px] font-medium text-[#1b1b1b]">
                  ผู้รับผิดชอบ
                </label>
                <input
                  type="text"
                  value={responsible}
                  onChange={(e) => setResponsible(e.target.value)}
                  placeholder="เช่น งานวัดและประเมินผล"
                  className="h-10 w-full rounded-xl border border-[#cbd5e1] bg-white px-4 text-[15px] leading-[24px] text-[#1b1b1b] placeholder:text-[#6B7FA3] focus:border-[#0058e0] focus:outline-none"
                />
              </div>
            </div>

            {/* Description */}
            <div>
              <label className="mb-1.5 block text-[14px] leading-[20px] font-medium text-[#1b1b1b]">
                คำอธิบายสั้นใต้ปุ่ม
              </label>
              <textarea
                rows={2}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="รายละเอียดเอกสารในโฟลเดอร์ (ถ้ามี)"
                className="w-full rounded-xl border border-[#cbd5e1] bg-white p-3.5 text-[15px] leading-[24px] text-[#1b1b1b] placeholder:text-[#6B7FA3] focus:border-[#0058e0] focus:outline-none"
              />
            </div>

            {/* Custom Icon Image Upload (Replaces standard Lucide Icon) */}
            <ImageUploadField
              label="เปลี่ยนไอคอนงานเป็นรูปภาพ (ถ้าต้องการ)"
              value={iconImageUrl}
              onChange={setIconImageUrl}
              folder="work-icons"
              shape="square"
              hint="หากอัปโหลดรูป ระบบจะแสดงรูปนี้แทนไอคอนมาตรฐานทั้งบนการ์ดงานและปุ่มเมนูลัด"
            />

            {/* Cover Photo Upload for Card Thumbnail */}
            <ImageUploadField
              label="รูปหน้าปกการ์ดงาน (ถ้าต้องการ)"
              value={coverImageUrl}
              onChange={setCoverImageUrl}
              folder="work-covers"
              shape="banner"
              hint="แสดงเป็นภาพปกบนการ์ดในส่วนคลังเอกสาร (หากไม่ใส่จะใช้แถบสีของโรงเรียน)"
            />

            {/* Standard Icon Grid Picker (used when no custom icon image is set) */}
            <div>
              <div className="mb-2 flex items-center justify-between">
                <label className="text-[14px] leading-[20px] font-medium text-[#1b1b1b]">
                  ไอคอนมาตรฐาน {iconImageUrl ? '(จะแสดงเมื่อไม่ได้ใส่รูปไอคอนด้านบน)' : ''}
                </label>
                <span className="text-xs text-[#64748b]">
                  เลือกแล้ว:{' '}
                  <strong className="text-[#0058e0]">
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
                      className={`flex cursor-pointer flex-col items-center justify-center gap-1.5 rounded-xl border p-2.5 text-center transition-colors ${
                        selected
                          ? 'border-[#0058e0] bg-[#e6f2ff] text-[#0058e0] ring-2 ring-[#0058e0]/40'
                          : 'border-[#dce3ec] bg-white text-[#3B527E] hover:border-[#0058e0]/40 hover:bg-[#f8fafc]'
                      }`}
                    >
                      <WorkIcon name={key} className="h-8 w-8" />
                      <span className="line-clamp-1 text-[11px] leading-tight font-medium">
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
                <label className="mb-1.5 block text-[14px] leading-[20px] font-medium text-[#1b1b1b]">
                  ป้ายกำกับ (ถ้ามี)
                </label>
                <input
                  type="text"
                  value={badge}
                  onChange={(e) => setBadge(e.target.value)}
                  placeholder="เช่น ส่งด่วน, 2569"
                  className="h-10 w-full rounded-xl border border-[#cbd5e1] bg-white px-4 text-[15px] leading-[24px] text-[#1b1b1b] placeholder:text-[#6B7FA3] focus:border-[#0058e0] focus:outline-none"
                />
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {BADGE_PRESETS.map((preset) => (
                    <button
                      key={preset || 'none'}
                      type="button"
                      onClick={() => setBadge(preset)}
                      className={`cursor-pointer rounded-lg border px-2.5 py-1 text-[13px] leading-[18px] transition-colors duration-150 ${
                        badge === preset
                          ? 'border-[#0058e0] bg-[#0058e0] text-white'
                          : 'border-[#cbd5e1] bg-white text-[#3B527E] hover:bg-[#F1F5FB]'
                      }`}
                    >
                      {preset || 'ไม่ใส่'}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex flex-col justify-center space-y-2.5 rounded-xl border border-[#dce3ec] bg-[#F8FAFD] p-4">
                <label className="flex cursor-pointer items-center gap-2.5 text-[14px] leading-[20px] text-[#1b1b1b]">
                  <input
                    type="checkbox"
                    checked={featured}
                    onChange={(e) => setFeatured(e.target.checked)}
                    className="h-4 w-4 accent-[#0058e0]"
                  />
                  <span>แสดงในหมวดประชาสัมพันธ์ / งานสำคัญ</span>
                </label>

                <label className="flex cursor-pointer items-center gap-2.5 text-[14px] leading-[20px] text-[#1b1b1b]">
                  <input
                    type="checkbox"
                    checked={isPublished}
                    onChange={(e) => setIsPublished(e.target.checked)}
                    className="h-4 w-4 accent-[#0058e0]"
                  />
                  <span>แสดงบนหน้าเว็บ</span>
                </label>

                <label className="flex cursor-pointer items-center gap-2.5 text-[14px] leading-[20px] font-medium text-[#0f6741]">
                  <input
                    type="checkbox"
                    checked={acceptsSubmissions}
                    onChange={(e) => setAcceptsSubmissions(e.target.checked)}
                    className="h-4 w-4 accent-[#0f6741]"
                  />
                  <span>เปิดปุ่ม “รับส่งงาน” จากครู</span>
                </label>
              </div>
            </div>

            {acceptsSubmissions && (
              <div className="grid grid-cols-1 gap-3 rounded-xl border border-[#0f6741]/25 bg-[#ecfdf5]/60 p-4 sm:grid-cols-12">
                <div className="sm:col-span-4">
                  <label className="mb-1 block text-[13px] font-medium text-[#1b1b1b]">
                    กำหนดส่ง (ถ้ามี)
                  </label>
                  <input
                    type="date"
                    value={submissionDeadline}
                    onChange={(e) => setSubmissionDeadline(e.target.value)}
                    className="h-9 w-full rounded-lg border border-[#cbd5e1] bg-white px-3 text-[13.5px] text-[#1b1b1b] tabular-nums focus:border-[#0058e0] focus:outline-none"
                  />
                </div>
                <div className="sm:col-span-8">
                  <label className="mb-1 block text-[13px] font-medium text-[#1b1b1b]">
                    คำชี้แจงการส่งงานสำหรับครู (ถ้ามี)
                  </label>
                  <input
                    type="text"
                    maxLength={300}
                    value={submissionNote}
                    onChange={(e) => setSubmissionNote(e.target.value)}
                    placeholder="เช่น ส่งไฟล์ PDF แผนการสอนภาคเรียนที่ 2/2569 (ระบบสร้างโฟลเดอร์ตามชื่อครูให้อัตโนมัติ)"
                    className="h-9 w-full rounded-lg border border-[#cbd5e1] bg-white px-3 text-[13.5px] text-[#1b1b1b] placeholder:text-[#64748b] focus:border-[#0058e0] focus:outline-none"
                  />
                </div>
                <div className="sm:col-span-12">
                  <label className="mb-1 block text-[13px] font-medium text-[#1b1b1b]">
                    ลิงก์โฟลเดอร์ Google Drive ปลายทางสำหรับเก็บไฟล์ส่งงาน (ถ้าเว้นว่างจะใช้ลิงก์ Drive ด้านบน)
                  </label>
                  <input
                    type="url"
                    value={targetDriveUrl}
                    onChange={(e) => setTargetDriveUrl(e.target.value)}
                    placeholder="https://drive.google.com/drive/folders/..."
                    className="h-9 w-full rounded-lg border border-[#cbd5e1] bg-white px-3 text-[13.5px] text-[#1b1b1b] placeholder:text-[#64748b] focus:border-[#0058e0] focus:outline-none"
                  />
                  <p className="mt-1 text-[12px] text-[#475569]">
                    {targetDriveUrl.trim()
                      ? extractGoogleDriveFolderId(targetDriveUrl)
                        ? 'พบโฟลเดอร์ Google Drive ปลายทางแล้ว (อย่าลืมเชื่อมต่อสคริปต์ในแท็บ “ติดตามการส่งงาน” และแชร์สิทธิ์ “แก้ไขได้”)'
                        : 'กรุณาวางลิงก์โฟลเดอร์ Google Drive (ขึ้นต้นด้วย https://drive.google.com/drive/folders/...)'
                      : extractGoogleDriveFolderId(driveUrl)
                        ? 'หากเว้นว่าง ระบบจะส่งเข้าโฟลเดอร์ Google Drive ด้านบนให้อัตโนมัติ (เมื่อเชื่อมต่อตัวช่วย Drive แล้ว)'
                        : 'วางลิงก์โฟลเดอร์ Drive เปล่าของใครก็ได้ที่แชร์สิทธิ์แก้ไขแล้ว หรือไปตั้งค่าเพิ่มในแท็บ “ติดตามการส่งงาน”'}
                  </p>
                </div>
              </div>
            )}
          </div>

          {/* Footer */}
          <div className="flex shrink-0 items-center justify-end gap-2 border-t border-[#dce3ec] bg-[#F8FAFD] px-6 py-4">
            <button
              type="button"
              onClick={onClose}
              className="h-10 cursor-pointer rounded-xl border border-[#cbd5e1] bg-white px-4 text-[14px] leading-[20px] font-medium text-[#1b1b1b] transition-colors duration-150 hover:bg-[#e6f2ff]"
            >
              ยกเลิก
            </button>
            <button
              type="submit"
              disabled={saving}
              className="h-10 cursor-pointer rounded-xl bg-[#0058e0] px-5 text-[14px] leading-[20px] font-medium text-white transition-colors duration-150 hover:bg-[#0044b3] disabled:opacity-60"
            >
              {saving ? 'กำลังบันทึก...' : 'บันทึกข้อมูล'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
