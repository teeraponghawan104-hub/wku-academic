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
    <div className="flex min-h-screen flex-col justify-center bg-[#F4F7FB] px-4 py-8 text-[#0B2149]">
      <div className="mx-auto w-full max-w-md">
        <button
          type="button"
          onClick={onBack}
          className="mb-4 inline-flex cursor-pointer items-center gap-2 text-[14px] leading-[20px] font-medium text-[#47608E] transition-colors duration-150 hover:text-[#15429C]"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>กลับหน้าหลัก</span>
        </button>

        <div className="overflow-hidden rounded-2xl border border-[#DCE4F2] bg-white shadow-[0_12px_32px_-12px_rgba(11,37,89,0.16)]">
          <div className="border-b-[3px] border-[#EAB308] bg-gradient-to-br from-[#081D47] via-[#0B2559] to-[#133B8A] px-6 py-5 text-white">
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
                <p className="mt-0.5 text-[13px] leading-[18px] text-blue-100/90">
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
              <label className="mb-1.5 block text-[14px] leading-[20px] font-medium text-[#0B2149]">
                ชื่อผู้ใช้
              </label>
              <input
                type="text"
                required
                autoComplete="username"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                className="h-10 w-full rounded-xl border border-[#D4DFEF] bg-[#F8FAFD] px-4 text-[15px] leading-[24px] text-[#0B2149] transition-colors focus:border-[#15429C] focus:bg-white focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-[14px] leading-[20px] font-medium text-[#0B2149]">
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
                  className="h-10 w-full rounded-xl border border-[#D4DFEF] bg-[#F8FAFD] pr-10 pl-4 text-[15px] leading-[24px] text-[#0B2149] placeholder:text-[#6B7FA3] transition-colors focus:border-[#15429C] focus:bg-white focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'ซ่อนรหัสผ่าน' : 'แสดงรหัสผ่าน'}
                  className="absolute top-1/2 right-2 -translate-y-1/2 cursor-pointer rounded-lg p-2 text-[#5B7096] hover:text-[#0B2149]"
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="h-10 w-full cursor-pointer rounded-xl bg-[#15429C] px-4 text-[15px] leading-[24px] font-medium text-white transition-colors duration-150 hover:bg-[#0F337A] disabled:opacity-60"
            >
              {submitting ? 'กำลังตรวจสอบ...' : 'เข้าสู่ระบบ'}
            </button>

            {isDefaultPassword &&
              (window.location.hostname === 'localhost' ||
                window.location.hostname === '127.0.0.1') && (
                <div className="rounded-xl border border-[#DCE4F2] bg-[#F4F7FB] p-4 text-[14px] leading-[20px] text-[#0B2149]">
                  <p className="font-semibold">บัญชีเริ่มต้นสำหรับเครื่องนี้</p>
                  <p className="mt-1 text-[#47608E]">
                    ชื่อผู้ใช้: <code className="font-semibold text-[#0B2149]">admin</code> •
                    รหัสผ่าน: <code className="font-semibold text-[#0B2149]">wko2520</code>
                  </p>
                </div>
              )}
          </form>
        </div>
      </div>
    </div>
  );
}
