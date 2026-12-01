import React, { useState } from 'react';
import { ArrowLeft, Eye, EyeOff } from 'lucide-react';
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
    <div className="flex min-h-screen flex-col justify-center bg-[#f8fafc] px-4 py-8 text-[#1b1b1b]">
      <div className="mx-auto w-full max-w-md">
        <button
          type="button"
          onClick={onBack}
          className="mb-4 inline-flex cursor-pointer items-center gap-2 text-[14px] leading-[20px] font-medium text-[#47608E] transition-colors duration-150 hover:text-[#0058e0]"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>กลับหน้าหลัก</span>
        </button>

        <div className="overflow-hidden rounded-2xl border border-[#dce3ec] bg-white shadow-[0_12px_32px_-12px_rgba(11,37,89,0.16)]">
          <div className="border-b-[3px] border-[#0058e0] bg-[#0099ff] px-6 py-5 text-white">
            <div className="flex items-center gap-4">
              <SchoolCrest
                logoUrl={settings.logoUrl}
                shortName={settings.schoolShortName}
                size={56}
                inverted
              />
              <div>
                <h1 className="font-display text-[20px] leading-[28px] font-bold text-white">
                  เข้าสู่ระบบผู้ดูแล
                </h1>
                <p className="mt-0.5 text-[13px] leading-[18px] text-white/95">
                  {settings.departmentName} {settings.schoolName}
                </p>
              </div>
            </div>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4 p-6">
            {error && (
              <div className="rounded-xl border border-[#FECACA] bg-[#FEF2F2] px-4 py-2.5 text-[14px] leading-[20px] text-[#B91C1C]">
                {error}
              </div>
            )}

            <div>
              <label className="mb-1.5 block text-[14px] leading-[20px] font-medium text-[#1b1b1b]">
                ชื่อผู้ใช้
              </label>
              <input
                type="text"
                required
                autoComplete="username"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                className="h-10 w-full rounded-xl border border-[#cbd5e1] bg-[#F8FAFD] px-4 text-[15px] leading-[24px] text-[#1b1b1b] transition-colors focus:border-[#0058e0] focus:bg-white focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-[14px] leading-[20px] font-medium text-[#1b1b1b]">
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
                  className="h-10 w-full rounded-xl border border-[#cbd5e1] bg-[#F8FAFD] pr-10 pl-4 text-[15px] leading-[24px] text-[#1b1b1b] placeholder:text-[#6B7FA3] transition-colors focus:border-[#0058e0] focus:bg-white focus:outline-none"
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

            <button
              type="submit"
              disabled={submitting}
              className="h-10 w-full cursor-pointer rounded-xl bg-[#0058e0] px-4 text-[15px] leading-[24px] font-medium text-white transition-colors duration-150 hover:bg-[#0044b3] disabled:opacity-60"
            >
              {submitting ? 'กำลังตรวจสอบ...' : 'เข้าสู่ระบบ'}
            </button>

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
        </div>
      </div>
    </div>
  );
}
