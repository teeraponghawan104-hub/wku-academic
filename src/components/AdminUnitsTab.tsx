import React, { useEffect, useMemo, useState } from 'react';
import {
  Briefcase,
  ExternalLink,
  Layers,
  Pencil,
  Plus,
  Settings2,
  Trash2,
  User,
  UserPlus,
  Users,
} from 'lucide-react';
import type { AdminPortalData, PortalUnit, UnitMember, UnitTask } from '../types';
import { api } from '../lib/api';
import { ImageUploadField } from './ImageUploadField';

interface AdminUnitsTabProps {
  data: AdminPortalData;
  onDataChange: (next: AdminPortalData) => void;
  onNotify: (message: string, tone?: 'success' | 'error') => void;
}

const COLOR_PRESETS = [
  '#006BFF',
  '#0058e0',
  '#0f6741',
  '#78300f',
  '#7E60BF',
  '#3A6D8C',
  '#a99b07',
  '#FF6600',
  '#604CC3',
  '#0a0594',
  '#c72f00',
];

export function AdminUnitsTab({ data, onDataChange, onNotify }: AdminUnitsTabProps) {
  const academicUnit = useMemo(
    () => data.units.find((u) => u.unitType === 'academic') || null,
    [data.units],
  );
  const subjectGroups = useMemo(
    () =>
      data.units
        .filter((u) => u.unitType === 'subject_group')
        .sort((a, b) => a.order - b.order),
    [data.units],
  );

  const [section, setSection] = useState<'academic' | 'subjects'>('academic');
  const [selectedSubjectId, setSelectedSubjectId] = useState<string>('');

  useEffect(() => {
    if (!selectedSubjectId && subjectGroups.length > 0) {
      setSelectedSubjectId(subjectGroups[0].id);
    }
  }, [selectedSubjectId, subjectGroups]);

  const activeUnit: PortalUnit | null =
    section === 'academic'
      ? academicUnit
      : subjectGroups.find((g) => g.id === selectedSubjectId) || subjectGroups[0] || null;

  // Unit metadata editor
  const [editingUnitMeta, setEditingUnitMeta] = useState(false);
  const [unitName, setUnitName] = useState('');
  const [unitShortName, setUnitShortName] = useState('');
  const [unitDesc, setUnitDesc] = useState('');
  const [unitIconUrl, setUnitIconUrl] = useState('');
  const [unitColor, setUnitColor] = useState('#006BFF');
  const [savingUnit, setSavingUnit] = useState(false);

  // Member form state
  const [editingMemberId, setEditingMemberId] = useState<string | null>(null);
  const [memberName, setMemberName] = useState('');
  const [memberPosition, setMemberPosition] = useState('');
  const [memberPhotoUrl, setMemberPhotoUrl] = useState('');
  const [savingMember, setSavingMember] = useState(false);

  // Task form state
  const [editingTaskId, setEditingTaskId] = useState<string | null>(null);
  const [taskMemberId, setTaskMemberId] = useState<string>('');
  const [taskTitle, setTaskTitle] = useState('');
  const [taskDesc, setTaskDesc] = useState('');
  const [taskDriveUrl, setTaskDriveUrl] = useState('');
  const [taskIconUrl, setTaskIconUrl] = useState('');
  const [savingTask, setSavingTask] = useState(false);

  // Reset inline edit states when switching units
  useEffect(() => {
    setEditingUnitMeta(false);
    setEditingMemberId(null);
    setMemberName('');
    setMemberPosition('');
    setMemberPhotoUrl('');
    setEditingTaskId(null);
    setTaskTitle('');
    setTaskDesc('');
    setTaskDriveUrl('');
    setTaskIconUrl('');
    setTaskMemberId(
      section === 'academic' && activeUnit?.members[0]?.id ? activeUnit.members[0].id : '',
    );
  }, [activeUnit?.id, section]);

  const openUnitMetaEditor = () => {
    if (!activeUnit) return;
    setUnitName(activeUnit.name);
    setUnitShortName(activeUnit.shortName);
    setUnitDesc(activeUnit.description);
    setUnitIconUrl(activeUnit.iconImageUrl);
    setUnitColor(activeUnit.color || '#006BFF');
    setEditingUnitMeta(true);
  };

  const handleSaveUnitMeta = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeUnit) return;
    setSavingUnit(true);
    try {
      const res = await api.updateUnit(activeUnit.id, {
        name: unitName,
        shortName: unitShortName,
        description: unitDesc,
        iconImageUrl: unitIconUrl,
        color: unitColor,
      });
      onDataChange(res.data);
      setEditingUnitMeta(false);
      onNotify('บันทึกข้อมูลกลุ่มเรียบร้อยแล้ว');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'บันทึกไม่สำเร็จ', 'error');
    } finally {
      setSavingUnit(false);
    }
  };

  const handleEditMember = (member: UnitMember) => {
    setEditingMemberId(member.id);
    setMemberName(member.fullName);
    setMemberPosition(member.position);
    setMemberPhotoUrl(member.photoUrl);
  };

  const resetMemberForm = () => {
    setEditingMemberId(null);
    setMemberName('');
    setMemberPosition('');
    setMemberPhotoUrl('');
  };

  const handleSaveMember = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeUnit) return;
    setSavingMember(true);
    try {
      const res = editingMemberId
        ? await api.updateUnitMember(editingMemberId, {
            fullName: memberName,
            position: memberPosition,
            photoUrl: memberPhotoUrl,
          })
        : await api.createUnitMember({
            unitId: activeUnit.id,
            fullName: memberName,
            position: memberPosition,
            photoUrl: memberPhotoUrl,
          });
      onDataChange(res.data);
      resetMemberForm();
      onNotify(editingMemberId ? 'แก้ไขข้อมูลบุคลากรแล้ว' : 'เพิ่มบุคลากรเรียบร้อยแล้ว');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'บันทึกบุคลากรไม่สำเร็จ', 'error');
    } finally {
      setSavingMember(false);
    }
  };

  const handleDeleteMember = async (member: UnitMember) => {
    if (!window.confirm(`ต้องการลบ “${member.fullName}” ออกจากกลุ่มนี้หรือไม่?`)) return;
    try {
      const res = await api.deleteUnitMember(member.id);
      onDataChange(res.data);
      if (editingMemberId === member.id) resetMemberForm();
      onNotify('ลบบุคลากรเรียบร้อยแล้ว');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'ลบไม่สำเร็จ', 'error');
    }
  };

  const handleEditTask = (task: UnitTask) => {
    setEditingTaskId(task.id);
    setTaskMemberId(task.memberId || '');
    setTaskTitle(task.title);
    setTaskDesc(task.description);
    setTaskDriveUrl(task.driveUrl);
    setTaskIconUrl(task.iconImageUrl);
  };

  const resetTaskForm = () => {
    setEditingTaskId(null);
    setTaskTitle('');
    setTaskDesc('');
    setTaskDriveUrl('');
    setTaskIconUrl('');
  };

  const handleSaveTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeUnit) return;
    setSavingTask(true);
    try {
      const res = editingTaskId
        ? await api.updateUnitTask(editingTaskId, {
            memberId: taskMemberId || null,
            title: taskTitle,
            description: taskDesc,
            driveUrl: taskDriveUrl,
            iconImageUrl: taskIconUrl,
          })
        : await api.createUnitTask({
            unitId: activeUnit.id,
            memberId: taskMemberId || null,
            title: taskTitle,
            description: taskDesc,
            driveUrl: taskDriveUrl,
            iconImageUrl: taskIconUrl,
          });
      onDataChange(res.data);
      resetTaskForm();
      onNotify(editingTaskId ? 'แก้ไขรายการงานแล้ว' : 'เพิ่มรายการงานเรียบร้อยแล้ว');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'บันทึกรายการงานไม่สำเร็จ', 'error');
    } finally {
      setSavingTask(false);
    }
  };

  const handleDeleteTask = async (task: UnitTask) => {
    if (!window.confirm(`ต้องการลบงาน “${task.title}” หรือไม่?`)) return;
    try {
      const res = await api.deleteUnitTask(task.id);
      onDataChange(res.data);
      if (editingTaskId === task.id) resetTaskForm();
      onNotify('ลบรายการงานเรียบร้อยแล้ว');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'ลบไม่สำเร็จ', 'error');
    }
  };

  const memberNameMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const m of activeUnit?.members || []) {
      map.set(m.id, m.fullName);
    }
    return map;
  }, [activeUnit]);

  return (
    <div className="space-y-6">
      {/* Sub-Section Switcher: 1) กลุ่มบริหารงานวิชาการ | 2) ทั้ง 8 กลุ่มสาระ */}
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setSection('academic')}
          className={`inline-flex cursor-pointer items-center gap-2 rounded-xl border px-4 py-2.5 text-[14px] font-medium transition-colors ${
            section === 'academic'
              ? 'border-[#0058e0] bg-[#0058e0] text-white'
              : 'border-[#dce3ec] bg-white text-[#1b1b1b] hover:bg-[#e6f2ff]'
          }`}
        >
          <Users className="h-4 w-4" />
          <span>1. กลุ่มบริหารงานวิชาการ (คนดูแลและงาน)</span>
        </button>

        <button
          type="button"
          onClick={() => setSection('subjects')}
          className={`inline-flex cursor-pointer items-center gap-2 rounded-xl border px-4 py-2.5 text-[14px] font-medium transition-colors ${
            section === 'subjects'
              ? 'border-[#0f6741] bg-[#0f6741] text-white'
              : 'border-[#dce3ec] bg-white text-[#1b1b1b] hover:bg-[#ecfdf5]'
          }`}
        >
          <Layers className="h-4 w-4" />
          <span>2. ทั้ง 8 กลุ่มสาระการเรียนรู้ (Dropdown)</span>
        </button>
      </div>

      {/* 8 Subject Groups Selector Pills */}
      {section === 'subjects' && (
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
          {subjectGroups.map((group, idx) => {
            const active = activeUnit?.id === group.id;
            return (
              <button
                key={group.id}
                type="button"
                onClick={() => setSelectedSubjectId(group.id)}
                className={`flex cursor-pointer items-center gap-2.5 rounded-xl border p-3 text-left transition-colors ${
                  active
                    ? 'border-[#0058e0] bg-[#e6f2ff] ring-1 ring-[#0058e0]'
                    : 'border-[#dce3ec] bg-white hover:bg-[#f8fafc]'
                }`}
              >
                {group.iconImageUrl ? (
                  <img
                    src={group.iconImageUrl}
                    alt={group.shortName}
                    className="h-9 w-9 shrink-0 rounded-lg border border-[#cbd5e1] object-cover"
                  />
                ) : (
                  <span
                    style={{ backgroundColor: group.color || '#0058e0' }}
                    className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-[13px] font-bold text-white"
                  >
                    {idx + 1}
                  </span>
                )}
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[13.5px] font-semibold text-[#1b1b1b]">
                    {group.shortName || group.name}
                  </p>
                  <p className="text-[11.5px] text-[#64748b]">
                    คน {group.members.length} • งาน {group.tasks.length}
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      )}

      {/* Active Unit Workspace */}
      {activeUnit && (
        <div className="space-y-6">
          {/* Active Unit Header Bar */}
          <div className="flex flex-col justify-between gap-3 rounded-xl border border-[#dce3ec] bg-white p-4 sm:flex-row sm:items-center">
            <div className="flex items-center gap-3">
              {activeUnit.iconImageUrl ? (
                <img
                  src={activeUnit.iconImageUrl}
                  alt={activeUnit.name}
                  className="h-11 w-11 rounded-xl border border-[#cbd5e1] object-cover"
                />
              ) : (
                <div
                  style={{ backgroundColor: activeUnit.color || '#0058e0' }}
                  className="flex h-11 w-11 items-center justify-center rounded-xl text-white"
                >
                  {section === 'academic' ? (
                    <Users className="h-5 w-5" />
                  ) : (
                    <Layers className="h-5 w-5" />
                  )}
                </div>
              )}
              <div>
                <h2 className="text-[17px] font-bold text-[#1b1b1b]">{activeUnit.name}</h2>
                <p className="text-[13px] text-[#64748b]">
                  บุคลากร {activeUnit.members.length} คน • รายการงาน {activeUnit.tasks.length} งาน
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => (editingUnitMeta ? setEditingUnitMeta(false) : openUnitMetaEditor())}
              className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg border border-[#cbd5e1] bg-white px-3 text-[13px] font-medium text-[#1b1b1b] hover:bg-[#f8fafc]"
            >
              <Settings2 className="h-4 w-4" />
              <span>{editingUnitMeta ? 'ปิดการตั้งค่ากลุ่ม' : 'แก้ไขชื่อ / สี / รูปไอคอนกลุ่ม'}</span>
            </button>
          </div>

          {/* Optional Unit Metadata Editor */}
          {editingUnitMeta && (
            <form
              onSubmit={handleSaveUnitMeta}
              className="space-y-4 rounded-xl border border-[#0058e0]/30 bg-white p-5"
            >
              <h3 className="text-[15px] font-semibold text-[#0058e0]">
                ตั้งค่าชื่อกลุ่ม สี และรูปไอคอน
              </h3>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-[13.5px] font-medium text-[#1b1b1b]">
                    ชื่อเต็มกลุ่ม *
                  </label>
                  <input
                    type="text"
                    required
                    value={unitName}
                    onChange={(e) => setUnitName(e.target.value)}
                    className="h-10 w-full rounded-xl border border-[#cbd5e1] bg-white px-3 text-[14px] focus:border-[#0058e0] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-[13.5px] font-medium text-[#1b1b1b]">
                    ชื่อสั้น (แสดงใน Dropdown)
                  </label>
                  <input
                    type="text"
                    value={unitShortName}
                    onChange={(e) => setUnitShortName(e.target.value)}
                    className="h-10 w-full rounded-xl border border-[#cbd5e1] bg-white px-3 text-[14px] focus:border-[#0058e0] focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-[13.5px] font-medium text-[#1b1b1b]">
                  คำอธิบายกลุ่ม
                </label>
                <input
                  type="text"
                  value={unitDesc}
                  onChange={(e) => setUnitDesc(e.target.value)}
                  className="h-10 w-full rounded-xl border border-[#cbd5e1] bg-white px-3 text-[14px] focus:border-[#0058e0] focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-[13.5px] font-medium text-[#1b1b1b]">
                  สีประจำกลุ่ม
                </label>
                <div className="flex flex-wrap gap-2">
                  {COLOR_PRESETS.map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => setUnitColor(c)}
                      style={{ backgroundColor: c }}
                      className={`h-8 w-8 cursor-pointer rounded-lg border-2 ${
                        unitColor === c ? 'scale-110 border-[#1b1b1b]' : 'border-transparent'
                      }`}
                    />
                  ))}
                </div>
              </div>

              <ImageUploadField
                label="รูปไอคอนประจำกลุ่ม (ถ้าต้องการ)"
                value={unitIconUrl}
                onChange={setUnitIconUrl}
                folder="unit-icons"
                shape="square"
              />

              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setEditingUnitMeta(false)}
                  className="h-9 cursor-pointer rounded-lg border border-[#cbd5e1] bg-white px-4 text-[13.5px] font-medium"
                >
                  ยกเลิก
                </button>
                <button
                  type="submit"
                  disabled={savingUnit}
                  className="h-9 cursor-pointer rounded-lg bg-[#0058e0] px-4 text-[13.5px] font-medium text-white hover:bg-[#0044b3] disabled:opacity-60"
                >
                  {savingUnit ? 'กำลังบันทึก...' : 'บันทึกการตั้งค่ากลุ่ม'}
                </button>
              </div>
            </form>
          )}

          {/* Two-Column Manager: LEFT = People/Photos, RIGHT = Tasks/Work Links */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            {/* LEFT: Members (People & Photos) */}
            <div className="space-y-4 lg:col-span-6">
              <form
                onSubmit={handleSaveMember}
                className="space-y-4 rounded-xl border border-[#dce3ec] bg-white p-5"
              >
                <div className="flex items-center justify-between border-b border-[#E6EDF7] pb-2">
                  <h3 className="flex items-center gap-2 text-[15.5px] font-semibold text-[#1b1b1b]">
                    <UserPlus className="h-4 w-4 text-[#0058e0]" />
                    <span>
                      {editingMemberId
                        ? 'แก้ไขข้อมูลบุคลากร / คนดูแล'
                        : section === 'academic'
                          ? 'เพิ่มคนดูแลกลุ่มบริหารงานวิชาการ'
                          : `เพิ่มบุคลากรใน${activeUnit.shortName}`}
                    </span>
                  </h3>
                  {editingMemberId && (
                    <button
                      type="button"
                      onClick={resetMemberForm}
                      className="cursor-pointer text-xs text-[#64748b] hover:underline"
                    >
                      ยกเลิกแก้ไข
                    </button>
                  )}
                </div>

                <ImageUploadField
                  label="รูปภาพบุคลากร / คนดูแล"
                  value={memberPhotoUrl}
                  onChange={setMemberPhotoUrl}
                  folder="staff"
                  shape="circle"
                  hint="อัปโหลดรูปหน้าตรง (รองรับ JPG, PNG, WebP ขนาดไม่เกิน 5 MB)"
                />

                <div>
                  <label className="mb-1.5 block text-[13.5px] font-medium text-[#1b1b1b]">
                    ชื่อ–สกุล *
                  </label>
                  <input
                    type="text"
                    required
                    value={memberName}
                    onChange={(e) => setMemberName(e.target.value)}
                    placeholder="เช่น นางสาวสมใจ ใจดี"
                    className="h-10 w-full rounded-xl border border-[#cbd5e1] bg-white px-3.5 text-[14.5px] focus:border-[#0058e0] focus:outline-none"
                  />
                </div>

                <div>
                  <label className="mb-1.5 block text-[13.5px] font-medium text-[#1b1b1b]">
                    ตำแหน่ง / หน้าที่ดูแล (พิมพ์แยกบรรทัดเป็นหัวข้อ • ได้)
                  </label>
                  <textarea
                    rows={4}
                    value={memberPosition}
                    onChange={(e) => setMemberPosition(e.target.value)}
                    placeholder={
                      section === 'academic'
                        ? 'งานทะเบียน\nงานตรวจสอบวุฒิการศึกษา\nงานประเมินสมรรถนะสำคัญของผู้เรียน'
                        : 'หัวหน้ากลุ่มสาระฯ\nครูประจำวิชา'
                    }
                    className="w-full rounded-xl border border-[#cbd5e1] bg-white p-3 text-[14px] leading-relaxed focus:border-[#0058e0] focus:outline-none"
                  />
                  <p className="mt-1 text-[12px] text-[#64748b]">
                    กด Enter ขึ้นบรรทัดใหม่ทีละข้อ ระบบจะแสดงเป็นหัวข้อจุด (•) ให้อัตโนมัติ
                  </p>
                </div>

                <button
                  type="submit"
                  disabled={savingMember}
                  className="h-10 w-full cursor-pointer rounded-xl bg-[#0058e0] px-4 text-[14px] font-medium text-white transition-colors hover:bg-[#0044b3] disabled:opacity-60"
                >
                  {savingMember
                    ? 'กำลังบันทึก...'
                    : editingMemberId
                      ? 'บันทึกการแก้ไขบุคลากร'
                      : 'เพิ่มบุคลากร'}
                </button>
              </form>

              {/* Members List */}
              <div className="space-y-2.5 rounded-xl border border-[#dce3ec] bg-white p-5">
                <h4 className="text-[14.5px] font-semibold text-[#1b1b1b]">
                  รายชื่อบุคลากรทั้งหมด ({activeUnit.members.length} คน)
                </h4>

                {activeUnit.members.length > 0 ? (
                  <div className="space-y-2.5">
                    {activeUnit.members.map((member) => (
                      <div
                        key={member.id}
                        className="flex items-center justify-between gap-3 rounded-xl border border-[#dce3ec] bg-[#f8fafc] p-3"
                      >
                        <div className="flex min-w-0 items-center gap-3">
                          <div className="h-12 w-12 shrink-0 overflow-hidden rounded-full border border-[#cbd5e1] bg-white">
                            {member.photoUrl ? (
                              <img
                                src={member.photoUrl}
                                alt={member.fullName}
                                className="h-full w-full object-cover"
                              />
                            ) : (
                              <div className="flex h-full w-full items-center justify-center text-[#94a3b8]">
                                <User className="h-6 w-6" />
                              </div>
                            )}
                          </div>
                          <div className="min-w-0">
                            <p className="truncate text-[14px] font-semibold text-[#1b1b1b]">
                              {member.fullName}
                            </p>
                            {member.position ? (
                              member.position.includes('\n') ? (
                                <ul className="mt-0.5 space-y-0.5 text-[12px] text-[#0058e0]">
                                  {member.position
                                    .split(/\r?\n/)
                                    .map((line) => line.replace(/^[•\-*\s]+/, '').trim())
                                    .filter(Boolean)
                                    .map((line, i) => (
                                      <li key={i} className="flex items-start gap-1.5">
                                        <span className="mt-[5px] h-1.5 w-1.5 shrink-0 rounded-full bg-[#1b1b1b]" />
                                        <span className="leading-snug">{line}</span>
                                      </li>
                                    ))}
                                </ul>
                              ) : (
                                <p className="truncate text-[12.5px] text-[#0058e0]">
                                  {member.position}
                                </p>
                              )
                            ) : (
                              <p className="text-[12.5px] text-[#64748b]">ไม่ได้ระบุตำแหน่ง</p>
                            )}
                            <p className="mt-0.5 text-[11.5px] text-[#64748b]">
                              รับผิดชอบ {member.tasks.length} งาน
                            </p>
                          </div>
                        </div>

                        <div className="flex shrink-0 items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleEditMember(member)}
                            title="แก้ไข"
                            className="cursor-pointer rounded-lg border border-[#cbd5e1] bg-white p-2 text-[#1b1b1b] hover:bg-[#e6f2ff] hover:text-[#0058e0]"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteMember(member)}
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
                  <p className="py-4 text-center text-[13px] text-[#64748b]">
                    ยังไม่มีรายชื่อบุคลากรในกลุ่มนี้ — เพิ่มได้จากแบบฟอร์มด้านบน
                  </p>
                )}
              </div>
            </div>

            {/* RIGHT: Tasks (Work items for each caretaker or for the subject group) */}
            <div className="space-y-4 lg:col-span-6">
              <form
                onSubmit={handleSaveTask}
                className="space-y-4 rounded-xl border border-[#dce3ec] bg-white p-5"
              >
                <div className="flex items-center justify-between border-b border-[#E6EDF7] pb-2">
                  <h3 className="flex items-center gap-2 text-[15.5px] font-semibold text-[#1b1b1b]">
                    <Plus className="h-4 w-4 text-[#0058e0]" />
                    <span>
                      {editingTaskId
                        ? 'แก้ไขรายการงาน'
                        : section === 'academic'
                          ? 'เพิ่มงานของคนดูแล'
                          : `เพิ่มงานของ${activeUnit.shortName}`}
                    </span>
                  </h3>
                  {editingTaskId && (
                    <button
                      type="button"
                      onClick={resetTaskForm}
                      className="cursor-pointer text-xs text-[#64748b] hover:underline"
                    >
                      ยกเลิกแก้ไข
                    </button>
                  )}
                </div>

                <div>
                  <label className="mb-1.5 block text-[13.5px] font-medium text-[#1b1b1b]">
                    ผูกงานนี้กับบุคลากร / งานรวมของกลุ่ม
                  </label>
                  <select
                    value={taskMemberId}
                    onChange={(e) => setTaskMemberId(e.target.value)}
                    className="h-10 w-full rounded-xl border border-[#cbd5e1] bg-white px-3.5 text-[14px] focus:border-[#0058e0] focus:outline-none"
                  >
                    <option value="">งานรวมของกลุ่ม (ไม่เจาะจงรายคน)</option>
                    {activeUnit.members.map((m) => (
                      <option key={m.id} value={m.id}>
                        งานของ: {m.fullName}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1.5 block text-[13.5px] font-medium text-[#1b1b1b]">
                    ชื่องาน / เอกสาร *
                  </label>
                  <input
                    type="text"
                    required
                    value={taskTitle}
                    onChange={(e) => setTaskTitle(e.target.value)}
                    placeholder="เช่น ส่งแผนการสอนกลุ่มสาระฯ, โครงการยกระดับผลสัมฤทธิ์"
                    className="h-10 w-full rounded-xl border border-[#cbd5e1] bg-white px-3.5 text-[14.5px] focus:border-[#0058e0] focus:outline-none"
                  />
                </div>

                <div>
                  <label className="mb-1.5 block text-[13.5px] font-medium text-[#1b1b1b]">
                    รายละเอียดสั้น ๆ (ถ้ามี)
                  </label>
                  <input
                    type="text"
                    value={taskDesc}
                    onChange={(e) => setTaskDesc(e.target.value)}
                    placeholder="รายละเอียดหน้าที่หรือเอกสาร"
                    className="h-10 w-full rounded-xl border border-[#cbd5e1] bg-white px-3.5 text-[14.5px] focus:border-[#0058e0] focus:outline-none"
                  />
                </div>

                <div>
                  <label className="mb-1.5 block text-[13.5px] font-medium text-[#1b1b1b]">
                    ลิงก์ Google Drive / เว็บไซต์งาน (ถ้ามี)
                  </label>
                  <input
                    type="url"
                    value={taskDriveUrl}
                    onChange={(e) => setTaskDriveUrl(e.target.value)}
                    placeholder="https://drive.google.com/..."
                    className="h-10 w-full rounded-xl border border-[#cbd5e1] bg-white px-3.5 text-[14.5px] focus:border-[#0058e0] focus:outline-none"
                  />
                </div>

                <ImageUploadField
                  label="รูปไอคอน / ภาพประกอบงาน (ถ้ามี)"
                  value={taskIconUrl}
                  onChange={setTaskIconUrl}
                  folder="task-icons"
                  shape="square"
                />

                <button
                  type="submit"
                  disabled={savingTask}
                  className="h-10 w-full cursor-pointer rounded-xl bg-[#0058e0] px-4 text-[14px] font-medium text-white transition-colors hover:bg-[#0044b3] disabled:opacity-60"
                >
                  {savingTask
                    ? 'กำลังบันทึก...'
                    : editingTaskId
                      ? 'บันทึกการแก้ไขงาน'
                      : 'เพิ่มรายการงาน'}
                </button>
              </form>

              {/* Tasks List */}
              <div className="space-y-2.5 rounded-xl border border-[#dce3ec] bg-white p-5">
                <h4 className="text-[14.5px] font-semibold text-[#1b1b1b]">
                  รายการงานทั้งหมด ({activeUnit.tasks.length} งาน)
                </h4>

                {activeUnit.tasks.length > 0 ? (
                  <div className="space-y-2.5">
                    {activeUnit.tasks.map((task) => {
                      const ownerName = task.memberId
                        ? memberNameMap.get(task.memberId)
                        : null;
                      return (
                        <div
                          key={task.id}
                          className="flex items-start justify-between gap-3 rounded-xl border border-[#dce3ec] bg-[#f8fafc] p-3"
                        >
                          <div className="flex min-w-0 items-start gap-2.5">
                            {task.iconImageUrl ? (
                              <img
                                src={task.iconImageUrl}
                                alt={task.title}
                                className="h-9 w-9 shrink-0 rounded-lg border border-[#cbd5e1] bg-white object-cover"
                              />
                            ) : (
                              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#e6f2ff] text-[#0058e0]">
                                <Briefcase className="h-4 w-4" />
                              </div>
                            )}
                            <div className="min-w-0">
                              <p className="text-[14px] font-semibold text-[#1b1b1b]">
                                {task.title}
                              </p>
                              {ownerName && (
                                <p className="text-[12px] font-medium text-[#0058e0]">
                                  ผู้ดูแล: {ownerName}
                                </p>
                              )}
                              {task.description && (
                                <p className="text-[12.5px] text-[#64748b]">
                                  {task.description}
                                </p>
                              )}
                              {task.driveUrl && (
                                <a
                                  href={task.driveUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="mt-1 inline-flex items-center gap-1 text-[12px] text-[#0058e0] hover:underline"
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
                              title="แก้ไข"
                              className="cursor-pointer rounded-lg border border-[#cbd5e1] bg-white p-2 text-[#1b1b1b] hover:bg-[#e6f2ff] hover:text-[#0058e0]"
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteTask(task)}
                              title="ลบ"
                              className="cursor-pointer rounded-lg border border-[#FECACA] bg-white p-2 text-[#B91C1C] hover:bg-[#FEF2F2]"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <p className="py-4 text-center text-[13px] text-[#64748b]">
                    ยังไม่มีรายการงานในกลุ่มนี้ — เพิ่มได้จากแบบฟอร์มด้านบน
                  </p>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
