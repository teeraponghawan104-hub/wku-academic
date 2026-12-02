import React, { useMemo, useState } from 'react';
import { Calendar as CalendarIcon, ExternalLink, MapPin, Pencil, Trash2 } from 'lucide-react';
import type { AdminPortalData, CalendarEvent } from '../types';
import { api } from '../lib/api';
import { ImageUploadField } from './ImageUploadField';

interface AdminCalendarTabProps {
  data: AdminPortalData;
  onDataChange: (next: AdminPortalData) => void;
  onNotify: (message: string, tone?: 'success' | 'error') => void;
}

const EVENT_COLORS = [
  { hex: '#0058e0', label: 'น้ำเงิน' },
  { hex: '#0f6741', label: 'เขียว' },
  { hex: '#FF6600', label: 'ส้ม' },
  { hex: '#c72f00', label: 'แดง' },
  { hex: '#604CC3', label: 'ม่วง' },
  { hex: '#a99b07', label: 'เหลืองทอง' },
];

const THAI_SHORT_MONTHS = [
  'ม.ค.',
  'ก.พ.',
  'มี.ค.',
  'เม.ย.',
  'พ.ค.',
  'มิ.ย.',
  'ก.ค.',
  'ส.ค.',
  'ก.ย.',
  'ต.ค.',
  'พ.ย.',
  'ธ.ค.',
];

function formatThaiIso(iso: string): string {
  const parts = iso.split('-').map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) return iso;
  const [y, m, d] = parts;
  return `${d} ${THAI_SHORT_MONTHS[m - 1] || ''} ${y + 543}`;
}

