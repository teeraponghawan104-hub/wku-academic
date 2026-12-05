import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Briefcase,
  Check,
  Copy,
  Dices,
  Download,
  ExternalLink,
  Eye,
  EyeOff,
  ImageDown,
  KeyRound,
  Layers,
  Loader2,
  MessageSquareText,
  Network,
  Pencil,
  Plus,
  RefreshCw,
  Settings2,
  ShieldCheck,
  ShieldOff,
  Trash2,
  User,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import type { AdminPortalData, PortalUnit, UnitMember, UnitTask } from '../types';
import { api } from '../lib/api';
import { PortalIcon, SubjectGroupIcon } from '../lib/icons';
import {
  renderTeacherPinTablePng,
  type RenderedPinTablePng,
  type TeacherPinTableRow,
} from '../lib/pinTablePng';
import {
  ACADEMIC_ORG_TIER_META,
  ACADEMIC_ORG_TIER_ORDER,
  OFFICIAL_ACADEMIC_ORG_TEMPLATES,
  applyTierToPosition,
  getMissingOfficialOrgMembers,
  inferAcademicOrgTier,
  isLegacyUnseededAcademicUnit,
  normalizeThaiPersonName,
  templateToPositionText,
  type AcademicOrgNode,
  type AcademicOrgTier,
} from '../lib/academicOrgChart';
import { AcademicOrgChart } from './AcademicOrgChart';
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

type PngScope = 'enabled_all' | 'all' | 'current_unit';

function generateSixDigitPin(): string {
  const bytes = new Uint32Array(1);
  crypto.getRandomValues(bytes);
  return String(100000 + (bytes[0] % 900000));
}

function getSharePortalUrl(): string {
  if (
    typeof window !== 'undefined' &&
    window.location.hostname !== 'localhost' &&
    window.location.hostname !== '127.0.0.1'
  ) {
    return `${window.location.origin}/`;
  }
  return 'https://wku-academic.vercel.app/';
}

