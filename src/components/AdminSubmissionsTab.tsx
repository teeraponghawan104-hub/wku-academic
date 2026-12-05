import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  CloudUpload,
  Copy,
  Download,
  ExternalLink,
  FileArchive,
  FileDown,
  FolderCheck,
  FolderTree,
  KeyRound,
  LogOut,
  RefreshCw,
  Search,
  Trash2,
  UserRoundCheck,
} from 'lucide-react';
import type {
  DriveRelayAdminConfig,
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
import {
  extractGoogleDriveFolderId,
  isValidAppsScriptExecUrl,
  matchesSearchQuery,
} from '../lib/driveUtils';
import { generateAppsScriptCode } from '../lib/appsScriptTemplate';
import {
  ensureGoogleDriveAccessToken,
  getGoogleDriveAuthState,
  signInWithGoogleDrive,
  signOutGoogleDrive,
  subscribeGoogleDriveAuth,
  uploadBlobToGoogleDriveFolder,
  verifyDriveFolderAccess,
  type GoogleDriveAuthState,
} from '../lib/googleDriveAuth';
import { GoogleSignInButton } from './GoogleSignInButton';

interface AdminSubmissionsTabProps {
  items: WorkItem[];
  units: PortalUnit[];
  submissionSettings: Record<string, WorkSubmissionSetting>;
  onSettingsChange: (next: Record<string, WorkSubmissionSetting>) => void;
  onRelayStatusChange?: (active: boolean) => void;
  onNotify: (message: string, tone?: 'success' | 'error') => void;
}

type StatusFilter = 'all' | 'submitted' | 'pending';

export function AdminSubmissionsTab({
  items,
  units,
  submissionSettings,
  onSettingsChange,
  onRelayStatusChange,
  onNotify,
}: AdminSubmissionsTabProps) {
  const [submissions, setSubmissions] = useState<WorkSubmission[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  // Direct Google Drive OAuth state (in-memory token, supports choosing any Google account)
  const [googleAuth, setGoogleAuth] = useState<GoogleDriveAuthState>(() => getGoogleDriveAuthState());
  const [signingInGoogle, setSigningInGoogle] = useState(false);
  const [testingDirectDrive, setTestingDirectDrive] = useState(false);
  const [directDriveStatus, setDirectDriveStatus] = useState<{
    ok: boolean;
    message: string;
  } | null>(null);
  const [confirmDirectSyncOpen, setConfirmDirectSyncOpen] = useState(false);
  const [syncingDirectDrive, setSyncingDirectDrive] = useState(false);
  const [directSyncProgress, setDirectSyncProgress] = useState('');

  // Optional Apps Script Relay state (secondary fallback)
  const [relayConfig, setRelayConfig] = useState<DriveRelayAdminConfig | null>(null);
  const [relayOpen, setRelayOpen] = useState(false);
  const [relayWebAppUrl, setRelayWebAppUrl] = useState('');
  const [relayEnabled, setRelayEnabled] = useState(false);
  const [savingRelay, setSavingRelay] = useState(false);
  const [testingRelay, setTestingRelay] = useState(false);
  const [syncingDrive, setSyncingDrive] = useState(false);
  const [relayTestResult, setRelayTestResult] = useState<{
    ok: boolean;
    message: string;
  } | null>(null);
  const [copiedScript, setCopiedScript] = useState(false);
  const [showScriptCode, setShowScriptCode] = useState(false);

  useEffect(() => {
    return subscribeGoogleDriveAuth(setGoogleAuth);
  }, []);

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
  const [targetDriveUrlDraft, setTargetDriveUrlDraft] = useState('');
  const [savingSetting, setSavingSetting] = useState(false);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);
  const [downloadingZip, setDownloadingZip] = useState(false);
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
    setTargetDriveUrlDraft(currentSetting?.targetDriveUrl || '');
  }, [
    selectedItemId,
    currentSetting?.deadline,
    currentSetting?.note,
    currentSetting?.targetDriveUrl,
  ]);

  const onSettingsChangeRef = useRef(onSettingsChange);
  const onRelayStatusChangeRef = useRef(onRelayStatusChange);
  useEffect(() => {
    onSettingsChangeRef.current = onSettingsChange;
  }, [onSettingsChange]);
  useEffect(() => {
    onRelayStatusChangeRef.current = onRelayStatusChange;
  }, [onRelayStatusChange]);

  const loadSubmissions = useCallback(async () => {
    setLoading(true);
    setLoadError('');
    try {
      const [res, relay] = await Promise.all([
        api.getAdminSubmissions(),
        api.getDriveRelayConfig().catch(() => null),
      ]);
      setSubmissions(res.submissions);
      onSettingsChangeRef.current(res.settings);
      if (relay) {
        setRelayConfig(relay);
        setRelayWebAppUrl(relay.webAppUrl);
        setRelayEnabled(relay.enabled);
        const isActive = Boolean(relay.enabled && relay.webAppUrl);
        onRelayStatusChangeRef.current?.(isActive);
      }
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : 'ไม่สามารถโหลดรายงานการส่งงานได้');
    } finally {
      setLoading(false);
    }
  }, []);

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

  const uploadedFilesCount = useMemo(
    () =>
      submissions.filter((sub) => sub.workItemId === selectedItemId && Boolean(sub.hasFile)).length,
    [submissions, selectedItemId],
  );

  const unsyncedFilesCount = useMemo(
    () =>
      submissions.filter(
        (sub) =>
          sub.workItemId === selectedItemId && Boolean(sub.hasFile) && !sub.driveFileUrl,
      ).length,
    [submissions, selectedItemId],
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
        targetDriveUrl: targetDriveUrlDraft,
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
        targetDriveUrl: targetDriveUrlDraft,
      });
      onSettingsChange(nextSettings);
      onNotify('บันทึกรายละเอียดการรับส่งงานแล้ว');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'บันทึกไม่สำเร็จ', 'error');
    } finally {
      setSavingSetting(false);
    }
  };

  const appsScriptCode = useMemo(
    () => generateAppsScriptCode(relayConfig?.sharedSecret || ''),
    [relayConfig?.sharedSecret],
  );

  const handleCopyScript = async () => {
    try {
      await navigator.clipboard.writeText(appsScriptCode);
      setCopiedScript(true);
      onNotify('คัดลอกโค้ด Google Apps Script แล้ว');
      window.setTimeout(() => setCopiedScript(false), 2500);
    } catch {
      setShowScriptCode(true);
      onNotify('กรุณาคัดลอกโค้ดจากกล่องด้านล่าง', 'error');
    }
  };

  const handleRotateSecret = async () => {
    setSavingRelay(true);
    try {
      const next = await api.rotateDriveRelaySecret();
      setRelayConfig(next);
      setRelayTestResult(null);
      onNotify('สร้างรหัสลับใหม่แล้ว กรุณาคัดลอกโค้ดไปวางใน Apps Script และ Deploy ใหม่');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'สร้างรหัสลับใหม่ไม่สำเร็จ', 'error');
    } finally {
      setSavingRelay(false);
    }
  };

  const handleSaveRelay = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingRelay(true);
    setRelayTestResult(null);
    try {
      const saved = await api.updateDriveRelayConfig({
        enabled: relayEnabled,
        webAppUrl: relayWebAppUrl,
      });
      setRelayConfig(saved);
      setRelayWebAppUrl(saved.webAppUrl);
      setRelayEnabled(saved.enabled);
      const isActive = Boolean(saved.enabled && saved.webAppUrl);
      onRelayStatusChange?.(isActive);
      onNotify(
        isActive
          ? 'บันทึกและเปิดใช้งานส่งไฟล์เข้า Google Drive อัตโนมัติแล้ว'
          : 'บันทึกการตั้งค่าตัวช่วย Google Drive แล้ว',
      );
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'บันทึกตัวช่วย Drive ไม่สำเร็จ', 'error');
    } finally {
      setSavingRelay(false);
    }
  };

  const handleTestRelay = async () => {
    setTestingRelay(true);
    setRelayTestResult(null);
    try {
      const folderToTest = (targetDriveUrlDraft || selectedItem?.driveUrl || '').trim();
      const testFolderId = extractGoogleDriveFolderId(folderToTest);
      const res = await api.testDriveRelay({
        webAppUrl: relayWebAppUrl,
        testFolderUrl: testFolderId ? folderToTest : '',
      });
      setRelayTestResult({ ok: true, message: res.message });
      onNotify(res.message);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'ทดสอบเชื่อมต่อไม่สำเร็จ';
      setRelayTestResult({ ok: false, message: msg });
      onNotify(msg, 'error');
    } finally {
      setTestingRelay(false);
    }
  };

  const handleGoogleDriveSignIn = async (switchAccount = false) => {
    setSigningInGoogle(true);
    setDirectDriveStatus(null);
    setConfirmDirectSyncOpen(false);
    try {
      const state = await signInWithGoogleDrive({ switchAccount });
      onNotify(`เข้าสู่ระบบ Google Drive แล้ว (${state.email || 'พร้อมใช้งาน'})`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'เข้าสู่ระบบ Google Drive ไม่สำเร็จ';
      if (!msg.includes('ยกเลิก')) {
        onNotify(msg, 'error');
      }
    } finally {
      setSigningInGoogle(false);
    }
  };

  const handleGoogleDriveSignOut = async () => {
    setDirectDriveStatus(null);
    setConfirmDirectSyncOpen(false);
    await signOutGoogleDrive();
    onNotify('ออกจากบัญชี Google Drive แล้ว');
  };

  const handleTestDirectDriveFolder = async () => {
    if (!effectiveDriveFolderId) return;
    setTestingDirectDrive(true);
    setDirectDriveStatus(null);
    try {
      const accessToken = await ensureGoogleDriveAccessToken();
      const activeEmail = getGoogleDriveAuthState().email || googleAuth.email;
      const folder = await verifyDriveFolderAccess(effectiveDriveFolderId, accessToken);
      const msg = `เชื่อมต่อสำเร็จ — พบโฟลเดอร์ “${folder.name}” และบัญชี ${activeEmail} มีสิทธิ์ส่งไฟล์เข้าโฟลเดอร์นี้ได้`;
      setDirectDriveStatus({ ok: true, message: msg });
      onNotify(`พบโฟลเดอร์ “${folder.name}” พร้อมส่งไฟล์แล้ว`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'ไม่สามารถเข้าถึงโฟลเดอร์ Google Drive นี้ได้';
      setDirectDriveStatus({ ok: false, message: msg });
      if (!msg.includes('ยกเลิก')) {
        onNotify(msg, 'error');
      }
    } finally {
      setTestingDirectDrive(false);
    }
  };

  const handleConfirmDirectSyncToDrive = async () => {
    if (!selectedItemId || !effectiveDriveFolderId) return;
    const pendingSubs = submissions.filter(
      (sub) => sub.workItemId === selectedItemId && Boolean(sub.hasFile) && !sub.driveFileUrl,
    );
    if (pendingSubs.length === 0) {
      setConfirmDirectSyncOpen(false);
      onNotify('ไฟล์ทั้งหมดในรายการงานนี้ถูกส่งเข้า Google Drive แล้ว');
      return;
    }

    setSyncingDirectDrive(true);
    setConfirmDirectSyncOpen(false);
    setDirectDriveStatus(null);
    let syncedCount = 0;
    let failedCount = 0;
    let lastError = '';

    try {
      const accessToken = await ensureGoogleDriveAccessToken();
      // Verify folder write access before uploading batch
      await verifyDriveFolderAccess(effectiveDriveFolderId, accessToken);

      for (let i = 0; i < pendingSubs.length; i++) {
        const sub = pendingSubs[i];
        setDirectSyncProgress(`กำลังส่งไฟล์ ${i + 1}/${pendingSubs.length}: ${sub.fileName || sub.teacherName}`);
        try {
          const blob = await api.fetchSubmissionFileBlob(sub.id);
          const uploaded = await uploadBlobToGoogleDriveFolder({
            parentFolderId: effectiveDriveFolderId,
            teacherName: sub.teacherName || 'ครูผู้ส่งงาน',
            fileName: sub.fileName || `submission-${sub.id}`,
            fileBlob: blob,
            mimeType: sub.mimeType || blob.type,
            note: sub.note,
            accessToken,
          });
          const updatedSub = await api.attachSubmissionDriveLink(sub.id, {
            driveFileUrl: uploaded.driveFileUrl,
            driveFolderUrl: uploaded.driveFolderUrl,
          });
          setSubmissions((prev) =>
            prev.map((entry) => (entry.id === updatedSub.id ? updatedSub : entry)),
          );
          syncedCount++;
        } catch (err) {
          failedCount++;
          lastError = err instanceof Error ? err.message : 'อัปโหลดไฟล์เข้า Google Drive ไม่สำเร็จ';
        }
      }

      if (syncedCount > 0) {
        const msg = `ส่งไฟล์เข้า Google Drive สำเร็จ ${syncedCount} ไฟล์${
          failedCount > 0 ? ` (ไม่สำเร็จ ${failedCount} ไฟล์)` : ''
        }`;
        setDirectDriveStatus({ ok: failedCount === 0, message: lastError ? `${msg} · ${lastError}` : msg });
        onNotify(msg, failedCount > 0 ? 'error' : 'success');
      } else {
        const msg = lastError || 'ไม่สามารถส่งไฟล์เข้า Google Drive ได้';
        setDirectDriveStatus({ ok: false, message: msg });
        onNotify(msg, 'error');
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'ไม่สามารถเชื่อมต่อโฟลเดอร์ Google Drive ได้';
      setDirectDriveStatus({ ok: false, message: msg });
      if (!msg.includes('ยกเลิก')) {
        onNotify(msg, 'error');
      }
    } finally {
      setSyncingDirectDrive(false);
      setDirectSyncProgress('');
    }
  };

  const handleSyncToDrive = async () => {
    if (!selectedItemId) return;
    setSyncingDrive(true);
    try {
      const res = await api.syncSubmissionsToDrive(selectedItemId);
      setSubmissions(res.submissions);
      if (res.syncedCount > 0) {
        onNotify(
          `ส่งไฟล์ที่ค้างอยู่เข้า Google Drive สำเร็จ ${res.syncedCount} ไฟล์${
            res.failedCount > 0 ? ` (ไม่สำเร็จ ${res.failedCount} ไฟล์)` : ''
          }`,
        );
      } else {
        onNotify('ไฟล์ทั้งหมดในรายการงานนี้ถูกส่งเข้า Google Drive แล้ว');
      }
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'ซิงก์ไฟล์เข้า Google Drive ไม่สำเร็จ', 'error');
    } finally {
      setSyncingDrive(false);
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

  const handleDownloadZip = async () => {
    if (!selectedItem) return;
    setDownloadingZip(true);
    try {
      await api.downloadSubmissionZip(selectedItem.id, selectedItem.title);
      onNotify('ดาวน์โหลดไฟล์รวม (.zip) เรียบร้อยแล้ว');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'ดาวน์โหลดไฟล์รวมไม่สำเร็จ', 'error');
    } finally {
      setDownloadingZip(false);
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
    window.setTimeout(() => URL.revokeObjectURL(url), 10000);
    onNotify('ส่งออกรายงาน CSV เรียบร้อยแล้ว');
  };

  const effectiveTargetDriveUrl = (targetDriveUrlDraft || selectedItem?.driveUrl || '').trim();
  const effectiveDriveFolderId = extractGoogleDriveFolderId(effectiveTargetDriveUrl);
  const relayIsConnected = Boolean(relayConfig?.enabled && relayConfig?.webAppUrl);

  return (
    <div className="space-y-5">
      {/* Primary Card: Direct Google Drive Sign-in (Any Google Account) */}
      <div className="overflow-hidden rounded-xl border border-[#dce3ec] bg-white">
        <div className="flex flex-col justify-between gap-4 px-5 py-4 lg:flex-row lg:items-center">
          <div className="flex items-start gap-3">
            <div
              className={`mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                googleAuth.hasLinkedAccount
                  ? 'bg-[#ecfdf5] text-[#0f6741]'
                  : 'bg-[#eff6ff] text-[#0058e0]'
              }`}
            >
              {googleAuth.hasLinkedAccount ? (
                <UserRoundCheck className="h-5 w-5" />
              ) : (
                <CloudUpload className="h-5 w-5" />
              )}
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-[15.5px] font-semibold text-[#1b1b1b]">
                  เข้าสู่ระบบ Google Drive โดยตรง
                </h2>
                <span
                  className={`rounded-lg px-2 py-0.5 text-[12px] font-medium ${
                    googleAuth.hasLinkedAccount
                      ? 'border border-[#0f6741]/30 bg-[#ecfdf5] text-[#0f6741]'
                      : 'border border-[#bfdbfe] bg-[#eff6ff] text-[#1d4ed8]'
                  }`}
                >
                  {googleAuth.hasLinkedAccount
                    ? `เชื่อมต่อบัญชีแล้ว · ${googleAuth.email}`
                    : 'เลือกเข้าสู่ระบบด้วยเมล Google ใดก็ได้'}
                </span>
              </div>
              <p className="mt-1 text-[13px] leading-relaxed text-[#475569]">
                {googleAuth.hasLinkedAccount
                  ? 'ระบบจดจำบัญชี Google นี้ไว้ให้อัตโนมัติจนกว่าคุณจะกดเปลี่ยนบัญชีหรือออกจากบัญชี พร้อมทดสอบโฟลเดอร์และส่งไฟล์เข้า Google Drive ได้ทันที'
                  : 'กดปุ่มด้านขวาเพื่อเลือกบัญชี Gmail / Google ใดก็ได้เพียงครั้งเดียว (ไม่จำเป็นต้องใช้เมลเดิม) ระบบจะจำบัญชีไว้ให้จนกว่าจะเปลี่ยนเอง'}
              </p>
            </div>
          </div>

          <div className="flex shrink-0 flex-wrap items-center gap-2">
            {googleAuth.hasLinkedAccount ? (
              <>
                {effectiveDriveFolderId && (
                  <button
                    type="button"
                    onClick={() => void handleTestDirectDriveFolder()}
                    disabled={testingDirectDrive || syncingDirectDrive}
                    className="inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-xl border border-[#0f6741]/35 bg-[#ecfdf5] px-3.5 text-[13px] font-medium whitespace-nowrap text-[#0f6741] transition-colors hover:bg-[#d1fae5] disabled:opacity-50"
                  >
                    <FolderCheck className="h-4 w-4" />
                    <span>{testingDirectDrive ? 'กำลังตรวจสอบ...' : 'ทดสอบโฟลเดอร์นี้'}</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => void handleGoogleDriveSignIn(true)}
                  disabled={signingInGoogle || syncingDirectDrive}
                  className="inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-xl border border-[#cbd5e1] bg-white px-3.5 text-[13px] font-medium whitespace-nowrap text-[#1b1b1b] transition-colors hover:border-[#0058e0] hover:bg-[#eff6ff] hover:text-[#0058e0] disabled:opacity-50"
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${signingInGoogle ? 'animate-spin' : ''}`} />
                  <span>เปลี่ยนบัญชี Google</span>
                </button>
                <button
                  type="button"
                  onClick={() => void handleGoogleDriveSignOut()}
                  disabled={syncingDirectDrive}
                  className="inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-xl border border-[#fecaca] bg-white px-3 text-[13px] font-medium whitespace-nowrap text-[#b91c1c] transition-colors hover:bg-[#fef2f2] disabled:opacity-50"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  <span>ออก</span>
                </button>
              </>
            ) : (
              <GoogleSignInButton
                onClick={() => void handleGoogleDriveSignIn(true)}
                loading={signingInGoogle}
                label="เข้าสู่ระบบ Google Drive (เลือกเมลได้)"
              />
            )}
          </div>
        </div>

        {(directDriveStatus || directSyncProgress) && (
          <div className="border-t border-[#e2e8f0] bg-[#f8fafc] px-5 py-3">
            {directSyncProgress && (
              <p className="text-[13px] font-medium text-[#0058e0]">{directSyncProgress}</p>
            )}
            {directDriveStatus && (
              <p
                role="status"
                className={`text-[13px] ${
                  directDriveStatus.ok ? 'text-[#0f6741]' : 'text-[#b91c1c]'
                }`}
              >
                {directDriveStatus.message}
              </p>
            )}
          </div>
        )}

        {/* Explicit User Confirmation Banner before uploading local files to Google Drive */}
        {confirmDirectSyncOpen && googleAuth.hasLinkedAccount && effectiveDriveFolderId && (
          <div
            role="region"
            aria-label="ยืนยันการส่งไฟล์เข้า Google Drive"
            className="flex flex-col justify-between gap-3 border-t border-[#bfdbfe] bg-[#eff6ff] px-5 py-3.5 sm:flex-row sm:items-center"
          >
            <div className="min-w-0 text-[13px] text-[#1e3a8a]">
              <p className="font-semibold">
                ยืนยันส่งไฟล์งานที่ค้างจำนวน {unsyncedFilesCount} ไฟล์ เข้าโฟลเดอร์ Google Drive?
              </p>
              <p className="mt-0.5 text-[12.5px] text-[#1e40af]">
                ระบบจะใช้บัญชี <strong>{googleAuth.email}</strong> สร้างโฟลเดอร์ชื่อคุณครูและอัปโหลดไฟล์ของรายการ “
                {selectedItem?.title}” เข้า Google Drive ปลายทาง
              </p>
            </div>
            <div className="flex shrink-0 items-center gap-2">
              <button
                type="button"
                onClick={() => setConfirmDirectSyncOpen(false)}
                className="h-9 cursor-pointer rounded-lg border border-[#cbd5e1] bg-white px-3.5 text-[13px] font-medium text-[#334155] hover:bg-[#f8fafc]"
              >
                ยกเลิก
              </button>
              <button
                type="button"
                onClick={() => void handleConfirmDirectSyncToDrive()}
                className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg bg-[#0f6741] px-4 text-[13px] font-medium text-white hover:bg-[#0b5233]"
              >
                <CloudUpload className="h-4 w-4" />
                <span>ยืนยันส่งเข้า Google Drive</span>
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Work Item Selector + One-Click Submission Settings */}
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
                    {count > 0 ? ` (${count} รายการ)` : ''}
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

        {/* Inline Target Drive Folder, Deadline & Submission Note Form */}
        {selectedItem && (
          <form
            onSubmit={handleSaveSettingDetails}
            className="mt-4 grid grid-cols-1 gap-3 border-t border-[#e2e8f0] pt-4 sm:grid-cols-12"
          >
            <div className="sm:col-span-12">
              <div className="mb-1 flex flex-wrap items-center justify-between gap-2">
                <label
                  htmlFor="tracking-target-drive"
                  className="text-[12.5px] font-medium text-[#1b1b1b]"
                >
                  ลิงก์โฟลเดอร์ Google Drive ปลายทางสำหรับเก็บไฟล์ส่งงาน (โฟลเดอร์เปล่าของใครก็ได้ที่แชร์สิทธิ์ “แก้ไขได้” แล้ว)
                </label>
                {effectiveDriveFolderId && isSafeHttpUrl(effectiveTargetDriveUrl) && (
                  <a
                    href={effectiveTargetDriveUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-[12px] font-medium text-[#0058e0] hover:underline"
                  >
                    <span>เปิดโฟลเดอร์ Drive ปลายทาง</span>
                    <ExternalLink className="h-3 w-3" />
                  </a>
                )}
              </div>
              <input
                id="tracking-target-drive"
                type="url"
                value={targetDriveUrlDraft}
                onChange={(e) => setTargetDriveUrlDraft(e.target.value)}
                placeholder={
                  extractGoogleDriveFolderId(selectedItem.driveUrl)
                    ? `เว้นว่างเพื่อใช้โฟลเดอร์หลักของงาน: ${selectedItem.driveUrl}`
                    : 'https://drive.google.com/drive/folders/...'
                }
                className="h-9 w-full rounded-lg border border-[#cbd5e1] bg-white px-3 text-[13.5px] text-[#1b1b1b] placeholder:text-[#94a3b8] focus:border-[#0058e0] focus:outline-none"
              />
              <p
                className={`mt-1 text-[12px] ${
                  effectiveDriveFolderId && !googleAuth.hasLinkedAccount && !relayIsConnected
                    ? 'font-medium text-[#b45309]'
                    : 'text-[#64748b]'
                }`}
              >
                {targetDriveUrlDraft.trim() && !extractGoogleDriveFolderId(targetDriveUrlDraft)
                  ? 'ลิงก์ต้องเป็นโฟลเดอร์ Google Drive (เช่น https://drive.google.com/drive/folders/...)'
                  : effectiveDriveFolderId
                    ? googleAuth.hasLinkedAccount
                      ? `พร้อมส่งเข้า Google Drive ด้วยบัญชี ${googleAuth.email} — กด “ทดสอบโฟลเดอร์นี้” หรือ “ส่งไฟล์ที่ค้างเข้า Drive” ได้ทันที`
                      : relayIsConnected
                        ? 'เชื่อมต่อตัวช่วย Google Drive พร้อมแล้ว — ไฟล์ที่ครูส่งจะวิ่งเข้าโฟลเดอร์นี้และสร้างโฟลเดอร์ชื่อครูให้อัตโนมัติ'
                        : 'วางลิงก์โฟลเดอร์ Drive แล้ว — กด “เข้าสู่ระบบ Google Drive (เลือกเมลได้)” ด้านบนเพื่อส่งไฟล์เข้าโฟลเดอร์นี้โดยตรง'
                    : 'วางลิงก์โฟลเดอร์ Google Drive เปล่าของใครก็ได้ (แชร์สิทธิ์ “แก้ไขได้ / Editor” ให้บัญชีที่จะใช้ล็อกอิน) เพื่อให้ไฟล์วิ่งเข้า Drive โดยตรง'}
              </p>
            </div>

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
                {savingSetting ? 'กำลังบันทึก...' : 'บันทึกการตั้งค่างานนี้'}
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
          <p className="text-[12.5px] font-medium text-[#64748b]">งานที่ได้รับทั้งหมด</p>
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

      {/* Filter Bar + One-Click ZIP Download & CSV Export */}
      <div className="flex flex-col justify-between gap-3 lg:flex-row lg:items-center">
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

        <div className="flex flex-wrap items-center gap-2">
          {googleAuth.hasLinkedAccount && effectiveDriveFolderId && unsyncedFilesCount > 0 && (
            <button
              type="button"
              onClick={() => setConfirmDirectSyncOpen(true)}
              disabled={syncingDirectDrive}
              className="inline-flex h-10 shrink-0 cursor-pointer items-center gap-1.5 rounded-xl bg-[#0058e0] px-4 text-[13.5px] font-medium whitespace-nowrap text-white transition-colors hover:bg-[#0044b3] disabled:opacity-50"
            >
              <CloudUpload className="h-4 w-4" />
              <span>
                {syncingDirectDrive
                  ? 'กำลังส่งเข้า Drive...'
                  : `ส่งไฟล์ที่ค้างเข้า Drive (${unsyncedFilesCount})`}
              </span>
            </button>
          )}
          {!googleAuth.hasLinkedAccount && relayIsConnected && effectiveDriveFolderId && unsyncedFilesCount > 0 && (
            <button
              type="button"
              onClick={() => void handleSyncToDrive()}
              disabled={syncingDrive}
              className="inline-flex h-10 shrink-0 cursor-pointer items-center gap-1.5 rounded-xl bg-[#0058e0] px-4 text-[13.5px] font-medium whitespace-nowrap text-white transition-colors hover:bg-[#0044b3] disabled:opacity-50"
            >
              <CloudUpload className="h-4 w-4" />
              <span>
                {syncingDrive
                  ? 'กำลังส่งเข้า Drive...'
                  : `ส่งไฟล์ที่ค้างเข้า Drive (${unsyncedFilesCount})`}
              </span>
            </button>
          )}

          <button
            type="button"
            onClick={() => void handleDownloadZip()}
            disabled={!selectedItem || uploadedFilesCount === 0 || downloadingZip}
            title="รวมไฟล์ของครูทุกคนในงานนี้แยกโฟลเดอร์ตามชื่อครูเป็นไฟล์ ZIP เดียว"
            className="inline-flex h-10 shrink-0 cursor-pointer items-center gap-1.5 rounded-xl bg-[#0f6741] px-4 text-[13.5px] font-medium whitespace-nowrap text-white transition-colors hover:bg-[#0b5233] disabled:cursor-not-allowed disabled:opacity-50"
          >
            <FileArchive className="h-4 w-4" />
            <span>
              {downloadingZip
                ? 'กำลังรวมไฟล์...'
                : `ดาวน์โหลดไฟล์ทั้งหมด (.zip${uploadedFilesCount > 0 ? ` · ${uploadedFilesCount}` : ''})`}
            </span>
          </button>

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
                                  {sub.fileName
                                    ? `/${sub.fileName}`
                                    : sub.driveUploaded
                                      ? ' (ส่งเข้า Google Drive)'
                                      : ''}
                                </span>
                              </p>
                              <p className="mt-0.5 text-[12px] text-[#64748b] tabular-nums">
                                {sub.fileSize > 0 && `${formatFileSize(sub.fileSize)} · `}
                                {formatThaiDateTime(sub.submittedAt)}
                                {sub.note && ` · หมายเหตุ: ${sub.note}`}
                              </p>
                            </div>
                            <div className="flex shrink-0 flex-wrap items-center gap-1.5">
                              {isSafeHttpUrl(sub.driveFileUrl) && (
                                <a
                                  href={sub.driveFileUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-1 rounded-lg border border-[#0f6741]/35 bg-[#ecfdf5] px-2 py-1 text-[12px] font-medium text-[#0f6741] hover:bg-[#d1fae5]"
                                >
                                  <ExternalLink className="h-3.5 w-3.5" />
                                  <span>เปิดใน Drive</span>
                                </a>
                              )}
                              {isSafeHttpUrl(sub.driveFolderUrl) && (
                                <a
                                  href={sub.driveFolderUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-1 rounded-lg border border-[#cbd5e1] bg-white px-2 py-1 text-[12px] font-medium text-[#334155] hover:bg-[#f8fafc]"
                                >
                                  <FolderTree className="h-3.5 w-3.5 text-[#0f6741]" />
                                  <span>โฟลเดอร์ Drive</span>
                                </a>
                              )}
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

      {/* Optional Secondary Fallback: Google Apps Script Relay (Collapsed by Default) */}
      <div className="overflow-hidden rounded-xl border border-[#dce3ec] bg-white">
        <div className="flex flex-col justify-between gap-3 px-5 py-3.5 sm:flex-row sm:items-center">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-[14px] font-semibold text-[#334155]">
                ทางเลือกเสริม: ตัวช่วย Google Apps Script (ส่งอัตโนมัติโดยครูไม่ต้องล็อกอิน Google)
              </h3>
              {relayIsConnected && (
                <span className="rounded-lg border border-[#0f6741]/30 bg-[#ecfdf5] px-2 py-0.5 text-[11.5px] font-medium text-[#0f6741]">
                  เปิดใช้งานอยู่
                </span>
              )}
            </div>
            <p className="mt-0.5 text-[12.5px] text-[#64748b]">
              ใช้เฉพาะกรณีต้องการให้ระบบส่งไฟล์เข้า Drive เบื้องหลังแทนครูโดยที่ครูไม่ต้องกดเข้าสู่ระบบ Google Drive เอง
            </p>
          </div>
          <button
            type="button"
            onClick={() => setRelayOpen((prev) => !prev)}
            className="inline-flex h-9 shrink-0 cursor-pointer items-center gap-1.5 rounded-xl border border-[#cbd5e1] bg-white px-3.5 text-[12.5px] font-medium whitespace-nowrap text-[#475569] transition-colors hover:border-[#0058e0] hover:bg-[#eff6ff] hover:text-[#0058e0]"
          >
            <span>{relayOpen ? 'ซ่อนการตั้งค่าเสริม' : 'ตั้งค่า Apps Script'}</span>
            {relayOpen ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
          </button>
        </div>

        {relayOpen && (
          <div className="space-y-4 border-t border-[#e2e8f0] bg-[#f8fafc] p-5">
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
              <div className="space-y-3 rounded-xl border border-[#dce3ec] bg-white p-4 lg:col-span-6">
                <p className="text-[14px] font-semibold text-[#1b1b1b]">
                  ขั้นตอนติดตั้งตัวช่วย Apps Script
                </p>
                <ol className="list-decimal space-y-1.5 pl-5 text-[13px] leading-relaxed text-[#334155]">
                  <li>
                    กดปุ่ม <strong>“คัดลอกโค้ด Apps Script”</strong> แล้วเปิด{' '}
                    <a
                      href="https://script.google.com/home/projects/create"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="font-medium text-[#0058e0] underline"
                    >
                      script.google.com
                    </a>
                  </li>
                  <li>วางโค้ดลงไป บันทึก แล้วกด Deploy → Web app (Execute as: Me, Who has access: Anyone)</li>
                  <li>นำ URL เว็บแอป (ลงท้ายด้วย /exec) มาวางด้านขวาแล้วกดบันทึก</li>
                </ol>
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => void handleCopyScript()}
                    disabled={!relayConfig}
                    className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg bg-[#0058e0] px-3.5 text-[13px] font-medium text-white transition-colors hover:bg-[#0044b3] disabled:opacity-50"
                  >
                    {copiedScript ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                    <span>{copiedScript ? 'คัดลอกโค้ดแล้ว!' : 'คัดลอกโค้ด Apps Script'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowScriptCode((prev) => !prev)}
                    className="h-9 cursor-pointer rounded-lg border border-[#cbd5e1] bg-white px-3 text-[12.5px] font-medium text-[#475569] hover:bg-[#f1f5f9]"
                  >
                    {showScriptCode ? 'ซ่อนโค้ด' : 'ดูโค้ดตัวอย่าง'}
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleRotateSecret()}
                    disabled={savingRelay}
                    className="inline-flex h-9 cursor-pointer items-center gap-1 rounded-lg border border-[#cbd5e1] bg-white px-3 text-[12.5px] font-medium text-[#475569] hover:bg-[#f1f5f9] disabled:opacity-50"
                  >
                    <KeyRound className="h-3.5 w-3.5" />
                    <span>สร้างรหัสลับใหม่</span>
                  </button>
                </div>
                {showScriptCode && (
                  <pre className="max-h-52 overflow-auto rounded-lg border border-[#cbd5e1] bg-[#0f172a] p-3 font-mono text-[11.5px] leading-relaxed text-[#e2e8f0]">
                    {appsScriptCode}
                  </pre>
                )}
              </div>

              <form
                onSubmit={handleSaveRelay}
                className="flex flex-col justify-between space-y-3 rounded-xl border border-[#dce3ec] bg-white p-4 lg:col-span-6"
              >
                <div className="space-y-3">
                  <div>
                    <label
                      htmlFor="relay-webapp-url"
                      className="mb-1.5 block text-[13.5px] font-semibold text-[#1b1b1b]"
                    >
                      ลิงก์เว็บแอป Google Apps Script (ลงท้ายด้วย /exec)
                    </label>
                    <input
                      id="relay-webapp-url"
                      type="url"
                      value={relayWebAppUrl}
                      onChange={(e) => {
                        const val = e.target.value;
                        setRelayWebAppUrl(val);
                        if (isValidAppsScriptExecUrl(val)) {
                          setRelayEnabled(true);
                        }
                      }}
                      placeholder="https://script.google.com/macros/s/.../exec"
                      className="h-10 w-full rounded-xl border border-[#cbd5e1] bg-white px-3.5 text-[13.5px] text-[#1b1b1b] placeholder:text-[#94a3b8] focus:border-[#0058e0] focus:outline-none"
                    />
                    {relayWebAppUrl.trim() && !isValidAppsScriptExecUrl(relayWebAppUrl) && (
                      <p className="mt-1 text-[12px] text-[#b91c1c]">
                        ลิงก์ต้องขึ้นต้นด้วย https://script.google.com/macros/s/... และลงท้ายด้วย /exec
                      </p>
                    )}
                  </div>

                  <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-[#e2e8f0] bg-[#f8fafc] p-3 text-[13.5px] text-[#1b1b1b]">
                    <input
                      type="checkbox"
                      checked={relayEnabled}
                      onChange={(e) => setRelayEnabled(e.target.checked)}
                      className="mt-0.5 h-4 w-4 accent-[#0f6741]"
                    />
                    <span>
                      <strong className="block font-medium text-[#0f6741]">
                        เปิดใช้งานตัวช่วย Google Apps Script
                      </strong>
                      <span className="text-[12px] text-[#64748b]">
                        ส่งไฟล์เบื้องหลังอัตโนมัติสำหรับครูที่ไม่ได้เข้าสู่ระบบ Google Drive
                      </span>
                    </span>
                  </label>

                  {relayTestResult && (
                    <div
                      role="status"
                      className={`rounded-xl border px-3.5 py-2.5 text-[13px] ${
                        relayTestResult.ok
                          ? 'border-[#0f6741]/30 bg-[#ecfdf5] text-[#0f6741]'
                          : 'border-[#fecaca] bg-[#fef2f2] text-[#b91c1c]'
                      }`}
                    >
                      {relayTestResult.message}
                    </div>
                  )}
                </div>

                <div className="flex flex-wrap items-center justify-end gap-2 border-t border-[#e2e8f0] pt-3">
                  <button
                    type="button"
                    onClick={() => void handleTestRelay()}
                    disabled={testingRelay || !relayWebAppUrl.trim()}
                    className="h-9 cursor-pointer rounded-xl border border-[#cbd5e1] bg-white px-4 text-[13px] font-medium text-[#1b1b1b] transition-colors hover:border-[#0058e0] hover:bg-[#eff6ff] hover:text-[#0058e0] disabled:opacity-50"
                  >
                    {testingRelay ? 'กำลังทดสอบ...' : 'ทดสอบการเชื่อมต่อ'}
                  </button>
                  <button
                    type="submit"
                    disabled={savingRelay}
                    className="h-9 cursor-pointer rounded-xl bg-[#0f6741] px-4 text-[13px] font-medium text-white transition-colors hover:bg-[#0b5233] disabled:opacity-50"
                  >
                    {savingRelay ? 'กำลังบันทึก...' : 'บันทึกตัวช่วยเสริม'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