function getTodayIso(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function AdminCalendarTab({ data, onDataChange, onNotify }: AdminCalendarTabProps) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [eventDate, setEventDate] = useState(getTodayIso);
  const [endDate, setEndDate] = useState('');
  const [timeText, setTimeText] = useState('');
  const [location, setLocation] = useState('');
  const [description, setDescription] = useState('');
  const [linkUrl, setLinkUrl] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [color, setColor] = useState('#0058e0');
  const [saving, setSaving] = useState(false);

  const sortedEvents = useMemo(
    () =>
      [...(data.calendarEvents || [])].sort((a, b) =>
        b.eventDate.localeCompare(a.eventDate),
      ),
    [data.calendarEvents],
  );

  const resetForm = () => {
    setEditingId(null);
    setTitle('');
    setEventDate(getTodayIso());
    setEndDate('');
    setTimeText('');
    setLocation('');
    setDescription('');
    setLinkUrl('');
    setImageUrl('');
    setColor('#0058e0');
  };

  const handleEdit = (evt: CalendarEvent) => {
    setEditingId(evt.id);
    setTitle(evt.title);
    setEventDate(evt.eventDate);
    setEndDate(evt.endDate || '');
    setTimeText(evt.timeText);
    setLocation(evt.location);
    setDescription(evt.description);
    setLinkUrl(evt.linkUrl);
    setImageUrl(evt.imageUrl);
    setColor(evt.color || '#0058e0');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        title,
        eventDate,
        endDate: endDate || null,
        timeText,
        location,
        description,
        linkUrl,
        imageUrl,
        color,
      };
      const res = editingId
        ? await api.updateCalendarEvent(editingId, payload)
        : await api.createCalendarEvent(payload);
      onDataChange(res.data);
      resetForm();
      onNotify(editingId ? 'แก้ไขกิจกรรมเรียบร้อยแล้ว' : 'เพิ่มกิจกรรมลงปฏิทินเรียบร้อยแล้ว');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'บันทึกกิจกรรมไม่สำเร็จ', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (evt: CalendarEvent) => {
    if (!window.confirm(`ต้องการลบกิจกรรม “${evt.title}” ออกจากปฏิทินหรือไม่?`)) return;
    try {
      const res = await api.deleteCalendarEvent(evt.id);
      onDataChange(res.data);
      if (editingId === evt.id) resetForm();
      onNotify('ลบกิจกรรมเรียบร้อยแล้ว');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'ลบกิจกรรมไม่สำเร็จ', 'error');
    }
  };

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
      {/* Add / Edit Event Form */}
      <form
        onSubmit={handleSubmit}
        className="space-y-4 rounded-xl border border-[#dce3ec] bg-white p-6 lg:col-span-5"
      >
        <div className="flex items-center justify-between border-b border-[#E6EDF7] pb-2">
          <h2 className="flex items-center gap-2 text-[16px] font-semibold text-[#1b1b1b]">
            <CalendarIcon className="h-4 w-4 text-[#0058e0]" />
            <span>{editingId ? 'แก้ไขกิจกรรมในปฏิทิน' : 'เพิ่มกิจกรรมในปฏิทิน'}</span>
          </h2>
          {editingId && (
            <button
              type="button"
              onClick={resetForm}
              className="cursor-pointer text-xs text-[#64748b] hover:underline"
            >
              ยกเลิกแก้ไข
            </button>
          )}
        </div>

        <div>
          <label className="mb-1.5 block text-[14px] font-medium text-[#1b1b1b]">
            ชื่อกิจกรรม *
          </label>
          <input
            type="text"
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="เช่น ประชุมวิชาการ, กำหนดส่ง ปพ.5"
            className="h-10 w-full rounded-xl border border-[#cbd5e1] bg-white px-3.5 text-[14.5px] focus:border-[#0058e0] focus:outline-none"
          />
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label className="mb-1.5 block text-[14px] font-medium text-[#1b1b1b]">
              วันที่เริ่ม *
            </label>
            <input
              type="date"
              required
              value={eventDate}
              onChange={(e) => setEventDate(e.target.value)}
              className="h-10 w-full rounded-xl border border-[#cbd5e1] bg-white px-3 text-[14px] focus:border-[#0058e0] focus:outline-none"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-[14px] font-medium text-[#1b1b1b]">
              วันสิ้นสุด (ถ้าหลายวัน)
            </label>
            <input
              type="date"
              min={eventDate}
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="h-10 w-full rounded-xl border border-[#cbd5e1] bg-white px-3 text-[14px] focus:border-[#0058e0] focus:outline-none"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label className="mb-1.5 block text-[14px] font-medium text-[#1b1b1b]">
              เวลา
            </label>
            <input
              type="text"
              value={timeText}
              onChange={(e) => setTimeText(e.target.value)}
              placeholder="เช่น 08:30 - 16:00 น."
              className="h-10 w-full rounded-xl border border-[#cbd5e1] bg-white px-3.5 text-[14px] focus:border-[#0058e0] focus:outline-none"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-[14px] font-medium text-[#1b1b1b]">
              สถานที่
            </label>
            <input
              type="text"
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              placeholder="เช่น ห้องประชุมโรงเรียน"
              className="h-10 w-full rounded-xl border border-[#cbd5e1] bg-white px-3.5 text-[14px] focus:border-[#0058e0] focus:outline-none"
            />
          </div>
        </div>

        <div>
          <label className="mb-1.5 block text-[14px] font-medium text-[#1b1b1b]">
            รายละเอียดเพิ่มเติม
          </label>
          <textarea
            rows={3}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="รายละเอียดกำหนดการหรือเอกสารที่ต้องเตรียม"
            className="w-full rounded-xl border border-[#cbd5e1] bg-white p-3 text-[14px] focus:border-[#0058e0] focus:outline-none"
          />
        </div>

        <div>
          <label className="mb-1.5 block text-[14px] font-medium text-[#1b1b1b]">
            ลิงก์เอกสาร / กำหนดการ (ถ้ามี)
          </label>
          <input
            type="url"
            value={linkUrl}
            onChange={(e) => setLinkUrl(e.target.value)}
            placeholder="https://drive.google.com/..."
            className="h-10 w-full rounded-xl border border-[#cbd5e1] bg-white px-3.5 text-[14px] focus:border-[#0058e0] focus:outline-none"
          />
        </div>

        <div>
          <label className="mb-1.5 block text-[14px] font-medium text-[#1b1b1b]">
            สีแถบกิจกรรม
          </label>
          <div className="flex flex-wrap gap-2">
            {EVENT_COLORS.map((c) => (
              <button
                key={c.hex}
                type="button"
                onClick={() => setColor(c.hex)}
                style={{ backgroundColor: c.hex }}
                title={c.label}
                className={`h-8 w-8 cursor-pointer rounded-lg border-2 ${
                  color === c.hex ? 'scale-110 border-[#1b1b1b]' : 'border-transparent'
                }`}
              />
            ))}
          </div>
        </div>

        <ImageUploadField
          label="รูปภาพประกอบกิจกรรม (ถ้ามี)"
          value={imageUrl}
          onChange={setImageUrl}
          folder="calendar"
          shape="banner"
        />

        <button
          type="submit"
          disabled={saving}
          className="h-10 w-full cursor-pointer rounded-xl bg-[#0058e0] px-4 text-[14px] font-medium text-white transition-colors hover:bg-[#0044b3] disabled:opacity-60"
        >
          {saving
            ? 'กำลังบันทึก...'
            : editingId
              ? 'บันทึกการแก้ไขกิจกรรม'
              : 'เพิ่มกิจกรรมลงปฏิทิน'}
        </button>
      </form>

      {/* Event List */}
      <div className="space-y-3 rounded-xl border border-[#dce3ec] bg-white p-6 lg:col-span-7">
        <div className="border-b border-[#E6EDF7] pb-2">
          <h2 className="text-[16px] font-semibold text-[#1b1b1b]">
            รายการกิจกรรมทั้งหมด ({sortedEvents.length} กิจกรรม)
          </h2>
          <p className="mt-0.5 text-[13px] text-[#64748b]">
            กิจกรรมที่บันทึกจะแสดงไฮไลต์บนปฏิทินหน้าเว็บไซต์หลักโดยอัตโนมัติ
          </p>
        </div>

        {sortedEvents.length > 0 ? (
          <div className="space-y-3">
            {sortedEvents.map((evt) => (
              <div
                key={evt.id}
                className="flex flex-col justify-between gap-3 rounded-xl border border-[#dce3ec] bg-[#f8fafc] p-4 sm:flex-row sm:items-start"
              >
                <div className="flex min-w-0 items-start gap-3">
                  <span
                    style={{ backgroundColor: evt.color || '#0058e0' }}
                    className="mt-1 w-1.5 self-stretch rounded-full"
                  />
                  {evt.imageUrl && (
                    <img
                      src={evt.imageUrl}
                      alt={evt.title}
                      className="h-16 w-20 shrink-0 rounded-lg border border-[#cbd5e1] object-cover"
                    />
                  )}
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2 text-[12px] font-semibold text-[#ff0000]">
                      <span>
                        {formatThaiIso(evt.eventDate)}
                        {evt.endDate && evt.endDate !== evt.eventDate
                          ? ` – ${formatThaiIso(evt.endDate)}`
                          : ''}
                      </span>
                      {evt.timeText && (
                        <span className="font-normal text-[#475569]">• {evt.timeText}</span>
                      )}
                    </div>
                    <h3 className="mt-0.5 text-[15px] font-semibold text-[#1b1b1b]">
                      {evt.title}
                    </h3>
                    {evt.location && (
                      <p className="mt-0.5 flex items-center gap-1 text-[12.5px] text-[#475569]">
                        <MapPin className="h-3.5 w-3.5 shrink-0 text-[#0058e0]" />
                        <span>{evt.location}</span>
                      </p>
                    )}
                    {evt.description && (
                      <p className="mt-1 text-[13px] text-[#64748b]">{evt.description}</p>
                    )}
                    {evt.linkUrl && (
                      <a
                        href={evt.linkUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="mt-1 inline-flex items-center gap-1 text-[12.5px] font-medium text-[#0058e0] hover:underline"
                      >
                        <span>เปิดลิงก์เพิ่มเติม</span>
                        <ExternalLink className="h-3 w-3" />
                      </a>
                    )}
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-1.5 self-end sm:self-start">
                  <button
                    type="button"
                    onClick={() => handleEdit(evt)}
                    title="แก้ไข"
                    className="cursor-pointer rounded-lg border border-[#cbd5e1] bg-white p-2 text-[#1b1b1b] hover:bg-[#e6f2ff] hover:text-[#0058e0]"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(evt)}
                    title="ลบ"
                    className="cursor-pointer rounded-lg border border-[#FECACA] bg-white p-2 text-[#B91C1C] hover:bg-[#FEF2F2]"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <p className="py-8 text-center text-[14px] text-[#64748b]">
            ยังไม่มีกิจกรรมในปฏิทิน — เพิ่มกิจกรรมใหม่ได้ทางด้านซ้าย
          </p>
        )}
      </div>
    </div>
  );
}