export function AdminUnitsTab({ data, onDataChange, onNotify }: AdminUnitsTabProps) {
  const teacherPins = data.teacherPins || {};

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

  const summary = useMemo(() => {
    const allMembers = data.units.flatMap((u) => u.members);
    const activeLogins = allMembers.filter((m) => m.hasLogin).length;
    const savedPinCount = allMembers.filter((m) => Boolean(teacherPins[m.id])).length;
    return {
      totalMembers: allMembers.length,
      activeLogins,
      savedPinCount,
      subjectMembers: subjectGroups.reduce((sum, g) => sum + g.members.length, 0),
    };
  }, [data.units, subjectGroups, teacherPins]);

  const [section, setSection] = useState<'academic' | 'subjects'>('academic');
  const [selectedSubjectId, setSelectedSubjectId] = useState<string>('');
  const [innerView, setInnerView] = useState<'members' | 'tasks'>('members');

  // Inline PIN visibility toggles
  const [revealAllPins, setRevealAllPins] = useState(false);
  const [revealedPinIds, setRevealedPinIds] = useState<Record<string, boolean>>({});
  const [copiedMemberPinId, setCopiedMemberPinId] = useState<string | null>(null);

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

  // Member collapsible form state
  const memberFormRef = useRef<HTMLFormElement | null>(null);
  const [showOrgPreview, setShowOrgPreview] = useState(true);
  const [syncingOrgChart, setSyncingOrgChart] = useState(false);
  const [reorderingMembers, setReorderingMembers] = useState(false);
  const [showMemberForm, setShowMemberForm] = useState(false);
  const [editingMemberId, setEditingMemberId] = useState<string | null>(null);
  const [memberName, setMemberName] = useState('');
  const [memberPosition, setMemberPosition] = useState('');
  const [memberOrgTier, setMemberOrgTier] = useState<AcademicOrgTier>('staff');
  const [memberPhotoUrl, setMemberPhotoUrl] = useState('');
  const [savingMember, setSavingMember] = useState(false);

  const missingOfficialMembers = useMemo(
    () => (section === 'academic' ? getMissingOfficialOrgMembers(academicUnit) : []),
    [section, academicUnit],
  );
  const isAcademicLegacyUnseeded = useMemo(
    () =>
      section === 'academic' &&
      Boolean(academicUnit && isLegacyUnseededAcademicUnit(academicUnit.members)),
    [section, academicUnit],
  );

  // Task collapsible form state
  const [showTaskForm, setShowTaskForm] = useState(false);
  const [editingTaskId, setEditingTaskId] = useState<string | null>(null);
  const [taskMemberId, setTaskMemberId] = useState<string>('');
  const [taskTitle, setTaskTitle] = useState('');
  const [taskDesc, setTaskDesc] = useState('');
  const [taskDriveUrl, setTaskDriveUrl] = useState('');
  const [taskIconUrl, setTaskIconUrl] = useState('');
  const [savingTask, setSavingTask] = useState(false);

  // Teacher PIN Modal state
  const [pinModalMember, setPinModalMember] = useState<UnitMember | null>(null);
  const [pinInput, setPinInput] = useState('');
  const [savingPin, setSavingPin] = useState(false);
  const [disablingPin, setDisablingPin] = useState(false);
  const [savedPinResult, setSavedPinResult] = useState<{ fullName: string; pin: string } | null>(
    null,
  );
  const [copiedInvite, setCopiedInvite] = useState(false);

  // PNG Table Export Modal state
  const [pngModalOpen, setPngModalOpen] = useState(false);
  const [pngScope, setPngScope] = useState<PngScope>('enabled_all');
  const [pngRendering, setPngRendering] = useState(false);
  const [pngPreview, setPngPreview] = useState<RenderedPinTablePng | null>(null);
  const [pngError, setPngError] = useState('');
  const [copiedPngImage, setCopiedPngImage] = useState(false);

  // Reset inline forms when switching unit
  useEffect(() => {
    setEditingUnitMeta(false);
    setShowMemberForm(false);
    setEditingMemberId(null);
    setMemberName('');
    setMemberPosition('');
    setMemberPhotoUrl('');
    setShowTaskForm(false);
    setEditingTaskId(null);
    setTaskTitle('');
    setTaskDesc('');
    setTaskDriveUrl('');
    setTaskIconUrl('');
    setTaskMemberId(
      section === 'academic' && activeUnit?.members[0]?.id ? activeUnit.members[0].id : '',
    );
  }, [activeUnit?.id, section]);

  const buildLineInviteText = (fullName: string, pin: string) =>
    [
      `ระบบงานวิชาการ ${data.settings.schoolName}`,
      `ลิงก์เข้าใช้งาน: ${getSharePortalUrl()}`,
      `1. กดปุ่ม “เข้าสู่ระบบ” → แท็บ “สำหรับครู”`,
      `2. เลือกชื่อ: ${fullName}`,
      `3. รหัสผ่าน (PIN): ${pin}`,
      `(เข้าสู่ระบบแล้วสามารถเพิ่มงาน แก้ไขรูป และเปลี่ยนรหัสผ่านเองได้ครับ)`,
    ].join('\n');

  const pngRows = useMemo<{ rows: TeacherPinTableRow[]; scopeLabel: string }>(() => {
    const orderedUnits = [...data.units].sort((a, b) => {
      if (a.unitType !== b.unitType) return a.unitType === 'academic' ? -1 : 1;
      return a.order - b.order;
    });

    if (pngScope === 'current_unit' && activeUnit) {
      const rows: TeacherPinTableRow[] = activeUnit.members.map((m) => ({
        fullName: m.fullName,
        unitName: activeUnit.shortName || activeUnit.name,
        hasLogin: m.hasLogin,
        pinCode: teacherPins[m.id] || null,
      }));
      return { rows, scopeLabel: activeUnit.name };
    }

    const allRows: TeacherPinTableRow[] = orderedUnits.flatMap((u) =>
      u.members.map((m) => ({
        fullName: m.fullName,
        unitName: u.unitType === 'academic' ? u.name : u.shortName || u.name,
        hasLogin: m.hasLogin,
        pinCode: teacherPins[m.id] || null,
      })),
    );

    if (pngScope === 'enabled_all') {
      return {
        rows: allRows.filter((r) => r.hasLogin || Boolean(r.pinCode)),
        scopeLabel: 'ครูที่เปิดใช้งานรหัสแล้ว (ทุกกลุ่ม)',
      };
    }

    return {
      rows: allRows,
      scopeLabel: 'บุคลากรทั้งหมดทุกกลุ่ม',
    };
  }, [data.units, activeUnit, pngScope, teacherPins]);

  // Auto-render crisp PNG preview whenever PNG modal opens or scope/data changes
  useEffect(() => {
    if (!pngModalOpen) return;
    let cancelled = false;
    setPngRendering(true);
    setPngError('');
    setCopiedPngImage(false);

    renderTeacherPinTablePng({
      settings: data.settings,
      scopeLabel: pngRows.scopeLabel,
      portalUrl: getSharePortalUrl(),
      rows: pngRows.rows,
    })
      .then((rendered) => {
        if (!cancelled) setPngPreview(rendered);
      })
      .catch((err) => {
        if (!cancelled) {
          setPngError(err instanceof Error ? err.message : 'สร้างภาพตารางไม่สำเร็จ');
        }
      })
      .finally(() => {
        if (!cancelled) setPngRendering(false);
      });

    return () => {
      cancelled = true;
    };
  }, [pngModalOpen, data.settings, pngRows]);

  const openPngModal = () => {
    setPngScope(summary.activeLogins > 0 ? 'enabled_all' : 'all');
    setPngModalOpen(true);
  };

  const handleDownloadPng = () => {
    if (!pngPreview) return;
    const url = URL.createObjectURL(pngPreview.blob);
    const a = document.createElement('a');
    a.href = url;
    const today = new Date().toISOString().slice(0, 10);
    a.download = `ตารางรหัสครู-${today}.png`;
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    onNotify('ดาวน์โหลดภาพตารางรหัสครู (.png) แล้ว');
  };

  const handleCopyPngToClipboard = async () => {
    if (!pngPreview) return;
    try {
      if (typeof ClipboardItem === 'undefined' || !navigator.clipboard?.write) {
        throw new Error('unsupported');
      }
      await navigator.clipboard.write([
        new ClipboardItem({ 'image/png': pngPreview.blob }),
      ]);
      setCopiedPngImage(true);
      onNotify('คัดลอกภาพ PNG แล้ว — กดวาง (Ctrl+V) ใน LINE ได้เลย');
    } catch {
      onNotify('เบราว์เซอร์นี้ไม่รองรับการคัดลอกภาพโดยตรง กรุณากด “ดาวน์โหลดภาพ PNG” แทนครับ', 'error');
    }
  };

  const toggleRevealMemberPin = (memberId: string) => {
    setRevealedPinIds((prev) => ({
      ...prev,
      [memberId]: !(revealAllPins ? prev[memberId] !== false : Boolean(prev[memberId])),
    }));
  };

  const isMemberPinVisible = (memberId: string): boolean => {
    if (memberId in revealedPinIds) return Boolean(revealedPinIds[memberId]);
    return revealAllPins;
  };

  const handleCopySinglePin = async (memberId: string, pin: string) => {
    try {
      await navigator.clipboard.writeText(pin);
      setCopiedMemberPinId(memberId);
      window.setTimeout(() => {
        setCopiedMemberPinId((prev) => (prev === memberId ? null : prev));
      }, 1800);
      onNotify(`คัดลอกรหัส ${pin} แล้ว`);
    } catch {
      onNotify('ไม่สามารถคัดลอกได้', 'error');
    }
  };

  const handleQuickCopyLine = async (fullName: string, pin: string) => {
    try {
      await navigator.clipboard.writeText(buildLineInviteText(fullName, pin));
      onNotify(`คัดลอกข้อความส่ง LINE สำหรับ ${fullName} แล้ว`);
    } catch {
      onNotify('ไม่สามารถคัดลอกอัตโนมัติได้', 'error');
    }
  };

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

  const openNewMemberForm = () => {
    setEditingMemberId(null);
    setMemberName('');
    setMemberPosition('');
    setMemberOrgTier('staff');
    setMemberPhotoUrl('');
    setShowMemberForm(true);
  };

  const handleEditMember = (member: UnitMember) => {
    setEditingMemberId(member.id);
    setMemberName(member.fullName);
    setMemberPosition(member.position);
    setMemberOrgTier(inferAcademicOrgTier(member.position));
    setMemberPhotoUrl(member.photoUrl);
    setShowMemberForm(true);
    window.setTimeout(() => {
      memberFormRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }, 60);
  };

  const handleSelectOrgChartNode = (member: UnitMember, node: AcademicOrgNode) => {
    if (node.isPersisted) {
      handleEditMember(member);
      return;
    }
    // Unsynced template node: open pre-filled form so admin can customize & save to DB right away
    setEditingMemberId(null);
    setMemberName(node.fullName);
    const matchedTpl = OFFICIAL_ACADEMIC_ORG_TEMPLATES.find(
      (t) => normalizeThaiPersonName(t.fullName) === normalizeThaiPersonName(node.fullName),
    );
    setMemberPosition(matchedTpl ? templateToPositionText(matchedTpl) : member.position);
    setMemberOrgTier(node.tier);
    setMemberPhotoUrl(node.photoUrl);
    setShowMemberForm(true);
    window.setTimeout(() => {
      memberFormRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }, 60);
  };

  const handleSelectOrgTier = (tier: AcademicOrgTier) => {
    setMemberOrgTier(tier);
    setMemberPosition((prev) => applyTierToPosition(tier, prev));
  };

  const handleSyncOfficialOrgChart = async () => {
    if (!academicUnit) return;
    setSyncingOrgChart(true);
    try {
      const entries = OFFICIAL_ACADEMIC_ORG_TEMPLATES.map((tpl, idx) => {
        const matched = academicUnit.members.find(
          (m) => normalizeThaiPersonName(m.fullName) === normalizeThaiPersonName(tpl.fullName),
        );
        return {
          existingMemberId: matched?.id,
          fullName: tpl.fullName,
          position: templateToPositionText(tpl),
          photoUrl: tpl.defaultPhotoUrl,
          sortOrder: idx + 1,
        };
      });
      const res = await api.syncAcademicOrgChartMembers(academicUnit.id, entries);
      onDataChange(res.data);
      onNotify('นำเข้าบุคลากรตามผังองค์กรครบ 7 คนลงฐานข้อมูลเรียบร้อยแล้ว (แก้ไข/ลบ/สลับลำดับได้ทุกคน)');
    } catch (err) {
      onNotify(
        err instanceof Error ? err.message : 'นำเข้าข้อมูลผังองค์กรไม่สำเร็จ',
        'error',
      );
    } finally {
      setSyncingOrgChart(false);
    }
  };

  const handleMoveMember = async (index: number, direction: -1 | 1) => {
    if (!activeUnit || reorderingMembers) return;
    const targetIdx = index + direction;
    if (targetIdx < 0 || targetIdx >= activeUnit.members.length) return;
    const nextList = [...activeUnit.members];
    const [moved] = nextList.splice(index, 1);
    nextList.splice(targetIdx, 0, moved);
    setReorderingMembers(true);
    try {
      const res = await api.reorderUnitMembers(nextList.map((m) => m.id));
      onDataChange(res.data);
      onNotify('อัปเดตลำดับบุคลากรในผังองค์กรแล้ว');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'สลับลำดับไม่สำเร็จ', 'error');
    } finally {
      setReorderingMembers(false);
    }
  };

  const closeMemberForm = () => {
    setShowMemberForm(false);
    setEditingMemberId(null);
    setMemberName('');
    setMemberPosition('');
    setMemberOrgTier('staff');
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
      closeMemberForm();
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
      if (editingMemberId === member.id) closeMemberForm();
      onNotify('ลบบุคลากรเรียบร้อยแล้ว');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'ลบไม่สำเร็จ', 'error');
    }
  };

  const openNewTaskForm = () => {
    setEditingTaskId(null);
    setTaskTitle('');
    setTaskDesc('');
    setTaskDriveUrl('');
    setTaskIconUrl('');
    setTaskMemberId(
      section === 'academic' && activeUnit?.members[0]?.id ? activeUnit.members[0].id : '',
    );
    setShowTaskForm(true);
  };

  const handleEditTask = (task: UnitTask) => {
    setEditingTaskId(task.id);
    setTaskMemberId(task.memberId || '');
    setTaskTitle(task.title);
    setTaskDesc(task.description);
    setTaskDriveUrl(task.driveUrl);
    setTaskIconUrl(task.iconImageUrl);
    setShowTaskForm(true);
  };

  const closeTaskForm = () => {
    setShowTaskForm(false);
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
      closeTaskForm();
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
      if (editingTaskId === task.id) closeTaskForm();
      onNotify('ลบรายการงานเรียบร้อยแล้ว');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'ลบไม่สำเร็จ', 'error');
    }
  };

  // Teacher PIN modal handlers
  const openPinModal = (member: UnitMember) => {
    const existingPin = teacherPins[member.id] || '';
    setPinModalMember(member);
    setPinInput(existingPin);
    setSavedPinResult(existingPin ? { fullName: member.fullName, pin: existingPin } : null);
    setCopiedInvite(false);
  };

  const closePinModal = () => {
    setPinModalMember(null);
    setPinInput('');
    setSavedPinResult(null);
    setCopiedInvite(false);
  };

  const handleSaveTeacherPin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pinModalMember) return;
    const cleanPin = pinInput.trim();
    if (cleanPin.length < 4 || cleanPin.length > 24) {
      onNotify('รหัสผ่านครูต้องมี 4–24 ตัวอักษร', 'error');
      return;
    }
    setSavingPin(true);
    try {
      const res = await api.setTeacherPin(pinModalMember.id, cleanPin);
      onDataChange(res.data);
      const updatedMember = res.data.units
        .flatMap((u) => u.members)
        .find((m) => m.id === pinModalMember.id);
      if (updatedMember) setPinModalMember(updatedMember);
      setSavedPinResult({ fullName: pinModalMember.fullName, pin: cleanPin });
      setRevealedPinIds((prev) => ({ ...prev, [pinModalMember.id]: true }));
      setCopiedInvite(false);
      onNotify(`บันทึกรหัสผ่านให้ ${pinModalMember.fullName} เรียบร้อยแล้ว`);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'ตั้งรหัสผ่านครูไม่สำเร็จ', 'error');
    } finally {
      setSavingPin(false);
    }
  };

  const handleDisableTeacherPin = async () => {
    if (!pinModalMember) return;
    if (
      !window.confirm(
        `ต้องการปิดสิทธิ์เข้าสู่ระบบของ “${pinModalMember.fullName}” ใช่หรือไม่? (ข้อมูลงานและรายชื่อยังคงอยู่ครบถ้วน)`,
      )
    ) {
      return;
    }
    setDisablingPin(true);
    try {
      const res = await api.disableTeacherLogin(pinModalMember.id);
      onDataChange(res.data);
      closePinModal();
      onNotify(`ปิดรหัสครูของ ${pinModalMember.fullName} แล้ว`);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'ปิดสิทธิ์เข้าสู่ระบบไม่สำเร็จ', 'error');
    } finally {
      setDisablingPin(false);
    }
  };

  const handleCopyInvite = async () => {
    if (!savedPinResult) return;
    const text = buildLineInviteText(savedPinResult.fullName, savedPinResult.pin);
    try {
      await navigator.clipboard.writeText(text);
      setCopiedInvite(true);
      onNotify('คัดลอกข้อความสำหรับส่ง LINE แล้ว');
    } catch {
      onNotify('ไม่สามารถคัดลอกอัตโนมัติได้ กรุณาลากคลุมคัดลอกจากกล่องข้อความ', 'error');
    }
  };

  const memberNameMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const m of activeUnit?.members || []) {
      map.set(m.id, m.fullName);
    }
    return map;
  }, [activeUnit]);

  const legacyWithoutSavedPinCount = useMemo(
    () =>
      data.units
        .flatMap((u) => u.members)
        .filter((m) => m.hasLogin && !teacherPins[m.id]).length,
    [data.units, teacherPins],
  );

  return (
    <div className="space-y-5">
      {/* Compact Top Summary & Quick Export PNG Action */}
      <div className="flex flex-col justify-between gap-3 rounded-2xl border border-[#dce3ec] bg-white p-4 lg:flex-row lg:items-center">
        <div>
          <p className="text-[15.5px] font-semibold text-[#1b1b1b]">
            จัดการรายชื่อบุคลากรและรหัสเข้าสู่ระบบของครู
          </p>
          <p className="mt-0.5 text-[13px] text-[#64748b]">
            รหัสครูที่ตั้งไว้จะถูกเก็บไว้ให้ผู้ดูแลระบบกดดูได้ตลอด (บุคคลภายนอกและครูคนอื่นมองไม่เห็น) และสร้างเป็นภาพตาราง PNG ส่งเข้ากลุ่ม LINE ได้ทันที
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-[13px]">
          <span className="rounded-xl border border-[#dce3ec] bg-[#f8fafc] px-3 py-1.5 font-medium text-[#1b1b1b]">
            บุคลากร {summary.totalMembers} คน
          </span>
          <span className="rounded-xl border border-[#A7F3D0] bg-[#ECFDF5] px-3 py-1.5 font-semibold text-[#047857]">
            เปิดรหัสครูแล้ว {summary.activeLogins} คน
          </span>
          {summary.savedPinCount > 0 && (
            <button
              type="button"
              onClick={() => {
                const next = !revealAllPins;
                setRevealAllPins(next);
                setRevealedPinIds({});
              }}
              className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-xl border border-[#cbd5e1] bg-white px-3 text-[13px] font-medium text-[#1b1b1b] transition-colors hover:bg-[#f8fafc]"
            >
              {revealAllPins ? <EyeOff className="h-4 w-4 text-[#0058e0]" /> : <Eye className="h-4 w-4 text-[#0058e0]" />}
              <span>{revealAllPins ? 'ซ่อนรหัสทั้งหมด' : 'แสดงรหัสทั้งหมด'}</span>
            </button>
          )}
          <button
            type="button"
            onClick={openPngModal}
            className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-xl bg-[#0f6741] px-3.5 text-[13.5px] font-semibold text-white shadow-2xs transition-colors hover:bg-[#0b5233]"
          >
            <ImageDown className="h-4 w-4" />
            <span>สร้างภาพตารางรหัสครู (PNG)</span>
          </button>
        </div>
      </div>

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
          <span>กลุ่มบริหารงานวิชาการ</span>
          <span
            className={`rounded-full px-2 py-0.5 text-[11.5px] font-semibold ${
              section === 'academic'
                ? 'bg-white/20 text-white'
                : 'bg-[#f1f5f9] text-[#475569]'
            }`}
          >
            {academicUnit?.members.length ?? 0} คน
          </span>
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
          <span>ทั้ง 8 กลุ่มสาระการเรียนรู้</span>
          <span
            className={`rounded-full px-2 py-0.5 text-[11.5px] font-semibold ${
              section === 'subjects'
                ? 'bg-white/20 text-white'
                : 'bg-[#f1f5f9] text-[#475569]'
            }`}
          >
            {summary.subjectMembers} คน
          </span>
        </button>
      </div>

      {/* 8 Subject Groups Selector Pills */}
      {section === 'subjects' && (
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
          {subjectGroups.map((group) => {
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
                    className="h-9 w-9 shrink-0 object-contain"
                  />
                ) : (
                  <SubjectGroupIcon groupId={group.id} className="h-9 w-9" />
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

      {/* Active Unit Clean Workspace */}
      {activeUnit && (
        <div className="overflow-hidden rounded-2xl border border-[#dce3ec] bg-white shadow-2xs">
          {/* Unit Header Bar */}
          <div className="flex flex-col justify-between gap-3 border-b border-[#E6EDF7] p-4 sm:flex-row sm:items-center">
            <div className="flex items-center gap-3">
              {activeUnit.iconImageUrl ? (
                <img
                  src={activeUnit.iconImageUrl}
                  alt={activeUnit.name}
                  className="h-11 w-11 shrink-0 object-contain"
                />
              ) : (
                <div
                  style={{ backgroundColor: activeUnit.color || '#0058e0' }}
                  className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-white"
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
              <span>{editingUnitMeta ? 'ปิดตั้งค่ากลุ่ม' : 'ตั้งค่าชื่อ / สี / ไอคอนกลุ่ม'}</span>
            </button>
          </div>

          {/* Collapsible Unit Metadata Editor */}
          {editingUnitMeta && (
            <form
              onSubmit={handleSaveUnitMeta}
              className="space-y-4 border-b border-[#E6EDF7] bg-[#f8fafc] p-5"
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

          {/* Clean Inner Sub-Tabs: Members & Teacher PINs | Unit Tasks */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E6EDF7] bg-[#f8fafc] px-4 py-2.5">
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setInnerView('members')}
                className={`inline-flex cursor-pointer items-center gap-1.5 rounded-xl px-3.5 py-2 text-[13.5px] font-semibold transition-colors ${
                  innerView === 'members'
                    ? 'bg-white text-[#0058e0] shadow-2xs ring-1 ring-[#dce3ec]'
                    : 'text-[#64748b] hover:text-[#1b1b1b]'
                }`}
              >
                <Users className="h-4 w-4" />
                <span>บุคลากรและรหัสครู ({activeUnit.members.length})</span>
              </button>
              <button
                type="button"
                onClick={() => setInnerView('tasks')}
                className={`inline-flex cursor-pointer items-center gap-1.5 rounded-xl px-3.5 py-2 text-[13.5px] font-semibold transition-colors ${
                  innerView === 'tasks'
                    ? 'bg-white text-[#0058e0] shadow-2xs ring-1 ring-[#dce3ec]'
                    : 'text-[#64748b] hover:text-[#1b1b1b]'
                }`}
              >
                <Briefcase className="h-4 w-4" />
                <span>รายการงานทั้งหมด ({activeUnit.tasks.length})</span>
              </button>
            </div>

            {innerView === 'members' ? (
              <button
                type="button"
                onClick={() => (showMemberForm && !editingMemberId ? closeMemberForm() : openNewMemberForm())}
                className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-xl bg-[#0058e0] px-3.5 text-[13.5px] font-medium text-white transition-colors hover:bg-[#0044b3]"
              >
                <UserPlus className="h-4 w-4" />
                <span>เพิ่มบุคลากร</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => (showTaskForm && !editingTaskId ? closeTaskForm() : openNewTaskForm())}
                className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-xl bg-[#0058e0] px-3.5 text-[13.5px] font-medium text-white transition-colors hover:bg-[#0044b3]"
              >
                <Plus className="h-4 w-4" />
                <span>เพิ่มรายการงาน</span>
              </button>
            )}
          </div>

          {/* INNER VIEW 1: MEMBERS & TEACHER PIN MANAGER */}
          {innerView === 'members' && (
            <div className="space-y-4 p-5">
              {/* Interactive Live Org Chart Editor Preview (Academic Affairs Section Only) */}
              {section === 'academic' && activeUnit && (
                <div className="overflow-hidden rounded-2xl border border-[#cde0f5] bg-[#f8fbff]">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#dce9f7] bg-white px-4 py-3">
                    <div className="flex items-center gap-2">
                      <Network className="h-4 w-4 text-[#0058e0]" />
                      <span className="text-[14px] font-semibold text-[#0f294a]">
                        ตัวอย่างผังองค์กรกลุ่มบริหารงานวิชาการ (คลิกที่รูปหรือชื่อเพื่อแก้ไข)
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      {missingOfficialMembers.length > 0 && (
                        <button
                          type="button"
                          onClick={handleSyncOfficialOrgChart}
                          disabled={syncingOrgChart}
                          className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg bg-[#0058e0] px-3 text-[12.5px] font-semibold text-white transition-colors hover:bg-[#0044b3] disabled:opacity-60"
                        >
                          {syncingOrgChart ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <RefreshCw className="h-3.5 w-3.5" />
                          )}
                          <span>
                            {syncingOrgChart
                              ? 'กำลังนำเข้า...'
                              : `นำเข้าผังครบ 7 คนลงฐานข้อมูล (+${missingOfficialMembers.length})`}
                          </span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setShowOrgPreview((prev) => !prev)}
                        className="inline-flex h-8 cursor-pointer items-center gap-1 rounded-lg border border-[#cbd5e1] bg-white px-2.5 text-[12.5px] font-medium text-[#334155] hover:bg-[#f1f5f9]"
                      >
                        {showOrgPreview ? 'ซ่อนผังตัวอย่าง' : 'แสดงผังตัวอย่าง'}
                      </button>
                    </div>
                  </div>

                  {isAcademicLegacyUnseeded && missingOfficialMembers.length > 0 && (
                    <div className="border-b border-[#fde68a] bg-[#fffbeb] px-4 py-2.5 text-[12.5px] text-[#92400e]">
                      บุคลากรต้นแบบที่ยังไม่บันทึกในฐานข้อมูล ({missingOfficialMembers.length} ท่าน):{' '}
                      <strong>
                        {missingOfficialMembers.map((m) => m.fullName).join(', ')}
                      </strong>{' '}
                      — กดปุ่ม <strong>“นำเข้าผังครบ 7 คนลงฐานข้อมูล”</strong> ด้านบน 1 ครั้งเพื่อให้แก้ไขชื่อ รูป ตำแหน่ง ลำดับ หรือตั้งรหัสครูได้ครบทุกคน
                    </div>
                  )}

                  {showOrgPreview && (
                    <div className="p-3 sm:p-4">
                      <AcademicOrgChart
                        academicUnit={activeUnit}
                        schoolLogoUrl={data.settings.logoUrl}
                        resolveMediaUrl={(u) => u || ''}
                        variant="full"
                        editableHint
                        onSelectMember={handleSelectOrgChartNode}
                      />
                    </div>
                  )}
                </div>
              )}

              {/* Collapsible Add/Edit Member Form */}
              {showMemberForm && (
                <form
                  ref={memberFormRef}
                  onSubmit={handleSaveMember}
                  className="space-y-4 rounded-2xl border border-[#0058e0]/30 bg-[#f8fafc] p-5"
                >
                  <div className="flex items-center justify-between border-b border-[#dce3ec] pb-2.5">
                    <h3 className="flex items-center gap-2 text-[15.5px] font-semibold text-[#0058e0]">
                      <UserPlus className="h-4 w-4" />
                      <span>
                        {editingMemberId
                          ? 'แก้ไขข้อมูลบุคลากร'
                          : section === 'academic'
                            ? 'เพิ่มบุคลากรในผังกลุ่มบริหารงานวิชาการ'
                            : `เพิ่มบุคลากรใน${activeUnit.shortName}`}
                      </span>
                    </h3>
                    <button
                      type="button"
                      onClick={closeMemberForm}
                      aria-label="ปิดแบบฟอร์ม"
                      className="cursor-pointer rounded-lg p-1 text-[#64748b] hover:bg-white hover:text-[#1b1b1b]"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>

                  <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
                    <div className="space-y-4 lg:col-span-6">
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
                    </div>

                    <div className="space-y-3 lg:col-span-6">
                      {section === 'academic' && (
                        <div>
                          <label className="mb-1.5 block text-[13.5px] font-medium text-[#1b1b1b]">
                            ระดับตำแหน่งในผังองค์กร
                          </label>
                          <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                            {ACADEMIC_ORG_TIER_ORDER.map((tier) => {
                              const meta = ACADEMIC_ORG_TIER_META[tier];
                              const active = memberOrgTier === tier;
                              return (
                                <button
                                  key={tier}
                                  type="button"
                                  onClick={() => handleSelectOrgTier(tier)}
                                  className={`cursor-pointer rounded-lg border px-2.5 py-2 text-left text-[12.5px] font-medium transition-colors ${
                                    active
                                      ? 'border-[#0058e0] bg-[#e6f2ff] text-[#0058e0] ring-1 ring-[#0058e0]'
                                      : 'border-[#cbd5e1] bg-white text-[#334155] hover:bg-[#f1f5f9]'
                                  }`}
                                >
                                  {meta.label}
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      )}

                      <div>
                        <label className="mb-1.5 block text-[13.5px] font-medium text-[#1b1b1b]">
                          {section === 'academic' && memberOrgTier !== 'staff'
                            ? 'ชื่อตำแหน่งที่แสดงใต้ชื่อในผังองค์กร'
                            : 'ตำแหน่ง / หน้าที่ดูแล (พิมพ์แยกบรรทัดเป็นหัวข้อ • ได้)'}
                        </label>
                        <textarea
                          rows={section === 'academic' ? 4 : 5}
                          value={memberPosition}
                          onChange={(e) => {
                            const val = e.target.value;
                            setMemberPosition(val);
                            if (section === 'academic') {
                              setMemberOrgTier(inferAcademicOrgTier(val));
                            }
                          }}
                          placeholder={
                            section === 'academic'
                              ? memberOrgTier !== 'staff'
                                ? ACADEMIC_ORG_TIER_META[memberOrgTier].defaultPosition
                                : 'งานทะเบียน\nงานตรวจสอบวุฒิการศึกษา\nงานประเมินสมรรถนะสำคัญของผู้เรียน'
                              : 'หัวหน้ากลุ่มสาระฯ\nครูประจำวิชา'
                          }
                          className="w-full rounded-xl border border-[#cbd5e1] bg-white p-3 text-[14px] leading-relaxed focus:border-[#0058e0] focus:outline-none"
                        />
                        <p className="mt-1 text-[12px] text-[#64748b]">
                          {section === 'academic' && memberOrgTier !== 'staff'
                            ? 'ระบุชื่อตำแหน่งผู้บริหาร/หัวหน้ากลุ่ม เพื่อให้จัดวางบนแกนลำดับชั้นด้านบนของผังองค์กร'
                            : 'กด Enter ขึ้นบรรทัดใหม่ทีละข้อ ระบบจะแสดงเป็นหัวข้อจุด (•) ในผังองค์กรให้อัตโนมัติ'}
                        </p>
                      </div>
                    </div>
                  </div>

                  <div className="flex justify-end gap-2 pt-1">
                    <button
                      type="button"
                      onClick={closeMemberForm}
                      className="h-10 cursor-pointer rounded-xl border border-[#cbd5e1] bg-white px-4 text-[14px] font-medium text-[#1b1b1b] hover:bg-[#f1f5f9]"
                    >
                      ยกเลิก
                    </button>
                    <button
                      type="submit"
                      disabled={savingMember}
                      className="h-10 cursor-pointer rounded-xl bg-[#0058e0] px-5 text-[14px] font-medium text-white transition-colors hover:bg-[#0044b3] disabled:opacity-60"
                    >
                      {savingMember
                        ? 'กำลังบันทึก...'
                        : editingMemberId
                          ? 'บันทึกการแก้ไข'
                          : 'เพิ่มบุคลากร'}
                    </button>
                  </div>
                </form>
              )}

              {/* Clean Members List with Viewable Saved PINs */}
              {activeUnit.members.length > 0 ? (
                <div className="space-y-3">
                  {activeUnit.members.map((member, memberIndex) => {
                    const savedPin = teacherPins[member.id] || '';
                    const pinVisible = isMemberPinVisible(member.id);
                    const isCopied = copiedMemberPinId === member.id;
                    const memberTier = inferAcademicOrgTier(member.position);
                    const tierMeta = ACADEMIC_ORG_TIER_META[memberTier];

                    return (
                      <div
                        key={member.id}
                        className="flex flex-col justify-between gap-3 rounded-xl border border-[#dce3ec] bg-[#f8fafc] p-4 sm:flex-row sm:items-center"
                      >
                        <div className="flex min-w-0 items-start gap-3.5">
                          <div className="h-14 w-14 shrink-0 overflow-hidden rounded-full border border-[#cbd5e1] bg-white">
                            {member.photoUrl ? (
                              <img
                                src={member.photoUrl}
                                alt={member.fullName}
                                referrerPolicy="no-referrer"
                                className={`h-full w-full object-cover object-center ${
                                  member.photoUrl.startsWith('/assets/org/')
                                    ? 'scale-[1.12]'
                                    : ''
                                }`}
                              />
                            ) : (
                              <div className="flex h-full w-full items-center justify-center text-[#94a3b8]">
                                <User className="h-7 w-7" />
                              </div>
                            )}
                          </div>
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <p className="text-[15px] font-semibold text-[#1b1b1b]">
                                {member.fullName}
                              </p>
                              {section === 'academic' && (
                                <span
                                  className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-semibold ${tierMeta.badgeClass}`}
                                >
                                  {tierMeta.shortLabel}
                                </span>
                              )}
                              {member.hasLogin ? (
                                <span className="inline-flex items-center gap-1 rounded-full border border-[#A7F3D0] bg-[#ECFDF5] px-2.5 py-0.5 text-[11.5px] font-semibold text-[#047857]">
                                  <ShieldCheck className="h-3.5 w-3.5" />
                                  <span>มีรหัสครูแล้ว</span>
                                </span>
                              ) : (
                                <span className="inline-flex items-center gap-1 rounded-full border border-[#dce3ec] bg-white px-2.5 py-0.5 text-[11.5px] font-medium text-[#64748b]">
                                  ยังไม่ตั้งรหัส
                                </span>
                              )}
                            </div>

                            {/* Inline Viewable PIN Pill (Admin Only) */}
                            {savedPin ? (
                              <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                                <span className="inline-flex items-center gap-1.5 rounded-lg border border-[#93C5FD] bg-[#EFF6FF] px-2.5 py-1 text-[12.5px] font-medium text-[#1E3A8A]">
                                  <span>รหัส:</span>
                                  <code className="font-mono text-[13.5px] font-bold tracking-wider text-[#0044b3]">
                                    {pinVisible ? savedPin : '••••••'}
                                  </code>
                                </span>
                                <button
                                  type="button"
                                  onClick={() => toggleRevealMemberPin(member.id)}
                                  title={pinVisible ? 'ซ่อนรหัส' : 'กดดูรหัส'}
                                  className="inline-flex h-7 cursor-pointer items-center gap-1 rounded-lg border border-[#cbd5e1] bg-white px-2 text-[12px] font-medium text-[#334155] hover:bg-[#e6f2ff] hover:text-[#0058e0]"
                                >
                                  {pinVisible ? (
                                    <>
                                      <EyeOff className="h-3.5 w-3.5" />
                                      <span>ซ่อน</span>
                                    </>
                                  ) : (
                                    <>
                                      <Eye className="h-3.5 w-3.5" />
                                      <span>ดูรหัส</span>
                                    </>
                                  )}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleCopySinglePin(member.id, savedPin)}
                                  title="คัดลอกรหัส"
                                  className="inline-flex h-7 cursor-pointer items-center gap-1 rounded-lg border border-[#cbd5e1] bg-white px-2 text-[12px] font-medium text-[#334155] hover:bg-[#e6f2ff] hover:text-[#0058e0]"
                                >
                                  {isCopied ? (
                                    <>
                                      <Check className="h-3.5 w-3.5 text-[#047857]" />
                                      <span className="text-[#047857]">คัดลอกแล้ว</span>
                                    </>
                                  ) : (
                                    <>
                                      <Copy className="h-3.5 w-3.5" />
                                      <span>คัดลอก</span>
                                    </>
                                  )}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleQuickCopyLine(member.fullName, savedPin)}
                                  title="คัดลอกข้อความวิธีเข้าใช้งานพร้อมรหัสส่ง LINE"
                                  className="inline-flex h-7 cursor-pointer items-center gap-1 rounded-lg border border-[#A7F3D0] bg-[#ECFDF5] px-2 text-[12px] font-medium text-[#047857] hover:bg-[#D1FAE5]"
                                >
                                  <MessageSquareText className="h-3.5 w-3.5" />
                                  <span>คัดลอกส่ง LINE</span>
                                </button>
                              </div>
                            ) : member.hasLogin ? (
                              <p className="mt-1 inline-block rounded-lg border border-[#FDE68A] bg-[#FFFBEB] px-2.5 py-0.5 text-[12px] text-[#92400E]">
                                รหัสเดิม (ตั้งก่อนอัปเดต) — กด “เปลี่ยนรหัสครู” 1 ครั้งเพื่อบันทึกไว้ดูได้ตลอดและออกตาราง PNG
                              </p>
                            ) : null}

                            {member.position ? (
                              member.position.includes('\n') ? (
                                <ul className="mt-1.5 space-y-0.5 text-[12.5px] text-[#0058e0]">
                                  {member.position
                                    .split(/\r?\n/)
                                    .map((line) => line.replace(/^[•\-*\s]+/, '').trim())
                                    .filter(Boolean)
                                    .map((line, i) => (
                                      <li key={i} className="flex items-start gap-1.5">
                                        <span className="mt-[6px] h-1.5 w-1.5 shrink-0 rounded-full bg-[#1b1b1b]" />
                                        <span className="leading-snug">{line}</span>
                                      </li>
                                    ))}
                                </ul>
                              ) : (
                                <p className="mt-1 text-[13px] text-[#0058e0]">{member.position}</p>
                              )
                            ) : (
                              <p className="mt-1 text-[12.5px] text-[#64748b]">ไม่ได้ระบุตำแหน่ง</p>
                            )}

                            <p className="mt-1 text-[12px] text-[#64748b]">
                              รับผิดชอบ {member.tasks.length} งาน
                            </p>
                          </div>
                        </div>

                        <div className="flex shrink-0 flex-wrap items-center gap-2">
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => handleMoveMember(memberIndex, -1)}
                              disabled={memberIndex === 0 || reorderingMembers}
                              aria-label={`เลื่อน ${member.fullName} ขึ้น`}
                              title="เลื่อนขึ้น"
                              className="inline-flex h-9 w-8 cursor-pointer items-center justify-center rounded-xl border border-[#cbd5e1] bg-white text-[#475569] hover:bg-[#e6f2ff] hover:text-[#0058e0] disabled:cursor-not-allowed disabled:opacity-40"
                            >
                              <ArrowUp className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleMoveMember(memberIndex, 1)}
                              disabled={
                                memberIndex === activeUnit.members.length - 1 || reorderingMembers
                              }
                              aria-label={`เลื่อน ${member.fullName} ลง`}
                              title="เลื่อนลง"
                              className="inline-flex h-9 w-8 cursor-pointer items-center justify-center rounded-xl border border-[#cbd5e1] bg-white text-[#475569] hover:bg-[#e6f2ff] hover:text-[#0058e0] disabled:cursor-not-allowed disabled:opacity-40"
                            >
                              <ArrowDown className="h-3.5 w-3.5" />
                            </button>
                          </div>
                          <button
                            type="button"
                            onClick={() => openPinModal(member)}
                            className={`inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-xl border px-3 text-[13px] font-semibold transition-colors ${
                              member.hasLogin
                                ? 'border-[#A7F3D0] bg-white text-[#047857] hover:bg-[#ECFDF5]'
                                : 'border-[#0058e0] bg-[#e6f2ff] text-[#0058e0] hover:bg-[#0058e0] hover:text-white'
                            }`}
                          >
                            <KeyRound className="h-3.5 w-3.5" />
                            <span>{member.hasLogin ? 'ดู / เปลี่ยนรหัสครู' : 'ตั้งรหัสครู'}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleEditMember(member)}
                            title="แก้ไขข้อมูล"
                            className="inline-flex h-9 cursor-pointer items-center gap-1 rounded-xl border border-[#cbd5e1] bg-white px-2.5 text-[13px] font-medium text-[#1b1b1b] hover:bg-[#e6f2ff] hover:text-[#0058e0]"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                            <span>แก้ไข</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteMember(member)}
                            title="ลบบุคลากร"
                            className="inline-flex h-9 cursor-pointer items-center rounded-xl border border-[#FECACA] bg-white px-2.5 text-[#B91C1C] hover:bg-[#FEF2F2]"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="rounded-xl border border-dashed border-[#cbd5e1] bg-[#f8fafc] px-4 py-10 text-center">
                  <p className="text-[14px] font-medium text-[#334155]">
                    ยังไม่มีรายชื่อบุคลากรในกลุ่มนี้
                  </p>
                  <button
                    type="button"
                    onClick={openNewMemberForm}
                    className="mt-3 inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-xl bg-[#0058e0] px-4 text-[13.5px] font-medium text-white hover:bg-[#0044b3]"
                  >
                    <UserPlus className="h-4 w-4" />
                    <span>เพิ่มบุคลากรคนแรก</span>
                  </button>
                </div>
              )}
            </div>
          )}

          {/* INNER VIEW 2: TASKS IN THIS UNIT */}
          {innerView === 'tasks' && (
            <div className="space-y-4 p-5">
              <div className="rounded-xl border border-[#e2e8f0] bg-[#f8fafc] px-4 py-2.5 text-[13px] text-[#475569]">
                คุณครูที่เปิดรหัสแล้วสามารถเข้ามาเพิ่ม/แก้ไขงานของตนเองได้โดยตรง หรือผู้ดูแลระบบจะช่วยเพิ่ม/แก้ไขให้จากหน้านี้ก็ได้เช่นกัน
              </div>

              {showTaskForm && (
                <form
                  onSubmit={handleSaveTask}
                  className="space-y-4 rounded-2xl border border-[#0058e0]/30 bg-[#f8fafc] p-5"
                >
                  <div className="flex items-center justify-between border-b border-[#dce3ec] pb-2.5">
                    <h3 className="flex items-center gap-2 text-[15.5px] font-semibold text-[#0058e0]">
                      <Plus className="h-4 w-4" />
                      <span>{editingTaskId ? 'แก้ไขรายการงาน' : 'เพิ่มรายการงาน'}</span>
                    </h3>
                    <button
                      type="button"
                      onClick={closeTaskForm}
                      className="cursor-pointer rounded-lg p-1 text-[#64748b] hover:bg-white hover:text-[#1b1b1b]"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>

                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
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
                  </div>

                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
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
                  </div>

                  <ImageUploadField
                    label="รูปไอคอน / ภาพประกอบงาน (ถ้ามี)"
                    value={taskIconUrl}
                    onChange={setTaskIconUrl}
                    folder="task-icons"
                    shape="square"
                  />

                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={closeTaskForm}
                      className="h-10 cursor-pointer rounded-xl border border-[#cbd5e1] bg-white px-4 text-[14px] font-medium text-[#1b1b1b] hover:bg-[#f1f5f9]"
                    >
                      ยกเลิก
                    </button>
                    <button
                      type="submit"
                      disabled={savingTask}
                      className="h-10 cursor-pointer rounded-xl bg-[#0058e0] px-5 text-[14px] font-medium text-white transition-colors hover:bg-[#0044b3] disabled:opacity-60"
                    >
                      {savingTask
                        ? 'กำลังบันทึก...'
                        : editingTaskId
                          ? 'บันทึกการแก้ไขงาน'
                          : 'เพิ่มรายการงาน'}
                    </button>
                  </div>
                </form>
              )}

              {activeUnit.tasks.length > 0 ? (
                <div className="space-y-2.5">
                  {activeUnit.tasks.map((task) => {
                    const ownerName = task.memberId ? memberNameMap.get(task.memberId) : null;
                    return (
                      <div
                        key={task.id}
                        className="flex items-start justify-between gap-3 rounded-xl border border-[#dce3ec] bg-[#f8fafc] p-3.5"
                      >
                        <div className="flex min-w-0 items-start gap-3">
                          {task.iconImageUrl ? (
                            <img
                              src={task.iconImageUrl}
                              alt={task.title}
                              className="h-10 w-10 shrink-0 object-contain"
                            />
                          ) : (
                            <PortalIcon variant="task-doc" className="h-10 w-10 shrink-0" />
                          )}
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <p className="text-[14.5px] font-semibold text-[#1b1b1b]">
                                {task.title}
                              </p>
                              <span className="rounded-md bg-[#e6f2ff] px-2 py-0.5 text-[11.5px] font-medium text-[#0058e0]">
                                {ownerName ? `ผู้ดูแล: ${ownerName}` : 'งานรวมของกลุ่ม'}
                              </span>
                            </div>
                            {task.description && (
                              <p className="mt-0.5 text-[13px] text-[#64748b]">{task.description}</p>
                            )}
                            {task.driveUrl && (
                              <a
                                href={task.driveUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="mt-1 inline-flex items-center gap-1 text-[12px] font-medium text-[#0058e0] hover:underline"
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
                <div className="rounded-xl border border-dashed border-[#cbd5e1] bg-[#f8fafc] px-4 py-10 text-center">
                  <p className="text-[14px] font-medium text-[#334155]">
                    ยังไม่มีรายการงานในกลุ่มนี้
                  </p>
                  <button
                    type="button"
                    onClick={openNewTaskForm}
                    className="mt-3 inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-xl bg-[#0058e0] px-4 text-[13.5px] font-medium text-white hover:bg-[#0044b3]"
                  >
                    <Plus className="h-4 w-4" />
                    <span>เพิ่มรายการงาน</span>
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* Teacher PIN View / Setup / Reset Modal */}
      {pinModalMember && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-[1px]"
          role="dialog"
          aria-modal="true"
          onClick={(e) => {
            if (e.target === e.currentTarget) closePinModal();
          }}
        >
          <div className="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-2xl border border-[#dce3ec] bg-white shadow-2xl">
            <div className="flex items-center justify-between bg-[#0058e0] px-5 py-4 text-white">
              <div className="flex items-center gap-2.5">
                <KeyRound className="h-5 w-5" />
                <div>
                  <h3 className="text-[16px] font-bold">
                    {pinModalMember.hasLogin ? 'ดู / เปลี่ยนรหัสผ่านครู' : 'ตั้งรหัสผ่านสำหรับครู'}
                  </h3>
                  <p className="text-[12.5px] text-white/90">{pinModalMember.fullName}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={closePinModal}
                aria-label="ปิดหน้าต่าง"
                className="cursor-pointer rounded-lg p-1 text-white/90 hover:bg-white/20 hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="space-y-4 p-5">
              {/* Current Saved PIN Highlight Box */}
              {teacherPins[pinModalMember.id] ? (
                <div className="flex items-center justify-between gap-3 rounded-xl border border-[#93C5FD] bg-[#EFF6FF] p-3.5">
                  <div>
                    <p className="text-[12px] font-medium text-[#1E3A8A]">รหัสผ่านปัจจุบันที่บันทึกไว้</p>
                    <p className="mt-0.5 font-mono text-[22px] font-bold tracking-widest text-[#0044b3]">
                      {teacherPins[pinModalMember.id]}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      handleCopySinglePin(pinModalMember.id, teacherPins[pinModalMember.id])
                    }
                    className="inline-flex h-9 shrink-0 cursor-pointer items-center gap-1.5 rounded-xl bg-[#0058e0] px-3 text-[13px] font-medium text-white hover:bg-[#0044b3]"
                  >
                    <Copy className="h-3.5 w-3.5" />
                    <span>คัดลอกรหัส</span>
                  </button>
                </div>
              ) : pinModalMember.hasLogin ? (
                <div className="rounded-xl border border-[#FDE68A] bg-[#FFFBEB] p-3 text-[12.5px] leading-relaxed text-[#92400E]">
                  รหัสของครูท่านนี้ตั้งไว้ก่อนอัปเดตระบบ จึงยังไม่ถูกเก็บในตารางดูรหัส — ตั้งรหัสใหม่ด้านล่าง 1 ครั้ง ระบบจะบันทึกไว้ให้กดดูและออกตาราง PNG ได้ตลอดครับ
                </div>
              ) : null}

              <form onSubmit={handleSaveTeacherPin} className="space-y-3.5">
                <div>
                  <label className="mb-1.5 block text-[13.5px] font-medium text-[#1b1b1b]">
                    {pinModalMember.hasLogin
                      ? 'ตั้งรหัสผ่านใหม่ (4–24 ตัวอักษร)'
                      : 'รหัสผ่านครู (4–24 ตัวอักษร ตั้งง่าย ๆ เช่น เลข 4–6 หลัก)'}
                  </label>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      required
                      minLength={4}
                      maxLength={24}
                      value={pinInput}
                      onChange={(e) => setPinInput(e.target.value)}
                      placeholder="เช่น 2569 หรือ 482915"
                      className="h-10 flex-1 rounded-xl border border-[#cbd5e1] bg-[#f8fafc] px-3.5 font-mono text-[15px] text-[#1b1b1b] focus:border-[#0058e0] focus:bg-white focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => setPinInput(generateSixDigitPin())}
                      className="inline-flex h-10 shrink-0 cursor-pointer items-center gap-1.5 rounded-xl border border-[#cbd5e1] bg-white px-3 text-[13px] font-medium text-[#1b1b1b] hover:bg-[#f8fafc]"
                    >
                      <Dices className="h-4 w-4 text-[#0058e0]" />
                      <span>สุ่ม 6 หลัก</span>
                    </button>
                  </div>
                  <p className="mt-1 text-[12px] text-[#64748b]">
                    ระบบจะเก็บรหัสนี้ไว้ในส่วนผู้ดูแลระบบ กดดูย้อนหลังหรือออกภาพตาราง PNG ได้ทุกเมื่อ
                  </p>
                </div>

                <button
                  type="submit"
                  disabled={savingPin}
                  className="h-10 w-full cursor-pointer rounded-xl bg-[#0058e0] px-4 text-[14.5px] font-medium text-white transition-colors hover:bg-[#0044b3] disabled:opacity-60"
                >
                  {savingPin ? 'กำลังบันทึกรหัสผ่าน...' : 'บันทึกรหัสผ่านครู'}
                </button>
              </form>

              {savedPinResult && (
                <div className="space-y-2.5 rounded-xl border border-[#A7F3D0] bg-[#ECFDF5] p-3.5">
                  <p className="text-[13.5px] font-semibold text-[#047857]">
                    ข้อความพร้อมส่งให้คุณครูใน LINE:
                  </p>
                  <pre className="overflow-x-auto rounded-lg border border-[#A7F3D0] bg-white p-2.5 font-sans text-[12.5px] leading-relaxed whitespace-pre-wrap text-[#1b1b1b]">
                    {buildLineInviteText(savedPinResult.fullName, savedPinResult.pin)}
                  </pre>
                  <button
                    type="button"
                    onClick={handleCopyInvite}
                    className="inline-flex h-9 w-full cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-[#047857] px-3 text-[13.5px] font-medium text-white hover:bg-[#065f46]"
                  >
                    {copiedInvite ? (
                      <>
                        <Check className="h-4 w-4" />
                        <span>คัดลอกข้อความแล้ว!</span>
                      </>
                    ) : (
                      <>
                        <Copy className="h-4 w-4" />
                        <span>คัดลอกข้อความส่ง LINE ให้ครู</span>
                      </>
                    )}
                  </button>
                </div>
              )}

              {pinModalMember.hasLogin && (
                <div className="border-t border-[#E6EDF7] pt-3">
                  <button
                    type="button"
                    disabled={disablingPin}
                    onClick={handleDisableTeacherPin}
                    className="inline-flex h-9 w-full cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-[#FECACA] bg-white px-3 text-[13px] font-medium text-[#B91C1C] hover:bg-[#FEF2F2] disabled:opacity-60"
                  >
                    <ShieldOff className="h-4 w-4" />
                    <span>
                      {disablingPin ? 'กำลังปิดสิทธิ์...' : 'ปิดสิทธิ์เข้าสู่ระบบของครูคนนี้'}
                    </span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Teacher PIN Table PNG Generator & Preview Modal */}
      {pngModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-[1px]"
          role="dialog"
          aria-modal="true"
          aria-labelledby="png-export-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) setPngModalOpen(false);
          }}
        >
          <div className="flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-[#dce3ec] bg-white shadow-2xl">
            {/* Modal Header */}
            <div className="flex items-center justify-between gap-3 bg-[#0f6741] px-5 py-4 text-white">
              <div className="flex items-center gap-2.5">
                <ImageDown className="h-5 w-5" />
                <div>
                  <h3 id="png-export-title" className="text-[17px] font-bold">
                    สร้างภาพตารางรหัสเข้าสู่ระบบครู (PNG)
                  </h3>
                  <p className="text-[12.5px] text-white/90">
                    ดาวน์โหลดหรือคัดลอกภาพความละเอียดสูงสำหรับส่งเข้ากลุ่ม LINE หรือพิมพ์แจกครู
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setPngModalOpen(false)}
                aria-label="ปิดหน้าต่าง"
                className="cursor-pointer rounded-lg p-1.5 text-white/90 hover:bg-white/20 hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Scope Filter Bar */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E6EDF7] bg-[#f8fafc] px-5 py-3">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setPngScope('enabled_all')}
                  className={`cursor-pointer rounded-xl border px-3 py-1.5 text-[13px] font-semibold transition-colors ${
                    pngScope === 'enabled_all'
                      ? 'border-[#0058e0] bg-[#0058e0] text-white'
                      : 'border-[#cbd5e1] bg-white text-[#334155] hover:bg-[#eff6ff]'
                  }`}
                >
                  เฉพาะครูที่มีรหัสแล้ว ({summary.activeLogins} คน)
                </button>
                <button
                  type="button"
                  onClick={() => setPngScope('all')}
                  className={`cursor-pointer rounded-xl border px-3 py-1.5 text-[13px] font-semibold transition-colors ${
                    pngScope === 'all'
                      ? 'border-[#0058e0] bg-[#0058e0] text-white'
                      : 'border-[#cbd5e1] bg-white text-[#334155] hover:bg-[#eff6ff]'
                  }`}
                >
                  ทุกคนทุกกลุ่ม ({summary.totalMembers} คน)
                </button>
                {activeUnit && (
                  <button
                    type="button"
                    onClick={() => setPngScope('current_unit')}
                    className={`cursor-pointer rounded-xl border px-3 py-1.5 text-[13px] font-semibold transition-colors ${
                      pngScope === 'current_unit'
                        ? 'border-[#0058e0] bg-[#0058e0] text-white'
                        : 'border-[#cbd5e1] bg-white text-[#334155] hover:bg-[#eff6ff]'
                    }`}
                  >
                    เฉพาะ: {activeUnit.shortName || activeUnit.name} ({activeUnit.members.length} คน)
                  </button>
                )}
              </div>

              <span className="text-[12.5px] text-[#64748b]">
                แสดงในภาพ {pngRows.rows.length} รายชื่อ
              </span>
            </div>

            {/* Live Preview Body */}
            <div className="flex-1 space-y-4 overflow-y-auto bg-[#e8eff8] p-5">
              {legacyWithoutSavedPinCount > 0 && (
                <div className="rounded-xl border border-[#FDE68A] bg-[#FFFBEB] px-4 py-2.5 text-[13px] text-[#92400E]">
                  มีครู {legacyWithoutSavedPinCount} ท่านที่ตั้งรหัสไว้ก่อนอัปเดตระบบ — หากต้องการให้แสดงรหัสในภาพตารางนี้ กรุณากด “ดู / เปลี่ยนรหัสครู” ที่ชื่อของท่านนั้นแล้วบันทึกรหัสอีกครั้งครับ
                </div>
              )}

              {pngError ? (
                <div className="rounded-xl border border-[#FECACA] bg-[#FEF2F2] p-4 text-center text-[14px] text-[#B91C1C]">
                  {pngError}
                </div>
              ) : pngRendering && !pngPreview ? (
                <div className="flex h-64 flex-col items-center justify-center gap-3 text-[#475569]">
                  <Loader2 className="h-7 w-7 animate-spin text-[#0058e0]" />
                  <p className="text-[14px]">กำลังสร้างภาพตารางรหัสครูความละเอียดสูง...</p>
                </div>
              ) : pngPreview ? (
                <div className="relative overflow-hidden rounded-xl border border-[#cbd5e1] bg-white shadow-sm">
                  {pngRendering && (
                    <div className="absolute inset-0 z-10 flex items-center justify-center bg-white/60">
                      <Loader2 className="h-6 w-6 animate-spin text-[#0058e0]" />
                    </div>
                  )}
                  <img
                    src={pngPreview.dataUrl}
                    alt="ตัวอย่างภาพตารางรหัสเข้าสู่ระบบครู"
                    className="block h-auto w-full"
                  />
                </div>
              ) : null}
            </div>

            {/* Export Actions Footer */}
            <div className="flex flex-col items-stretch justify-between gap-2.5 border-t border-[#E6EDF7] bg-white px-5 py-4 sm:flex-row sm:items-center">
              <p className="text-[12.5px] text-[#64748b]">
                ขนาดภาพชัดพิเศษ (2x Retina PNG) อ่านชัดทั้งในมือถือและคอมพิวเตอร์
              </p>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={!pngPreview || pngRendering}
                  onClick={handleCopyPngToClipboard}
                  className="inline-flex h-10 cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-[#0f6741] bg-white px-4 text-[13.5px] font-semibold text-[#0f6741] transition-colors hover:bg-[#ecfdf5] disabled:opacity-50"
                >
                  {copiedPngImage ? (
                    <>
                      <Check className="h-4 w-4" />
                      <span>คัดลอกภาพแล้ว!</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-4 w-4" />
                      <span>คัดลอกภาพ (วางใน LINE)</span>
                    </>
                  )}
                </button>
                <button
                  type="button"
                  disabled={!pngPreview || pngRendering}
                  onClick={handleDownloadPng}
                  className="inline-flex h-10 cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-[#0058e0] px-5 text-[14px] font-semibold text-white transition-colors hover:bg-[#0044b3] disabled:opacity-50"
                >
                  <Download className="h-4 w-4" />
                  <span>ดาวน์โหลดภาพ PNG</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
