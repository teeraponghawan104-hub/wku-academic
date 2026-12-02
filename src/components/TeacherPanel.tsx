import React, { useEffect, useState } from 'react';
import {
  Briefcase,
  ExternalLink,
  Eye,
  EyeOff,
  FolderOpen,
  KeyRound,
  Layers,
  Pencil,
  Plus,
  Trash2,
  User,
  UserCircle2,
} from 'lucide-react';
import type { TeacherPortalData, UnitTask } from '../types';
import { api } from '../lib/api';
import { PortalIcon } from '../lib/icons';
import { ImageUploadField } from './ImageUploadField';

interface TeacherPanelProps {
  data: TeacherPortalData;
  onDataChange: (next: TeacherPortalData) => void;
  onViewPublic: () => void;
  onLogout: () => void;
  onNotify: (message: string, tone?: 'success' | 'error') => void;
}

type TeacherTab = 'tasks' | 'profile' | 'pin';

function resolveMediaUrl(raw: string): string {
  const clean = (raw || '').trim();
  if (!clean) return '';
  if (clean.startsWith('/') && !clean.startsWith('//')) {
    const base = (import.meta.env.BASE_URL || '/').replace(/\/$/, '');
    return `${base}${clean}`;
  }
  return clean;
}

export function TeacherPanel({
  data,
  onDataChange,
  onViewPublic,
  onLogout,
  onNotify,
}: TeacherPanelProps) {
  const isSubjectGroup = data.unit.unitType === 'subject_group';
  const [activeTab, setActiveTab] = useState<TeacherTab>('tasks');

  // Task editor state
  const [editingTaskId, setEditingTaskId] = useState<string | null>(null);
  const [taskScope, setTaskScope] = useState<'self' | 'group'>('self');
  const [taskTitle, setTaskTitle] = useState('');
  const [taskDesc, setTaskDesc] = useState('');
  const [taskDriveUrl, setTaskDriveUrl] = useState('');
  const [taskIconUrl, setTaskIconUrl] = useState('');
  const [savingTask, setSavingTask] = useState(false);

  // Profile editor state
  const [fullName, setFullName] = useState(data.member.fullName);
  const [position, setPosition] = useState(data.member.position);
  const [photoUrl, setPhotoUrl] = useState(data.member.photoUrl);
  const [savingProfile, setSavingProfile] = useState(false);

  // PIN change state
  const [currentPin, setCurrentPin] = useState('');
  const [newPin, setNewPin] = useState('');
  const [confirmPin, setConfirmPin] = useState('');
  const [showPins, setShowPins] = useState(false);
  const [savingPin, setSavingPin] = useState(false);

  useEffect(() => {
    setFullName(data.member.fullName);
    setPosition(data.member.position);
    setPhotoUrl(data.member.photoUrl);
  }, [data.member.fullName, data.member.position, data.member.photoUrl]);

  const resetTaskForm = () => {
    setEditingTaskId(null);
    setTaskScope('self');
    setTaskTitle('');
    setTaskDesc('');
    setTaskDriveUrl('');
    setTaskIconUrl('');
  };

  const handleEditTask = (task: UnitTask) => {
    setEditingTaskId(task.id);
    setTaskScope(task.memberId ? 'self' : 'group');
    setTaskTitle(task.title);
    setTaskDesc(task.description);
    setTaskDriveUrl(task.driveUrl);
    setTaskIconUrl(task.iconImageUrl);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSaveTask = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingTask(true);
    try {
      const targetMemberId = isSubjectGroup && taskScope === 'group' ? null : data.member.id;
      const res = editingTaskId
        ? await api.updateTeacherTask(editingTaskId, {
            memberId: targetMemberId,
            title: taskTitle,
            description: taskDesc,
            driveUrl: taskDriveUrl,
            iconImageUrl: taskIconUrl,
          })
        : await api.createTeacherTask({
            unitId: data.unit.id,
            memberId: targetMemberId,
            title: taskTitle,
            description: taskDesc,
            driveUrl: taskDriveUrl,
            iconImageUrl: taskIconUrl,
          });
      onDataChange(res.data);
      resetTaskForm();
      onNotify(editingTaskId ? 'แก้ไขรายการงานเรียบร้อยแล้ว' : 'เพิ่มรายการงานเรียบร้อยแล้ว');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'บันทึกรายการงานไม่สำเร็จ', 'error');
    } finally {
      setSavingTask(false);
    }
  };

  const handleDeleteTask = async (task: UnitTask) => {
    if (!window.confirm(`ต้องการลบงาน “${task.title}” ใช่หรือไม่?`)) return;
    try {
      const res = await api.deleteTeacherTask(task.id);
      onDataChange(res.data);
      if (editingTaskId === task.id) resetTaskForm();
      onNotify('ลบรายการงานแล้ว');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'ลบรายการงานไม่สำเร็จ', 'error');
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingProfile(true);
    try {
      const res = await api.updateTeacherProfile(data.member.id, {
        fullName,
        position,
        photoUrl,
      });
      onDataChange(res.data);
      onNotify('บันทึกข้อมูลส่วนตัวและรูปภาพแล้ว');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'บันทึกข้อมูลไม่สำเร็จ', 'error');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleSavePin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPin.trim().length < 4 || newPin.trim().length > 24) {
      onNotify('รหัสผ่านใหม่ต้องมี 4–24 ตัวอักษร', 'error');
      return;
    }
    if (newPin.trim() !== confirmPin.trim()) {
      onNotify('รหัสผ่านใหม่และยืนยันรหัสผ่านไม่ตรงกัน', 'error');
      return;
    }
    setSavingPin(true);
    try {
      await api.changeTeacherPin(data.member.id, currentPin, newPin);
      setCurrentPin('');
      setNewPin('');
      setConfirmPin('');
      onNotify('เปลี่ยนรหัสผ่านของคุณครูเรียบร้อยแล้ว');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'เปลี่ยนรหัสผ่านไม่สำเร็จ', 'error');
    } finally {
      setSavingPin(false);
    }
  };

  const avatarSrc = resolveMediaUrl(data.member.photoUrl);
  const positionLines = position
    .split(/\r?\n/)
    .map((line) => line.replace(/^[•\-*\s]+/, '').trim())
    .filter(Boolean);

  const renderTaskCard = (task: UnitTask) => {
    const iconSrc = resolveMediaUrl(task.iconImageUrl);
    return (
      <div
        key={task.id}
        className={`flex items-start justify-between gap-3 rounded-xl border p-3.5 transition-colors ${
          editingTaskId === task.id
            ? 'border-[#0058e0] bg-[#eff6ff]'
            : 'border-[#dce3ec] bg-[#f8fafc] hover:border-[#cbd5e1]'
        }`}
      >
        <div className="flex min-w-0 items-start gap-3">
          {iconSrc ? (
            <img
              src={iconSrc}
              alt={task.title}
              className="h-10 w-10 shrink-0 object-contain"
            />
          ) : (
            <PortalIcon variant="task-doc" className="h-10 w-10 shrink-0" />
          )}
          <div className="min-w-0">
            <p className="text-[14.5px] font-semibold text-[#1b1b1b]">{task.title}</p>
            {task.description && (
              <p className="mt-0.5 text-[13px] leading-relaxed text-[#475569]">
                {task.description}
              </p>
            )}
            {task.driveUrl && (
              <a
                href={task.driveUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-1.5 inline-flex items-center gap-1 rounded-md bg-white px-2 py-0.5 text-[12px] font-medium text-[#0058e0] ring-1 ring-[#cbd5e1] hover:bg-[#e6f2ff]"
              >
                <span>เปิดลิงก์เอกสาร</span>
                <ExternalLink className="h-3 w-3" />
              </a>
            )}
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          <button
            type="button"
            onClick={() => handleEditTask(task)}
            title="แก้ไขงานนี้"
            className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-[#cbd5e1] bg-white px-2.5 py-1.5 text-[12.5px] font-medium text-[#1b1b1b] hover:bg-[#e6f2ff] hover:text-[#0058e0]"
          >
            <Pencil className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">แก้ไข</span>
          </button>
          <button
            type="button"
            onClick={() => handleDeleteTask(task)}
            title="ลบงานนี้"
            className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-[#FECACA] bg-white px-2.5 py-1.5 text-[12.5px] font-medium text-[#B91C1C] hover:bg-[#FEF2F2]"
          >
            <Trash2 className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">ลบ</span>
          </button>
        </div>
      </div>
    );
  };

  return (
    <div className="min-h-screen bg-[#f8fafc] text-[#1b1b1b]">
      {/* Teacher Header */}
      <header className="border-b-[3px] border-[#0058e0] bg-[#0099ff] text-white">
        <div className="mx-auto flex max-w-5xl flex-col items-start justify-between gap-4 px-4 py-4 sm:flex-row sm:items-center sm:px-6">
          <div className="flex items-center gap-3.5">
            <div className="h-14 w-14 shrink-0 overflow-hidden rounded-full border-2 border-white/80 bg-white/15 shadow-xs">
              {avatarSrc ? (
                <img
                  src={avatarSrc}
                  alt={data.member.fullName}
                  className="h-full w-full object-cover"
                />
              ) : (
                <div className="flex h-full w-full items-center justify-center text-white/90">
                  <User className="h-7 w-7" />
                </div>
              )}
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="font-display text-[19px] leading-[26px] font-bold text-white sm:text-[21px]">
                  {data.member.fullName}
                </h1>
                <span className="rounded-full bg-white/20 px-2.5 py-0.5 text-[11.5px] font-medium text-white">
                  พื้นที่สำหรับครู
                </span>
              </div>
              <p className="mt-0.5 text-[13px] leading-[18px] text-white/95">
                {data.unit.name} • {data.settings.schoolName}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onViewPublic}
              className="cursor-pointer rounded-xl border border-white/30 bg-white/10 px-4 py-2 text-[14px] leading-[20px] font-medium text-white transition-colors hover:bg-white/20"
            >
              ดูหน้าเว็บ
            </button>
            <button
              type="button"
              onClick={onLogout}
              className="cursor-pointer rounded-xl border border-red-300/40 bg-red-500/20 px-4 py-2 text-[14px] leading-[20px] font-medium text-red-50 transition-colors hover:bg-red-500/35"
            >
              ออกจากระบบ
            </button>
          </div>
        </div>

        {/* Simple 3-Tab Navigation */}
        <div className="border-t border-white/15 bg-white text-[#1b1b1b]">
          <div className="mx-auto flex max-w-5xl gap-2 overflow-x-auto px-4 sm:px-6">
            {[
              {
                id: 'tasks' as const,
                label: 'งานของฉัน',
                count: isSubjectGroup
                  ? data.member.tasks.length + data.groupTasks.length
                  : data.member.tasks.length,
                icon: Briefcase,
              },
              {
                id: 'profile' as const,
                label: 'ข้อมูลและรูปของฉัน',
                count: null,
                icon: UserCircle2,
              },
              {
                id: 'pin' as const,
                label: 'เปลี่ยนรหัสผ่าน',
                count: null,
                icon: KeyRound,
              },
            ].map(({ id, label, count, icon: Icon }) => {
              const active = activeTab === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => setActiveTab(id)}
                  className={`inline-flex shrink-0 cursor-pointer items-center gap-2 border-b-2 px-4 py-3 text-[14px] font-medium transition-colors ${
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

      <main className="mx-auto max-w-5xl space-y-6 px-4 py-6 sm:px-6">
        {/* ================= TAB 1: MY TASKS ================= */}
        {activeTab === 'tasks' && (
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            {/* Left: Add / Edit Task Form */}
            <div className="lg:col-span-5">
              <form
                onSubmit={handleSaveTask}
                className="space-y-4 rounded-2xl border border-[#dce3ec] bg-white p-5 shadow-2xs"
              >
                <div className="flex items-center justify-between border-b border-[#E6EDF7] pb-3">
                  <h2 className="flex items-center gap-2 text-[16px] font-semibold text-[#1b1b1b]">
                    <Plus className="h-4 w-4 text-[#0058e0]" />
                    <span>{editingTaskId ? 'แก้ไขรายการงาน' : 'เพิ่มงานใหม่'}</span>
                  </h2>
                  {editingTaskId && (
                    <button
                      type="button"
                      onClick={resetTaskForm}
                      className="cursor-pointer text-[13px] font-medium text-[#64748b] hover:text-[#1b1b1b] hover:underline"
                    >
                      ยกเลิกแก้ไข
                    </button>
                  )}
                </div>

                {isSubjectGroup && (
                  <div>
                    <label className="mb-1.5 block text-[13.5px] font-medium text-[#1b1b1b]">
                      ประเภทของงาน
                    </label>
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => setTaskScope('self')}
                        className={`cursor-pointer rounded-xl border px-3 py-2 text-[13px] font-medium transition-colors ${
                          taskScope === 'self'
                            ? 'border-[#0058e0] bg-[#e6f2ff] text-[#0058e0]'
                            : 'border-[#cbd5e1] bg-white text-[#475569] hover:bg-[#f8fafc]'
                        }`}
                      >
                        งานส่วนตัวของฉัน
                      </button>
                      <button
                        type="button"
                        onClick={() => setTaskScope('group')}
                        className={`cursor-pointer rounded-xl border px-3 py-2 text-[13px] font-medium transition-colors ${
                          taskScope === 'group'
                            ? 'border-[#0f6741] bg-[#ecfdf5] text-[#0f6741]'
                            : 'border-[#cbd5e1] bg-white text-[#475569] hover:bg-[#f8fafc]'
                        }`}
                      >
                        งานรวมกลุ่มสาระฯ
                      </button>
                    </div>
                  </div>
                )}

                <div>
                  <label className="mb-1.5 block text-[13.5px] font-medium text-[#1b1b1b]">
                    ชื่องาน / เอกสาร *
                  </label>
                  <input
                    type="text"
                    required
                    value={taskTitle}
                    onChange={(e) => setTaskTitle(e.target.value)}
                    placeholder="เช่น ส่งแผนการสอน, แบบฟอร์ม ปพ.5, วิจัยในชั้นเรียน"
                    className="h-10 w-full rounded-xl border border-[#cbd5e1] bg-white px-3.5 text-[14.5px] focus:border-[#0058e0] focus:outline-none"
                  />
                </div>

                <div>
                  <label className="mb-1.5 block text-[13.5px] font-medium text-[#1b1b1b]">
                    รายละเอียดสั้น ๆ (ถ้ามี)
                  </label>
                  <textarea
                    rows={2}
                    value={taskDesc}
                    onChange={(e) => setTaskDesc(e.target.value)}
                    placeholder="อธิบายสั้น ๆ เพื่อให้ครูหรือนักเรียนเข้าใจงานนี้ได้ทันที"
                    className="w-full rounded-xl border border-[#cbd5e1] bg-white p-3 text-[14px] leading-relaxed focus:border-[#0058e0] focus:outline-none"
                  />
                </div>

                <div>
                  <label className="mb-1.5 block text-[13.5px] font-medium text-[#1b1b1b]">
                    ลิงก์ Google Drive / เว็บไซต์เอกสาร (ถ้ามี)
                  </label>
                  <input
                    type="url"
                    value={taskDriveUrl}
                    onChange={(e) => setTaskDriveUrl(e.target.value)}
                    placeholder="https://drive.google.com/..."
                    className="h-10 w-full rounded-xl border border-[#cbd5e1] bg-white px-3.5 text-[14px] focus:border-[#0058e0] focus:outline-none"
                  />
                </div>

                <ImageUploadField
                  label="รูปไอคอน / ภาพประกอบงาน (ถ้ามี)"
                  value={taskIconUrl}
                  onChange={setTaskIconUrl}
                  folder="task-icons"
                  shape="square"
                  hint="ไม่ใส่ก็ได้ ระบบจะใช้ไอคอนเอกสารมาตรฐานให้อัตโนมัติ"
                />

                <button
                  type="submit"
                  disabled={savingTask}
                  className="h-10 w-full cursor-pointer rounded-xl bg-[#0058e0] px-4 text-[14.5px] font-medium text-white transition-colors hover:bg-[#0044b3] disabled:opacity-60"
                >
                  {savingTask
                    ? 'กำลังบันทึก...'
                    : editingTaskId
                      ? 'บันทึกการแก้ไขงาน'
                      : 'เพิ่มรายการงาน'}
                </button>
              </form>
            </div>

            {/* Right: Existing Task Lists */}
            <div className="space-y-5 lg:col-span-7">
              {/* Personal tasks */}
              <div className="space-y-3 rounded-2xl border border-[#dce3ec] bg-white p-5 shadow-2xs">
                <div className="flex items-center justify-between border-b border-[#E6EDF7] pb-3">
                  <div className="flex items-center gap-2">
                    <FolderOpen className="h-4.5 w-4.5 text-[#0058e0]" />
                    <h2 className="text-[16px] font-semibold text-[#1b1b1b]">
                      งานรับผิดชอบของฉัน ({data.member.tasks.length} งาน)
                    </h2>
                  </div>
                </div>

                {data.member.tasks.length > 0 ? (
                  <div className="space-y-2.5">{data.member.tasks.map(renderTaskCard)}</div>
                ) : (
                  <div className="rounded-xl border border-dashed border-[#cbd5e1] bg-[#f8fafc] px-4 py-8 text-center">
                    <p className="text-[14px] font-medium text-[#334155]">
                      ยังไม่มีรายการงานของคุณครู
                    </p>
                    <p className="mt-1 text-[13px] text-[#64748b]">
                      เพิ่มงานแรกได้จากแบบฟอร์มด้านซ้าย ระบบจะนำไปแสดงที่หน้าเว็บทันที
                    </p>
                  </div>
                )}
              </div>

              {/* Group tasks (subject group teachers only) */}
              {isSubjectGroup && (
                <div className="space-y-3 rounded-2xl border border-[#dce3ec] bg-white p-5 shadow-2xs">
                  <div className="flex items-center justify-between border-b border-[#E6EDF7] pb-3">
                    <div className="flex items-center gap-2">
                      <Layers className="h-4.5 w-4.5 text-[#0f6741]" />
                      <h2 className="text-[16px] font-semibold text-[#1b1b1b]">
                        งานรวมของ{data.unit.shortName || data.unit.name} ({data.groupTasks.length}{' '}
                        งาน)
                      </h2>
                    </div>
                  </div>

                  {data.groupTasks.length > 0 ? (
                    <div className="space-y-2.5">{data.groupTasks.map(renderTaskCard)}</div>
                  ) : (
                    <p className="rounded-xl border border-dashed border-[#cbd5e1] bg-[#f8fafc] px-4 py-6 text-center text-[13px] text-[#64748b]">
                      ยังไม่มีงานรวมของกลุ่มสาระฯ — เลือก “งานรวมกลุ่มสาระฯ” เพื่อเพิ่มได้
                    </p>
                  )}
                </div>
              )}
            </div>
          </div>
        )}

        {/* ================= TAB 2: MY PROFILE ================= */}
        {activeTab === 'profile' && (
          <form
            onSubmit={handleSaveProfile}
            className="mx-auto max-w-2xl space-y-5 rounded-2xl border border-[#dce3ec] bg-white p-6 shadow-2xs"
          >
            <div className="border-b border-[#E6EDF7] pb-3">
              <h2 className="text-[17px] font-semibold text-[#1b1b1b]">
                ข้อมูลส่วนตัวและรูปประจำตัว
              </h2>
              <p className="mt-1 text-[13px] text-[#64748b]">
                สังกัด: <strong className="text-[#0058e0]">{data.unit.name}</strong> (หากต้องการย้ายสังกัดกลุ่ม กรุณาแจ้งผู้ดูแลระบบ)
              </p>
            </div>

            <ImageUploadField
              label="รูปภาพประจำตัว (แสดงเป็นวงกลมบนหน้าเว็บ)"
              value={photoUrl}
              onChange={setPhotoUrl}
              folder="profile"
              shape="circle"
              hint="แนะนำรูปหน้าตรงชัดเจน รองรับ JPG, PNG, WebP ขนาดไม่เกิน 5 MB"
            />

            <div>
              <label className="mb-1.5 block text-[14px] font-medium text-[#1b1b1b]">
                ชื่อ–สกุล *
              </label>
              <input
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="h-10 w-full rounded-xl border border-[#cbd5e1] bg-white px-4 text-[15px] focus:border-[#0058e0] focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-[14px] font-medium text-[#1b1b1b]">
                ตำแหน่ง / หน้าที่ดูแล (พิมพ์แยกบรรทัดเป็นหัวข้อ • ได้)
              </label>
              <textarea
                rows={4}
                value={position}
                onChange={(e) => setPosition(e.target.value)}
                placeholder={'หัวหน้างานทะเบียน\nงานตรวจสอบวุฒิการศึกษา\nงานประเมินสมรรถนะสำคัญของผู้เรียน'}
                className="w-full rounded-xl border border-[#cbd5e1] bg-white p-3.5 text-[14.5px] leading-relaxed focus:border-[#0058e0] focus:outline-none"
              />
              <p className="mt-1 text-[12px] text-[#64748b]">
                กด Enter ขึ้นบรรทัดใหม่ทีละข้อ ระบบจะจัดเป็นหัวข้อจุด (•) บนหน้าเว็บให้อัตโนมัติ
              </p>
            </div>

            {positionLines.length > 0 && (
              <div className="rounded-xl border border-[#dce3ec] bg-[#f8fafc] p-3.5">
                <p className="text-[12px] font-medium text-[#64748b]">ตัวอย่างการแสดงผลหน้าเว็บ</p>
                <ul className="mt-1.5 space-y-1 text-[13.5px] text-[#0058e0]">
                  {positionLines.map((line, idx) => (
                    <li key={idx} className="flex items-start gap-2">
                      <span className="mt-[7px] h-1.5 w-1.5 shrink-0 rounded-full bg-[#1b1b1b]" />
                      <span>{line}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <div className="flex justify-end border-t border-[#E6EDF7] pt-4">
              <button
                type="submit"
                disabled={savingProfile}
                className="h-10 cursor-pointer rounded-xl bg-[#0058e0] px-5 text-[14.5px] font-medium text-white transition-colors hover:bg-[#0044b3] disabled:opacity-60"
              >
                {savingProfile ? 'กำลังบันทึก...' : 'บันทึกข้อมูลส่วนตัว'}
              </button>
            </div>
          </form>
        )}

        {/* ================= TAB 3: CHANGE PIN ================= */}
        {activeTab === 'pin' && (
          <form
            onSubmit={handleSavePin}
            className="mx-auto max-w-md space-y-4 rounded-2xl border border-[#dce3ec] bg-white p-6 shadow-2xs"
          >
            <div className="border-b border-[#E6EDF7] pb-3">
              <h2 className="text-[17px] font-semibold text-[#1b1b1b]">
                เปลี่ยนรหัสผ่านสำหรับเข้าสู่ระบบ
              </h2>
              <p className="mt-1 text-[13px] text-[#64748b]">
                บัญชีของคุณครู: <strong className="text-[#1b1b1b]">{data.member.fullName}</strong>
              </p>
            </div>

            <div>
              <label className="mb-1.5 block text-[14px] font-medium text-[#1b1b1b]">
                รหัสผ่านปัจจุบัน
              </label>
              <input
                type={showPins ? 'text' : 'password'}
                required
                value={currentPin}
                onChange={(e) => setCurrentPin(e.target.value)}
                placeholder="กรอกรหัสผ่านเดิม"
                className="h-10 w-full rounded-xl border border-[#cbd5e1] bg-white px-4 text-[15px] focus:border-[#0058e0] focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-[14px] font-medium text-[#1b1b1b]">
                รหัสผ่านใหม่ (4–24 ตัวอักษร)
              </label>
              <input
                type={showPins ? 'text' : 'password'}
                required
                minLength={4}
                maxLength={24}
                value={newPin}
                onChange={(e) => setNewPin(e.target.value)}
                placeholder="เช่น ตัวเลข 4–6 หลัก หรือคำที่จำง่าย"
                className="h-10 w-full rounded-xl border border-[#cbd5e1] bg-white px-4 text-[15px] focus:border-[#0058e0] focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-[14px] font-medium text-[#1b1b1b]">
                ยืนยันรหัสผ่านใหม่
              </label>
              <input
                type={showPins ? 'text' : 'password'}
                required
                minLength={4}
                maxLength={24}
                value={confirmPin}
                onChange={(e) => setConfirmPin(e.target.value)}
                placeholder="กรอกรหัสผ่านใหม่อีกครั้ง"
                className="h-10 w-full rounded-xl border border-[#cbd5e1] bg-white px-4 text-[15px] focus:border-[#0058e0] focus:outline-none"
              />
            </div>

            <button
              type="button"
              onClick={() => setShowPins((prev) => !prev)}
              className="inline-flex cursor-pointer items-center gap-1.5 text-[13px] text-[#64748b] hover:text-[#1b1b1b]"
            >
              {showPins ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              <span>{showPins ? 'ซ่อนรหัสผ่าน' : 'แสดงรหัสผ่านที่พิมพ์'}</span>
            </button>

            <button
              type="submit"
              disabled={savingPin}
              className="h-10 w-full cursor-pointer rounded-xl bg-[#0058e0] px-4 text-[14.5px] font-medium text-white transition-colors hover:bg-[#0044b3] disabled:opacity-60"
            >
              {savingPin ? 'กำลังบันทึก...' : 'บันทึกรหัสผ่านใหม่'}
            </button>
          </form>
        )}
      </main>
    </div>
  );
}
