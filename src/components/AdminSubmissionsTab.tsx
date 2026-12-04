import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Download,
  ExternalLink,
  FileDown,
  FolderTree,
  RefreshCw,
  Search,
  Trash2,
} from 'lucide-react';
import type {
  PortalUnit,
  WorkItem,
  WorkSubmission,
  WorkSubmissionSetting,
} from '../types';
import { api } from '../lib/api';
import {
  buildSubmissionFolderPath,
  buildTrackingCsv,
  buildTrackingSummary,
  formatFileSize,
  formatThaiDateTime,
  isSafeHttpUrl,
} from '../lib/submissionHelpers';
import { matchesSearchQuery } from '../lib/driveUtils';

interface AdminSubmissionsTabProps {
  items: WorkItem[];
  units: PortalUnit[];
  submissionSettings: Record<string, WorkSubmissionSetting>;
  onSettingsChange: (next: Record<string, WorkSubmissionSetting>) => void;
  onNotify: (message: string, tone?: 'success' | 'error') => void;
}

type StatusFilter = 'all' | 'submitted' | 'pending';

export function AdminSubmissionsTab({
  items,
  units,
  submissionSettings,
  onSettingsChange,
  onNotify,
}: AdminSubmissionsTabProps) {
  const [submissions, setSubmissions] = useState<WorkSubmission[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  const defaultSelectedId = useMemo(() => {
    const firstEnabled = items.find((item) => submissionSettings[item.id]?.enabled);
    if (firstEnabled) return firstEnabled.id;
    return items[0]?.id || '';
  }, [items, submissionSettings]);

  const [selectedItemId, setSelectedItemId] = useState<string>(defaultSelectedId);
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [unitFilter, setUnitFilter] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');

  // Quick submission setting controls for selected item
  const currentSetting = submissionSettings[selectedItemId] || null;
  const [deadlineDraft, setDeadlineDraft] = useState('');
  const [noteDraft, setNoteDraft] = useState('');
  const [savingSetting, setSavingSetting] = useState(false);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  useEffect(() => {
    if (!selectedItemId && defaultSelectedId) {
      setSelectedItemId(defaultSelectedId);
    }
  }, [selectedItemId, defaultSelectedId]);

  useEffect(() => {
    setDeadlineDraft(currentSetting?.deadline || '');
    setNoteDraft(currentSetting?.note || '');
  }, [selectedItemId, currentSetting?.deadline, currentSetting?.note]);

  const loadSubmissions = useCallback(async () => {
    setLoading(true);
    setLoadError('');
    try {
      const res = await api.getAdminSubmissions();
      setSubmissions(res.submissions);
      onSettingsChange(res.settings);
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : 'ไม่สามารถโหลดรายงานการส่งงานได้');
    } finally {
      setLoading(false);
    }
  }, [onSettingsChange]);

  useEffect(() => {
    void loadSubmissions();
  }, [loadSubmissions]);

  const selectedItem = useMemo(
    () => items.find((item) => item.id === selectedItemId) || null,
    [items, selectedItemId],
  );

  const submissionCountsByItem = useMemo(() => {
    const counts = new Map<string, number>();
    for (const sub of submissions) {
      counts.set(sub.workItemId, (counts.get(sub.workItemId) || 0) + 1);
    }
    return counts;
  }, [submissions]);

  const summary = useMemo(
    () => buildTrackingSummary(units, submissions, selectedItemId),
    [units, submissions, selectedItemId],
  );

  const filteredRows = useMemo(() => {
    return summary.rows.filter((row) => {
      if (statusFilter === 'submitted' && !row.submitted) return false;
      if (statusFilter === 'pending' && row.submitted) return false;
      if (unitFilter !== 'all' && row.unitId !== unitFilter) return false;
      return matchesSearchQuery([row.fullName, row.unitName, row.position], searchQuery);
    });
  }, [summary.rows, statusFilter, unitFilter, searchQuery]);

  const handleToggleEnabled = async (nextEnabled: boolean) => {
    if (!selectedItemId) return;
    setSavingSetting(true);
    try {
      const nextSettings = await api.updateSubmissionSetting(selectedItemId, {
        enabled: nextEnabled,
        deadline: deadlineDraft,
        note: noteDraft,
      });
      onSettingsChange(nextSettings);
      onNotify(
        nextEnabled
          ? `เปิดรับส่งงาน “${selectedItem?.title || ''}” แล้ว`
          : `ปิดรับส่งงาน “${selectedItem?.title || ''}” แล้ว`,
      );
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'บันทึกการตั้งค่าไม่สำเร็จ', 'error');
    } finally {
      setSavingSetting(false);
    }
  };

  const handleSaveSettingDetails = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedItemId) return;
    setSavingSetting(true);
    try {
      const nextSettings = await api.updateSubmissionSetting(selectedItemId, {
        enabled: Boolean(currentSetting?.enabled),
        deadline: deadlineDraft,
        note: noteDraft,
      });
      onSettingsChange(nextSettings);
      onNotify('บันทึกรายละเอียดการรับส่งงานแล้ว');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'บันทึกไม่สำเร็จ', 'error');
    } finally {
      setSavingSetting(false);
    }
  };

  const handleDownloadFile = async (sub: WorkSubmission) => {
    setDownloadingId(sub.id);
    try {
      await api.downloadSubmissionFile(sub.id, sub.fileName || 'submission');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'ดาวน์โหลดไฟล์ไม่สำเร็จ', 'error');
    } finally {
      setDownloadingId(null);
    }
  };

  const handleDeleteSubmission = async (sub: WorkSubmission) => {
    setDeletingId(sub.id);
    setConfirmDeleteId(null);
    try {
      await api.deleteSubmission(sub.id);
      setSubmissions((prev) => prev.filter((entry) => entry.id !== sub.id));
      onNotify('ลบรายการส่งงานแล้ว');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'ลบรายการไม่สำเร็จ', 'error');
    } finally {
      setDeletingId(null);
    }
  };

  const handleExportCsv = () => {
    if (!selectedItem) return;
    const csv = buildTrackingCsv(selectedItem.title, filteredRows);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `รายงานส่งงาน-${selectedItem.code || selectedItem.id}-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    onNotify('ส่งออกรายงาน CSV เรียบร้อยแล้ว');
  };

  return (
    <div className="space-y-5">
      {/* Header + Work Item Selector */}
      <div className="rounded-xl border border-[#dce3ec] bg-white p-5">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div className="min-w-0 flex-1">
            <label
              htmlFor="tracking-item-select"
              className="mb-1.5 block text-[14px] font-semibold text-[#1b1b1b]"
            >
              เลือกรายการงานที่ต้องการติดตามการส่ง
            </label>
            <select
              id="tracking-item-select"
              value={selectedItemId}
              onChange={(e) => setSelectedItemId(e.target.value)}
              className="h-10 w-full max-w-xl rounded-xl border border-[#cbd5e1] bg-[#f8fafc] px-3.5 text-[14.5px] text-[#1b1b1b] focus:border-[#0058e0] focus:bg-white focus:outline-none"
            >
              {items.map((item) => {
                const isOpen = Boolean(submissionSettings[item.id]?.enabled);
                const count = submissionCountsByItem.get(item.id) || 0;
                return (
                  <option key={item.id} value={item.id}>
                    {isOpen ? '[เปิดรับส่ง] ' : '[ปิด] '}
                    {item.code ? `${item.code} · ` : ''}
                    {item.title}
                    {count > 0 ? ` (${count} ไฟล์)` : ''}
                  </option>
                );
              })}
            </select>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => handleToggleEnabled(!currentSetting?.enabled)}
              disabled={savingSetting || !selectedItemId}
              className={`h-10 cursor-pointer rounded-xl px-4 text-[13.5px] font-medium whitespace-nowrap transition-colors disabled:opacity-50 ${
                currentSetting?.enabled
                  ? 'border border-[#0f6741]/35 bg-[#ecfdf5] text-[#0f6741] hover:bg-[#d1fae5]'
                  : 'bg-[#0058e0] text-white hover:bg-[#0044b3]'
              }`}
            >
              {currentSetting?.enabled ? 'กำลังเปิดรับส่งงาน (คลิกเพื่อปิด)' : 'เปิดรับส่งงานรายการนี้'}
            </button>

            <button
              type="button"
              onClick={() => void loadSubmissions()}
              disabled={loading}
              className="inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-xl border border-[#cbd5e1] bg-white px-3.5 text-[13.5px] font-medium text-[#1b1b1b] transition-colors hover:bg-[#f8fafc] disabled:opacity-50"
            >
              <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
              <span>รีเฟรช</span>
            </button>
          </div>
        </div>

        {/* Inline Deadline & Submission Note Form */}
        {selectedItem && (
          <form
            onSubmit={handleSaveSettingDetails}
            className="mt-4 grid grid-cols-1 gap-3 border-t border-[#e2e8f0] pt-4 sm:grid-cols-12"
          >
            <div className="sm:col-span-3">
              <label
                htmlFor="tracking-deadline"
                className="mb-1 block text-[12.5px] font-medium text-[#475569]"
              >
                กำหนดส่ง (ถ้ามี)
              </label>
              <input
                id="tracking-deadline"
                type="date"
                value={deadlineDraft}
                onChange={(e) => setDeadlineDraft(e.target.value)}
                className="h-9 w-full rounded-lg border border-[#cbd5e1] bg-white px-3 text-[13.5px] text-[#1b1b1b] tabular-nums focus:border-[#0058e0] focus:outline-none"
              />
            </div>
            <div className="sm:col-span-6">
              <label
                htmlFor="tracking-note"
                className="mb-1 block text-[12.5px] font-medium text-[#475569]"
              >
                คำชี้แจงสำหรับครูผู้ส่งงาน (ถ้ามี)
              </label>
              <input
                id="tracking-note"
                type="text"
                maxLength={300}
                value={noteDraft}
                onChange={(e) => setNoteDraft(e.target.value)}
                placeholder="เช่น ส่งไฟล์ PDF แผนการสอนภาคเรียนที่ 2/2569 ภายในวันศุกร์นี้"
                className="h-9 w-full rounded-lg border border-[#cbd5e1] bg-white px-3 text-[13.5px] text-[#1b1b1b] placeholder:text-[#94a3b8] focus:border-[#0058e0] focus:outline-none"
              />
            </div>
            <div className="flex items-end sm:col-span-3">
              <button
                type="submit"
                disabled={savingSetting}
                className="h-9 w-full cursor-pointer rounded-lg border border-[#cbd5e1] bg-[#f8fafc] px-3 text-[13px] font-medium text-[#1b1b1b] transition-colors hover:border-[#0058e0] hover:bg-[#eff6ff] hover:text-[#0058e0] disabled:opacity-50"
              >
                {savingSetting ? 'กำลังบันทึก...' : 'บันทึกกำหนดส่ง / คำชี้แจง'}
              </button>
            </div>
          </form>
        )}
      </div>

      {/* 4-Column Flat KPI Summary Strip */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-xl border border-[#dce3ec] bg-white p-4">
          <p className="text-[12.5px] font-medium text-[#64748b]">ส่งงานแล้ว</p>
          <p className="font-display mt-1 text-2xl font-bold text-[#0f6741] tabular-nums">
            {summary.submittedCount}
            <span className="ml-1.5 text-sm font-medium text-[#64748b]">
              คน ({summary.completionRate}%)
            </span>
          </p>
        </div>
        <div className="rounded-xl border border-[#dce3ec] bg-white p-4">
          <p className="text-[12.5px] font-medium text-[#64748b]">ยังไม่ส่ง</p>
          <p className="font-display mt-1 text-2xl font-bold text-[#b45309] tabular-nums">
            {summary.pendingCount}
            <span className="ml-1.5 text-sm font-normal text-[#64748b]">คน</span>
          </p>
        </div>
        <div className="rounded-xl border border-[#dce3ec] bg-white p-4">
          <p className="text-[12.5px] font-medium text-[#64748b]">ครูทั้งหมดในระบบ</p>
          <p className="font-display mt-1 text-2xl font-bold text-[#1b1b1b] tabular-nums">
            {summary.totalTeachers}
            <span className="ml-1.5 text-sm font-normal text-[#64748b]">คน</span>
          </p>
        </div>
        <div className="rounded-xl border border-[#dce3ec] bg-white p-4">
          <p className="text-[12.5px] font-medium text-[#64748b]">ไฟล์ที่ได้รับทั้งหมด</p>
          <p className="font-display mt-1 text-2xl font-bold text-[#0058e0] tabular-nums">
            {summary.totalFiles}
            <span className="ml-1.5 text-sm font-normal text-[#64748b]">รายการ</span>
          </p>
        </div>
      </div>

      {loadError && (
        <div
          role="alert"
          className="rounded-xl border border-[#FECACA] bg-[#FEF2F2] px-4 py-3 text-[13.5px] text-[#B91C1C]"
        >
          {loadError}
        </div>
      )}

      {/* Filter Bar + CSV Export */}
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div className="flex flex-wrap items-center gap-2">
          {/* Segmented Status Filter */}
          <div className="inline-flex items-center gap-1 rounded-xl border border-[#dce3ec] bg-[#f1f5f9] p-1">
            {(
              [
                { id: 'all', label: `ทั้งหมด (${summary.totalTeachers})` },
                { id: 'submitted', label: `ส่งแล้ว (${summary.submittedCount})` },
                { id: 'pending', label: `ยังไม่ส่ง (${summary.pendingCount})` },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setStatusFilter(opt.id)}
                className={`cursor-pointer rounded-lg px-3 py-1.5 text-[13px] font-medium whitespace-nowrap transition-colors ${
                  statusFilter === opt.id
                    ? 'bg-white text-[#1b1b1b] shadow-2xs'
                    : 'text-[#64748b] hover:text-[#1b1b1b]'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          {/* Unit Filter */}
          <select
            aria-label="กรองตามสังกัดหรือกลุ่มสาระ"
            value={unitFilter}
            onChange={(e) => setUnitFilter(e.target.value)}
            className="h-10 rounded-xl border border-[#cbd5e1] bg-white px-3 text-[13.5px] text-[#1b1b1b] focus:border-[#0058e0] focus:outline-none"
          >
            <option value="all">ทุกสังกัด / กลุ่มสาระ</option>
            {units
              .filter((u) => u.members.length > 0)
              .map((u) => (
                <option key={u.id} value={u.id}>
                  {u.name} ({u.members.length})
                </option>
              ))}
          </select>

          {/* Search */}
          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#64748b]" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="ค้นหาชื่อครู..."
              aria-label="ค้นหาชื่อครู"
              className="h-10 w-52 rounded-xl border border-[#cbd5e1] bg-white pr-3 pl-9 text-[13.5px] text-[#1b1b1b] placeholder:text-[#64748b] focus:border-[#0058e0] focus:outline-none"
            />
          </div>
        </div>

        <button
          type="button"
          onClick={handleExportCsv}
          disabled={!selectedItem || filteredRows.length === 0}
          className="inline-flex h-10 shrink-0 cursor-pointer items-center gap-1.5 rounded-xl border border-[#cbd5e1] bg-white px-4 text-[13.5px] font-medium whitespace-nowrap text-[#1b1b1b] transition-colors hover:border-[#0058e0] hover:bg-[#eff6ff] hover:text-[#0058e0] disabled:opacity-50"
        >
          <FileDown className="h-4 w-4" />
          <span>ดาวน์โหลดรายงาน CSV</span>
        </button>
      </div>

      {/* High-Density Tracking Table */}
      <div className="overflow-x-auto rounded-xl border border-[#dce3ec] bg-white">
        <table className="w-full min-w-[820px] border-collapse text-left">
          <thead>
            <tr className="border-b border-[#dce3ec] bg-[#F8FAFD] text-[13.5px] font-medium text-[#475569]">
              <th className="w-12 px-4 py-3 text-center">#</th>
              <th className="w-56 px-4 py-3">ชื่อ–สกุลครู / สังกัด</th>
              <th className="w-32 px-4 py-3">สถานะ</th>
              <th className="w-48 px-4 py-3">วัน-เวลาที่ส่งล่าสุด</th>
              <th className="px-4 py-3">โฟลเดอร์จัดเก็บและไฟล์ที่ส่ง</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E6EDF7] text-[13.5px]">
            {loading ? (
              <tr>
                <td colSpan={5} className="px-4 py-10 text-center text-[#64748b]">
                  กำลังโหลดรายงานการส่งงาน...
                </td>
              </tr>
            ) : filteredRows.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-4 py-10 text-center text-[#64748b]">
                  {summary.totalTeachers === 0
                    ? 'ยังไม่มีรายชื่อครูในระบบ — เพิ่มรายชื่อครูได้ที่แท็บ “บุคลากรและรหัสครู”'
                    : 'ไม่พบรายชื่อครูที่ตรงกับเงื่อนไขที่เลือก'}
                </td>
              </tr>
            ) : (
              filteredRows.map((row, idx) => (
                <tr key={row.memberId} className="hover:bg-[#F8FAFD]">
                  <td className="px-4 py-3.5 text-center align-top text-[#64748b] tabular-nums">
                    {idx + 1}
                  </td>
                  <td className="px-4 py-3.5 align-top">
                    <p className="font-medium text-[#1b1b1b]">{row.fullName}</p>
                    <p className="mt-0.5 text-[12px] text-[#64748b]">{row.unitName}</p>
                  </td>
                  <td className="px-4 py-3.5 align-top">
                    {row.submitted ? (
                      <span className="inline-flex items-center gap-1.5 font-medium text-[#0f6741]">
                        <CheckCircle2 className="h-4 w-4 shrink-0" />
                        <span>ส่งแล้ว ({row.submissionCount})</span>
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1.5 font-medium text-[#92400e]">
                        <Clock className="h-4 w-4 shrink-0" />
                        <span>ยังไม่ส่ง</span>
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-3.5 align-top text-[13px] text-[#334155] tabular-nums">
                    {formatThaiDateTime(row.latestSubmittedAt)}
                  </td>
                  <td className="px-4 py-3.5 align-top">
                    {row.submissions.length > 0 ? (
                      <div className="space-y-2">
                        {row.submissions.map((sub) => (
                          <div
                            key={sub.id}
                            className="flex items-start justify-between gap-2 border-b border-[#f1f5f9] pb-2 last:border-b-0 last:pb-0"
                          >
                            <div className="min-w-0">
                              <p className="flex items-center gap-1 font-mono text-[11.5px] text-[#0058e0]">
                                <FolderTree className="h-3.5 w-3.5 shrink-0 text-[#0f6741]" />
                                <span className="truncate">
                                  {sub.folderPath}
                                  {sub.fileName ? `/${sub.fileName}` : ''}
                                </span>
                              </p>
                              <p className="mt-0.5 text-[12px] text-[#64748b] tabular-nums">
                                {sub.fileSize > 0 && `${formatFileSize(sub.fileSize)} · `}
                                {formatThaiDateTime(sub.submittedAt)}
                                {sub.note && ` · หมายเหตุ: ${sub.note}`}
                              </p>
                            </div>
                            <div className="flex shrink-0 items-center gap-1.5">
                              {sub.hasFile && (
                                <button
                                  type="button"
                                  onClick={() => void handleDownloadFile(sub)}
                                  disabled={downloadingId === sub.id}
                                  aria-label={`ดาวน์โหลด ${sub.fileName}`}
                                  className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-[#cbd5e1] bg-white px-2 py-1 text-[12px] font-medium text-[#0058e0] hover:bg-[#eff6ff] disabled:opacity-50"
                                >
                                  <Download className="h-3.5 w-3.5" />
                                  <span>{downloadingId === sub.id ? '...' : 'ดาวน์โหลด'}</span>
                                </button>
                              )}
                              {isSafeHttpUrl(sub.externalUrl) && (
                                <a
                                  href={sub.externalUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-1 rounded-lg border border-[#cbd5e1] bg-white px-2 py-1 text-[12px] font-medium text-[#0058e0] hover:bg-[#eff6ff]"
                                >
                                  <ExternalLink className="h-3.5 w-3.5" />
                                  <span>เปิดลิงก์</span>
                                </a>
                              )}
                              {confirmDeleteId === sub.id ? (
                                <div className="inline-flex items-center gap-1">
                                  <button
                                    type="button"
                                    onClick={() => void handleDeleteSubmission(sub)}
                                    disabled={deletingId === sub.id}
                                    className="cursor-pointer rounded-lg bg-[#b91c1c] px-2 py-1 text-[11.5px] font-medium text-white hover:bg-[#991b1b] disabled:opacity-50"
                                  >
                                    ยืนยันลบ
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setConfirmDeleteId(null)}
                                    className="cursor-pointer rounded-lg border border-[#cbd5e1] bg-white px-2 py-1 text-[11.5px] font-medium text-[#475569] hover:bg-[#f8fafc]"
                                  >
                                    ยกเลิก
                                  </button>
                                </div>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteId(sub.id)}
                                  disabled={deletingId === sub.id}
                                  aria-label={`ลบไฟล์ ${sub.fileName || sub.id} ของ ${row.fullName}`}
                                  className="inline-flex cursor-pointer items-center rounded-lg border border-[#fecaca] bg-white p-1.5 text-[#b91c1c] hover:bg-[#fef2f2] disabled:opacity-50"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <span className="text-[12.5px] text-[#94a3b8]">
                        โฟลเดอร์ปลายทาง:{' '}
                        {selectedItem
                          ? buildSubmissionFolderPath(selectedItem.title, row.fullName)
                          : '-'}
                      </span>
                    )}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
