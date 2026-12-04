import React, { useEffect, useRef, useState } from 'react';
import {
  CheckCircle2,
  Download,
  ExternalLink,
  FileUp,
  FolderTree,
  Link2,
  Lock,
  Upload,
  X,
} from 'lucide-react';
import type { WorkItem, WorkSubmission, WorkSubmissionSetting } from '../types';
import { api } from '../lib/api';
import {
  buildSubmissionFolderPath,
  formatFileSize,
  formatThaiDateTime,
  isSafeHttpUrl,
} from '../lib/submissionHelpers';

interface WorkSubmissionModalProps {
  open: boolean;
  item: WorkItem | null;
  setting?: WorkSubmissionSetting | null;
  teacherName: string;
  unitName: string;
  existingSubmissions?: WorkSubmission[];
  onClose: () => void;
  onSubmitted: (submission: WorkSubmission) => void;
}

const ACCEPTED_FILE_EXTENSIONS =
  '.pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.jpg,.jpeg,.png,.webp,.zip,.rar,.7z,.txt,.csv,.odt,.ods,.odp';

export function WorkSubmissionModal({
  open,
  item,
  setting,
  teacherName,
  unitName,
  existingSubmissions = [],
  onClose,
  onSubmitted,
}: WorkSubmissionModalProps) {
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [externalUrl, setExternalUrl] = useState('');
  const [note, setNote] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [downloadingId, setDownloadingId] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    setSelectedFile(null);
    setExternalUrl('');
    setNote('');
    setError('');
  }, [open, item?.id]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !submitting) {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, submitting, onClose]);

  if (!open || !item) return null;

  const previewFolderPath = buildSubmissionFolderPath(
    item.title,
    teacherName,
    selectedFile?.name || 'ชื่อไฟล์ของคุณ',
  );

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setError('');
    const file = e.target.files?.[0] || null;
    if (!file) {
      setSelectedFile(null);
      return;
    }
    if (file.size > 15 * 1024 * 1024) {
      setError('ขนาดไฟล์ต้องไม่เกิน 15 MB');
      e.target.value = '';
      return;
    }
    setSelectedFile(file);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (!selectedFile && !externalUrl.trim()) {
      setError('กรุณาเลือกไฟล์งานจากเครื่อง หรือวางลิงก์เอกสารอย่างน้อย 1 อย่าง');
      return;
    }

    setSubmitting(true);
    try {
      const created = await api.submitWork({
        workItemId: item.id,
        file: selectedFile,
        externalUrl: externalUrl.trim(),
        note: note.trim(),
      });
      onSubmitted(created);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'ส่งงานไม่สำเร็จ กรุณาลองใหม่อีกครั้ง');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDownload = async (sub: WorkSubmission) => {
    setDownloadingId(sub.id);
    try {
      await api.downloadSubmissionFile(sub.id, sub.fileName || 'submission');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'ดาวน์โหลดไฟล์ไม่สำเร็จ');
    } finally {
      setDownloadingId(null);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#081D47]/55 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="modal-submit-work-title"
      onClick={(e) => {
        if (e.target === e.currentTarget && !submitting) {
          onClose();
        }
      }}
    >
      <div className="flex max-h-[92vh] w-full max-w-xl flex-col overflow-hidden rounded-2xl border border-[#dce3ec] bg-white shadow-[0_24px_48px_-12px_rgba(8,29,71,0.32)]">
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b-[3px] border-[#0058e0] bg-[#0099ff] px-6 py-4 text-white">
          <div className="min-w-0">
            <h2
              id="modal-submit-work-title"
              className="font-display text-[19px] leading-[26px] font-bold text-white"
            >
              ส่งงาน: {item.title}
            </h2>
            <p className="mt-0.5 text-[13px] text-white/95">
              ระบบจะสร้างโฟลเดอร์ย่อยตามชื่อคุณครูให้อัตโนมัติและบันทึกเวลาส่ง
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            aria-label="ปิดหน้าต่างส่งงาน"
            className="shrink-0 cursor-pointer rounded-lg p-1.5 text-white/90 transition-colors hover:bg-white/20 hover:text-white disabled:opacity-50"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Body */}
        <form onSubmit={handleSubmit} className="flex min-h-0 flex-1 flex-col">
          <div className="flex-1 space-y-4 overflow-y-auto p-6">
            {error && (
              <div
                role="alert"
                className="rounded-xl border border-[#FECACA] bg-[#FEF2F2] px-4 py-2.5 text-[13.5px] leading-[20px] text-[#B91C1C]"
              >
                {error}
              </div>
            )}

            {/* Locked Teacher Identity */}
            <div className="rounded-xl border border-[#dce3ec] bg-[#f8fafc] p-4">
              <div className="flex items-center justify-between gap-2 text-[12.5px] font-medium text-[#475569]">
                <span className="inline-flex items-center gap-1.5">
                  <Lock className="h-3.5 w-3.5 text-[#0058e0]" />
                  <span>ผู้ส่งงาน (ระบุจากบัญชีครูที่เข้าสู่ระบบโดยอัตโนมัติ)</span>
                </span>
              </div>
              <p className="mt-1.5 text-[15px] font-semibold text-[#1b1b1b]">{teacherName}</p>
              {unitName && <p className="text-[13px] text-[#475569]">สังกัด: {unitName}</p>}

              <div className="mt-3 flex items-start gap-2 border-t border-[#e2e8f0] pt-2.5 text-[12.5px] text-[#475569]">
                <FolderTree className="mt-0.5 h-4 w-4 shrink-0 text-[#0f6741]" />
                <div className="min-w-0">
                  <span className="block font-medium text-[#334155]">โฟลเดอร์จัดเก็บอัตโนมัติ</span>
                  <span className="mt-0.5 block break-all font-mono text-[12px] text-[#0058e0]">
                    {previewFolderPath}
                  </span>
                </div>
              </div>
            </div>

            {/* Optional Admin Note / Deadline */}
            {(setting?.note || setting?.deadline) && (
              <div className="rounded-xl border border-[#bfdbfe] bg-[#eff6ff] px-4 py-3 text-[13px] leading-[20px] text-[#1e3a8a]">
                {setting.deadline && (
                  <p className="font-semibold">กำหนดส่ง: {setting.deadline}</p>
                )}
                {setting.note && <p className={setting.deadline ? 'mt-0.5' : ''}>{setting.note}</p>}
              </div>
            )}

            {/* File Picker */}
            <div>
              <label
                htmlFor="submission-file-input"
                className="mb-1.5 block text-[14px] font-medium text-[#1b1b1b]"
              >
                อัปโหลดไฟล์งานจากเครื่อง (PDF, Word, Excel, PowerPoint, รูปภาพ, ZIP สูงสุด 15 MB)
              </label>
              <input
                ref={fileInputRef}
                id="submission-file-input"
                type="file"
                accept={ACCEPTED_FILE_EXTENSIONS}
                onChange={handleFileChange}
                className="sr-only"
              />
              <div className="flex flex-col gap-2 rounded-xl border border-dashed border-[#94a3b8] bg-[#f8fafc] p-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0">
                  {selectedFile ? (
                    <>
                      <p className="truncate text-[14px] font-semibold text-[#1b1b1b]">
                        {selectedFile.name}
                      </p>
                      <p className="text-[12.5px] text-[#64748b] tabular-nums">
                        {formatFileSize(selectedFile.size)}
                      </p>
                    </>
                  ) : (
                    <>
                      <p className="text-[14px] font-medium text-[#334155]">ยังไม่ได้เลือกไฟล์</p>
                      <p className="text-[12.5px] text-[#64748b]">
                        คลิกปุ่มด้านขวาเพื่อเลือกไฟล์เอกสารที่ต้องการส่ง
                      </p>
                    </>
                  )}
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  {selectedFile && (
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedFile(null);
                        if (fileInputRef.current) fileInputRef.current.value = '';
                      }}
                      className="h-9 cursor-pointer rounded-lg border border-[#cbd5e1] bg-white px-3 text-[13px] font-medium text-[#475569] hover:bg-[#f1f5f9]"
                    >
                      ล้างไฟล์
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg bg-[#0058e0] px-3.5 text-[13px] font-medium text-white transition-colors hover:bg-[#0044b3]"
                  >
                    <FileUp className="h-4 w-4" />
                    <span>{selectedFile ? 'เปลี่ยนไฟล์' : 'เลือกไฟล์'}</span>
                  </button>
                </div>
              </div>
            </div>

            {/* Optional External / Google Drive Link */}
            <div>
              <label
                htmlFor="submission-external-url"
                className="mb-1.5 flex items-center gap-1.5 text-[14px] font-medium text-[#1b1b1b]"
              >
                <Link2 className="h-4 w-4 text-[#0058e0]" />
                <span>หรือแนบลิงก์ Google Drive / เอกสารออนไลน์ (ถ้ามี)</span>
              </label>
              <input
                id="submission-external-url"
                type="url"
                value={externalUrl}
                onChange={(e) => setExternalUrl(e.target.value)}
                placeholder="https://drive.google.com/..."
                className="h-10 w-full rounded-xl border border-[#cbd5e1] bg-white px-3.5 text-[14.5px] text-[#1b1b1b] placeholder:text-[#6B7FA3] focus:border-[#0058e0] focus:outline-none"
              />
            </div>

            {/* Optional Remark */}
            <div>
              <label
                htmlFor="submission-note"
                className="mb-1.5 block text-[14px] font-medium text-[#1b1b1b]"
              >
                หมายเหตุเพิ่มเติมถึงฝ่ายวิชาการ (ถ้ามี)
              </label>
              <textarea
                id="submission-note"
                rows={2}
                maxLength={500}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="เช่น ส่งแผนการสอนรายวิชาพื้นฐาน ม.1–ม.3 ภาคเรียนที่ 2/2569 ครบแล้ว"
                className="w-full rounded-xl border border-[#cbd5e1] bg-white p-3 text-[14px] leading-relaxed text-[#1b1b1b] placeholder:text-[#6B7FA3] focus:border-[#0058e0] focus:outline-none"
              />
            </div>

            {/* Previous submissions for this item */}
            {existingSubmissions.length > 0 && (
              <div className="border-t border-[#e2e8f0] pt-4">
                <p className="flex items-center gap-1.5 text-[13px] font-semibold text-[#0f6741]">
                  <CheckCircle2 className="h-4 w-4" />
                  <span>ประวัติที่เคยส่งในรายการนี้แล้ว ({existingSubmissions.length} ครั้ง)</span>
                </p>
                <ul className="mt-2 space-y-2">
                  {existingSubmissions.slice(0, 3).map((sub) => (
                    <li
                      key={sub.id}
                      className="flex items-center justify-between gap-2 rounded-lg border border-[#e2e8f0] bg-[#f8fafc] px-3 py-2 text-[12.5px]"
                    >
                      <div className="min-w-0">
                        <p className="truncate font-medium text-[#1b1b1b]">
                          {sub.fileName || sub.externalUrl}
                        </p>
                        <p className="text-[11.5px] text-[#64748b] tabular-nums">
                          {formatThaiDateTime(sub.submittedAt)}
                        </p>
                      </div>
                      <div className="flex shrink-0 items-center gap-1.5">
                        {sub.hasFile && (
                          <button
                            type="button"
                            onClick={() => handleDownload(sub)}
                            disabled={downloadingId === sub.id}
                            className="inline-flex cursor-pointer items-center gap-1 rounded-md border border-[#cbd5e1] bg-white px-2 py-1 text-[12px] font-medium text-[#0058e0] hover:bg-[#eff6ff]"
                          >
                            <Download className="h-3.5 w-3.5" />
                            <span>{downloadingId === sub.id ? '...' : 'โหลด'}</span>
                          </button>
                        )}
                        {isSafeHttpUrl(sub.externalUrl) && (
                          <a
                            href={sub.externalUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 rounded-md border border-[#cbd5e1] bg-white px-2 py-1 text-[12px] font-medium text-[#0058e0] hover:bg-[#eff6ff]"
                          >
                            <ExternalLink className="h-3.5 w-3.5" />
                            <span>เปิดลิงก์</span>
                          </a>
                        )}
                      </div>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>

          {/* Footer */}
          <div className="flex shrink-0 items-center justify-end gap-2 border-t border-[#dce3ec] bg-[#F8FAFD] px-6 py-4">
            <button
              type="button"
              onClick={onClose}
              disabled={submitting}
              className="h-10 cursor-pointer rounded-xl border border-[#cbd5e1] bg-white px-4 text-[14px] font-medium text-[#1b1b1b] transition-colors hover:bg-[#f1f5f9] disabled:opacity-50"
            >
              ยกเลิก
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-xl bg-[#0f6741] px-5 text-[14px] font-medium text-white transition-colors hover:bg-[#0b5233] disabled:opacity-60"
            >
              <Upload className="h-4 w-4" />
              <span>{submitting ? 'กำลังส่งงาน...' : 'ยืนยันส่งงาน'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
