import React, { useEffect, useMemo, useState } from 'react';
import { Eye, EyeOff, ShieldCheck, UserCheck, X } from 'lucide-react';
import type { AuthRole, PortalSettings, PortalUnit } from '../types';
import { SchoolCrest } from '../lib/icons';
import { api } from '../lib/api';

interface AdminLoginProps {
  settings: PortalSettings;
  units: PortalUnit[];
  isDefaultPassword: boolean;
  pendingSubmitItemTitle?: string | null;
  onSuccess: (role: Exclude<AuthRole, null>) => void;
  onBack: () => void;
}

type LoginTab = 'teacher' | 'admin';

export function AdminLogin({
  settings,
  units,
  isDefaultPassword,
  pendingSubmitItemTitle,
  onSuccess,
  onBack,
}: AdminLoginProps) {
  const unitGroupsWithMembers = useMemo(
    () => units.filter((u) => u.members.length > 0),
    [units],
  );

  const allMembers = useMemo(
    () =>
      unitGroupsWithMembers.flatMap((u) =>
        u.members.map((m) => ({
          ...m,
          unitName: u.shortName || u.name,
        })),
      ),
    [unitGroupsWithMembers],
  );

  const [tab, setTab] = useState<LoginTab>(
    pendingSubmitItemTitle || allMembers.length > 0 ? 'teacher' : 'admin',
  );

  // Teacher login state
  const [selectedMemberId, setSelectedMemberId] = useState<string>(() => {
    const firstEnabled = allMembers.find((m) => m.hasLogin);
    return firstEnabled?.id || allMembers[0]?.id || '';
  });
  const [teacherPin, setTeacherPin] = useState('');
  const [showTeacherPin, setShowTeacherPin] = useState(false);

  // Admin login state
  const [username, setUsername] = useState('admin');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (pendingSubmitItemTitle) {
      setTab('teacher');
    }
  }, [pendingSubmitItemTitle]);

  useEffect(() => {
    if (!selectedMemberId && allMembers.length > 0) {
      const firstEnabled = allMembers.find((m) => m.hasLogin);
      setSelectedMemberId(firstEnabled?.id || allMembers[0].id);
    }
  }, [selectedMemberId, allMembers]);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onBack();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onBack]);

  const selectedMember = useMemo(
    () => allMembers.find((m) => m.id === selectedMemberId) || null,
    [allMembers, selectedMemberId],
  );

  const handleTeacherSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await api.loginTeacher(selectedMemberId, teacherPin);
      onSuccess('teacher');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'ไม่สามารถเข้าสู่ระบบได้');
    } finally {
      setSubmitting(false);
    }
  };

  const handleAdminSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await api.login(username, password);
      onSuccess('admin');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'ไม่สามารถเข้าสู่ระบบได้');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 text-[#1b1b1b] backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="portal-login-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          onBack();
        }
      }}
    >
      <div className="w-full max-w-md overflow-hidden rounded-2xl border border-[#dce3ec] bg-white shadow-[0_24px_48px_-12px_rgba(8,29,71,0.35)]">
        {/* Header */}
        <div className="flex items-center justify-between gap-3 border-b-[3px] border-[#0058e0] bg-[#0099ff] px-6 py-4 text-white">
          <div className="flex items-center gap-3.5">
            <SchoolCrest
              logoUrl={settings.logoUrl}
              shortName={settings.schoolShortName}
              size={50}
              inverted
            />
            <div>
              <h1
                id="portal-login-title"
                className="font-display text-[19px] leading-[26px] font-bold text-white"
              >
                เข้าสู่ระบบงานวิชาการ
              </h1>
              <p className="mt-0.5 text-[12.5px] leading-[18px] text-white/95">
                {settings.departmentName} {settings.schoolName}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onBack}
            aria-label="ปิดหน้าต่างเข้าสู่ระบบ"
            className="cursor-pointer rounded-lg p-1.5 text-white/90 transition-colors hover:bg-white/20 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Role Tabs: Teacher vs Admin */}
        <div className="grid grid-cols-2 border-b border-[#dce3ec] bg-[#f8fafc] p-1.5">
          <button
            type="button"
            onClick={() => {
              setTab('teacher');
              setError('');
            }}
            className={`flex cursor-pointer items-center justify-center gap-1.5 rounded-xl py-2.5 text-[14px] font-semibold transition-colors ${
              tab === 'teacher'
                ? 'bg-white text-[#0058e0] shadow-xs ring-1 ring-[#dce3ec]'
                : 'text-[#64748b] hover:text-[#1b1b1b]'
            }`}
          >
            <UserCheck className="h-4 w-4" />
            <span>สำหรับครู</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setTab('admin');
              setError('');
            }}
            className={`flex cursor-pointer items-center justify-center gap-1.5 rounded-xl py-2.5 text-[14px] font-semibold transition-colors ${
              tab === 'admin'
                ? 'bg-white text-[#0058e0] shadow-xs ring-1 ring-[#dce3ec]'
                : 'text-[#64748b] hover:text-[#1b1b1b]'
            }`}
          >
            <ShieldCheck className="h-4 w-4" />
            <span>ผู้ดูแลระบบ (Admin)</span>
          </button>
        </div>

        {/* TAB 1: TEACHER LOGIN */}
        {tab === 'teacher' && (
          <form onSubmit={handleTeacherSubmit} className="space-y-4 p-6">
            {pendingSubmitItemTitle ? (
              <div className="rounded-xl border border-[#bfdbfe] bg-[#eff6ff] px-3.5 py-2.5 text-[13px] leading-[19px] text-[#1e3a8a]">
                เข้าสู่ระบบครูเพื่อส่งงาน <strong>“{pendingSubmitItemTitle}”</strong> — ระบบจะระบุชื่อคุณครูและจัดโฟลเดอร์ย่อยให้อัตโนมัติ
              </div>
            ) : (
              <p className="text-[13px] leading-[19px] text-[#475569]">
                เลือกชื่อของคุณครูและกรอกรหัสผ่านที่ได้รับจากผู้ดูแลระบบ เพื่อส่งงานและจัดการข้อมูลของตนเอง
              </p>
            )}

            {error && (
              <div className="rounded-xl border border-[#FECACA] bg-[#FEF2F2] px-4 py-2.5 text-[13.5px] leading-[20px] text-[#B91C1C]">
                {error}
              </div>
            )}

            {allMembers.length > 0 ? (
              <>
                <div>
                  <label
                    htmlFor="teacher-select"
                    className="mb-1.5 block text-[14px] leading-[20px] font-medium text-[#1b1b1b]"
                  >
                    เลือกชื่อคุณครู
                  </label>
                  <select
                    id="teacher-select"
                    required
                    value={selectedMemberId}
                    onChange={(e) => {
                      setSelectedMemberId(e.target.value);
                      setError('');
                    }}
                    className="h-11 w-full rounded-xl border border-[#cbd5e1] bg-[#f8fafc] px-3.5 text-[15px] text-[#1b1b1b] transition-colors focus:border-[#0058e0] focus:bg-white focus:outline-none"
                  >
                    {unitGroupsWithMembers.map((unit) => (
                      <optgroup key={unit.id} label={unit.name}>
                        {unit.members.map((m) => (
                          <option key={m.id} value={m.id}>
                            {m.fullName} {m.hasLogin ? '(พร้อมเข้าสู่ระบบ)' : '(ยังไม่ตั้งรหัส)'}
                          </option>
                        ))}
                      </optgroup>
                    ))}
                  </select>
                </div>

                {selectedMember && !selectedMember.hasLogin && (
                  <div className="rounded-xl border border-[#FDE68A] bg-[#FFFBEB] px-3.5 py-2.5 text-[13px] leading-[19px] text-[#92400E]">
                    รายชื่อนี้ยังไม่ได้ตั้งรหัสผ่านสำหรับครู กรุณาแจ้งผู้ดูแลระบบตั้งรหัสให้ก่อนครับ
                  </div>
                )}

                <div>
                  <label
                    htmlFor="teacher-pin"
                    className="mb-1.5 block text-[14px] leading-[20px] font-medium text-[#1b1b1b]"
                  >
                    รหัสผ่านครู (PIN)
                  </label>
                  <div className="relative">
                    <input
                      id="teacher-pin"
                      type={showTeacherPin ? 'text' : 'password'}
                      required
                      minLength={4}
                      maxLength={24}
                      autoComplete="current-password"
                      value={teacherPin}
                      onChange={(e) => setTeacherPin(e.target.value)}
                      placeholder="กรอกรหัสผ่านที่ได้รับ"
                      className="h-11 w-full rounded-xl border border-[#cbd5e1] bg-[#f8fafc] pr-10 pl-4 text-[15px] text-[#1b1b1b] placeholder:text-[#6B7FA3] transition-colors focus:border-[#0058e0] focus:bg-white focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => setShowTeacherPin((prev) => !prev)}
                      aria-label={showTeacherPin ? 'ซ่อนรหัสผ่าน' : 'แสดงรหัสผ่าน'}
                      className="absolute top-1/2 right-2 -translate-y-1/2 cursor-pointer rounded-lg p-2 text-[#64748b] hover:text-[#1b1b1b]"
                    >
                      {showTeacherPin ? (
                        <EyeOff className="h-4 w-4" />
                      ) : (
                        <Eye className="h-4 w-4" />
                      )}
                    </button>
                  </div>
                </div>

                <div className="flex gap-2.5 pt-1">
                  <button
                    type="button"
                    onClick={onBack}
                    className="h-10 cursor-pointer rounded-xl border border-[#cbd5e1] bg-white px-4 text-[14px] font-medium text-[#1b1b1b] transition-colors hover:bg-[#f8fafc]"
                  >
                    ยกเลิก
                  </button>
                  <button
                    type="submit"
                    disabled={submitting || (selectedMember ? !selectedMember.hasLogin : false)}
                    className="h-10 flex-1 cursor-pointer rounded-xl bg-[#0058e0] px-4 text-[15px] font-medium text-white transition-colors hover:bg-[#0044b3] disabled:opacity-55"
                  >
                    {submitting ? 'กำลังตรวจสอบ...' : 'เข้าสู่ระบบครู'}
                  </button>
                </div>
              </>
            ) : (
              <div className="space-y-3 rounded-xl border border-[#dce3ec] bg-[#f8fafc] p-4 text-center text-[13.5px] text-[#475569]">
                <p>ยังไม่มีรายชื่อครูในระบบ กรุณาให้ผู้ดูแลระบบเพิ่มรายชื่อและตั้งรหัสครูในหน้าแอดมินก่อน</p>
                <button
                  type="button"
                  onClick={() => setTab('admin')}
                  className="cursor-pointer font-semibold text-[#0058e0] hover:underline"
                >
                  ไปที่แท็บผู้ดูแลระบบ (Admin)
                </button>
              </div>
            )}
          </form>
        )}

        {/* TAB 2: ADMIN LOGIN */}
        {tab === 'admin' && (
          <form onSubmit={handleAdminSubmit} className="space-y-4 p-6">
            {error && (
              <div className="rounded-xl border border-[#FECACA] bg-[#FEF2F2] px-4 py-2.5 text-[13.5px] leading-[20px] text-[#B91C1C]">
                {error}
              </div>
            )}

            <div>
              <label
                htmlFor="admin-username"
                className="mb-1.5 block text-[14px] leading-[20px] font-medium text-[#1b1b1b]"
              >
                ชื่อผู้ใช้ผู้ดูแล
              </label>
              <input
                id="admin-username"
                type="text"
                required
                autoComplete="username"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                className="h-10 w-full rounded-xl border border-[#cbd5e1] bg-[#f8fafc] px-4 text-[15px] leading-[24px] text-[#1b1b1b] transition-colors focus:border-[#0058e0] focus:bg-white focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="admin-password"
                className="mb-1.5 block text-[14px] leading-[20px] font-medium text-[#1b1b1b]"
              >
                รหัสผ่าน
              </label>
              <div className="relative">
                <input
                  id="admin-password"
                  type={showPassword ? 'text' : 'password'}
                  required
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="กรอกรหัสผ่านผู้ดูแลระบบ"
                  className="h-10 w-full rounded-xl border border-[#cbd5e1] bg-[#f8fafc] pr-10 pl-4 text-[15px] leading-[24px] text-[#1b1b1b] placeholder:text-[#6B7FA3] transition-colors focus:border-[#0058e0] focus:bg-white focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'ซ่อนรหัสผ่าน' : 'แสดงรหัสผ่าน'}
                  className="absolute top-1/2 right-2 -translate-y-1/2 cursor-pointer rounded-lg p-2 text-[#64748b] hover:text-[#1b1b1b]"
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            <div className="flex gap-2.5 pt-1">
              <button
                type="button"
                onClick={onBack}
                className="h-10 cursor-pointer rounded-xl border border-[#cbd5e1] bg-white px-4 text-[14px] font-medium text-[#1b1b1b] transition-colors hover:bg-[#f8fafc]"
              >
                ยกเลิก
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="h-10 flex-1 cursor-pointer rounded-xl bg-[#0058e0] px-4 text-[15px] leading-[24px] font-medium text-white transition-colors duration-150 hover:bg-[#0044b3] disabled:opacity-60"
              >
                {submitting ? 'กำลังตรวจสอบ...' : 'เข้าสู่ระบบแอดมิน'}
              </button>
            </div>

            {isDefaultPassword &&
              (window.location.hostname === 'localhost' ||
                window.location.hostname === '127.0.0.1') && (
                <div className="rounded-xl border border-[#dce3ec] bg-[#f8fafc] p-4 text-[14px] leading-[20px] text-[#1b1b1b]">
                  <p className="font-semibold">บัญชีเริ่มต้นสำหรับเครื่องนี้</p>
                  <p className="mt-1 text-[#47608E]">
                    ชื่อผู้ใช้: <code className="font-semibold text-[#1b1b1b]">admin</code> •
                    รหัสผ่าน: <code className="font-semibold text-[#1b1b1b]">wko2520</code>
                  </p>
                </div>
              )}
          </form>
        )}
      </div>
    </div>
  );
}
