import React, { useState } from 'react';
import { ArrowLeft, Eye, EyeOff, KeyRound, ShieldCheck } from 'lucide-react';
import type { PortalSettings } from '../types';
import { SchoolCrest } from '../lib/icons';
import { api } from '../lib/api';

interface AdminLoginProps {
  settings: PortalSettings;
  isDefaultPassword: boolean;
  onSuccess: () => void;
  onBack: () => void;
}

export function AdminLogin({
  settings,
  isDefaultPassword,
  onSuccess,
  onBack,
}: AdminLoginProps) {
  const [username, setUsername] = useState('admin');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await api.login(username, password);
      onSuccess();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'ไม่สามารถเข้าสู่ระบบได้');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[#F3F6FB] px-4 py-10">
      <div className="w-full max-w-md">
        <button
          type="button"
          onClick={onBack}
          className="mb-4 inline-flex cursor-pointer items-center gap-1.5 text-[13.5px] font-medium text-[#475569] transition-colors duration-150 hover:text-[#0F2147]"
        >
          <ArrowLeft className="h-4 w-4" />
          กลับหน้าแรก
        </button>

        <div className="overflow-hidden rounded-xl border border-[#DCE4F0] bg-white shadow-sm">
          {/* Clean White Card Header */}
          <div className="border-b border-[#E5EAF2] px-6 py-4">
            <div className="flex items-center gap-3.5">
              <SchoolCrest
                logoUrl={settings.logoUrl}
                shortName={settings.schoolShortName}
                size={48}
              />
              <div>
                <h1 className="font-heading text-[1.12rem] font-bold text-[#0B2559]">
                  เข้าสู่หน้าแอดมิน
                </h1>
                <p className="text-[13px] text-[#64748B]">{settings.schoolName}</p>
              </div>
            </div>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4 p-6">
            <p className="text-[13.5px] text-[#475569]">
              เข้าสู่ระบบเพื่อจัดการปุ่มงานและลิงก์ Google Drive
            </p>

            {error && (
              <div className="rounded-lg border border-[#FECACA] bg-[#FEF2F2] px-3 py-2 text-[13px] text-[#B91C1C]">
                {error}
              </div>
            )}

            <div className="space-y-3.5">
              <div>
                <label className="mb-1.5 block text-[13px] font-medium text-[#1E293B]">
                  ชื่อผู้ใช้
                </label>
                <input
                  type="text"
                  required
                  autoComplete="username"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  className="h-10 w-full rounded-lg border border-[#CFD8E6] bg-white px-3 text-[14px] text-[#0F2147] focus:border-[#143E96] focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-[13px] font-medium text-[#1E293B]">
                  รหัสผ่าน
                </label>
                <div className="relative">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="กรอกรหัสผ่าน"
                    className="h-10 w-full rounded-lg border border-[#CFD8E6] bg-white pr-10 pl-3 text-[14px] text-[#0F2147] focus:border-[#143E96] focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'ซ่อนรหัสผ่าน' : 'แสดงรหัสผ่าน'}
                    className="absolute top-1/2 right-2 -translate-y-1/2 cursor-pointer rounded p-1.5 text-[#64748B] hover:text-[#0F2147]"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="flex h-10 w-full cursor-pointer items-center justify-center gap-2 rounded-lg bg-[#0B2559] px-4 text-[14px] font-semibold text-white transition-colors duration-150 hover:bg-[#143E96] disabled:opacity-60"
            >
              <KeyRound className="h-4 w-4" />
              <span>{submitting ? 'กำลังเข้าสู่ระบบ...' : 'เข้าสู่ระบบ'}</span>
            </button>

            {isDefaultPassword &&
              (window.location.hostname === 'localhost' ||
                window.location.hostname === '127.0.0.1') && (
              <div className="rounded-lg border border-[#D4E4FC] bg-[#F3F7FE] px-3.5 py-2.5 text-[12.5px] leading-relaxed text-[#1E3A6E]">
                <div className="flex items-center gap-1.5 font-semibold text-[#143E96]">
                  <ShieldCheck className="h-4 w-4" />
                  รหัสผ่านเริ่มต้น
                </div>
                <p className="mt-0.5">
                  ชื่อผู้ใช้: <code className="rounded bg-white px-1.5 py-0.5 font-semibold text-[#0F2147]">admin</code>{' '}
                  • รหัสผ่าน: <code className="rounded bg-white px-1.5 py-0.5 font-semibold text-[#0F2147]">wko2520</code>
                </p>
              </div>
            )}
          </form>
        </div>
      </div>
    </div>
  );
}
