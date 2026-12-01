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
    <div className="flex min-h-screen flex-col justify-center bg-[#f6f5f1] px-4 py-8 text-[#1f2933]">
      <div className="mx-auto w-full max-w-md">
        <button
          type="button"
          onClick={onBack}
          className="mb-4 inline-flex cursor-pointer items-center gap-2 text-[14px] leading-[20px] font-medium text-[#667085] transition-colors duration-150 hover:text-[#1f2933]"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>กลับหน้าหลัก</span>
        </button>

        <div className="rounded-[6px] border border-[#dcdad3] bg-white">
          <div className="border-b border-[#dcdad3] px-6 py-4">
            <div className="flex items-center gap-4">
              <SchoolCrest
                logoUrl={settings.logoUrl}
                shortName={settings.schoolShortName}
                size={48}
              />
              <div>
                <h1 className="text-[24px] leading-[32px] font-semibold text-[#1f2933]">
                  เข้าสู่ระบบผู้ดูแล
                </h1>
                <p className="mt-1 text-[14px] leading-[20px] text-[#667085]">
                  {settings.departmentName} {settings.schoolName}
                </p>
              </div>
            </div>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4 p-6">
            {error && (
              <div className="rounded-[6px] border border-[#f5c2c0] bg-[#fef3f2] px-4 py-2 text-[14px] leading-[20px] text-[#b42318]">
                {error}
              </div>
            )}

            <div>
              <label className="mb-2 block text-[14px] leading-[20px] font-medium text-[#1f2933]">
                ชื่อผู้ใช้
              </label>
              <input
                type="text"
                required
                autoComplete="username"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                className="h-10 w-full rounded-[6px] border border-[#c8c5bc] bg-white px-4 text-[16px] leading-[24px] text-[#1f2933] focus:border-[#0f766e] focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-2 block text-[14px] leading-[20px] font-medium text-[#1f2933]">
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
                  className="h-10 w-full rounded-[6px] border border-[#c8c5bc] bg-white pr-10 pl-4 text-[16px] leading-[24px] text-[#1f2933] placeholder:text-[#667085] focus:border-[#0f766e] focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'ซ่อนรหัสผ่าน' : 'แสดงรหัสผ่าน'}
                  className="absolute top-1/2 right-2 -translate-y-1/2 cursor-pointer rounded-[4px] p-2 text-[#667085] hover:text-[#1f2933]"
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="h-10 w-full cursor-pointer rounded-[6px] bg-[#0f766e] px-4 text-[16px] leading-[24px] font-medium text-white transition-colors duration-150 hover:bg-[#115e59] disabled:opacity-60"
            >
              {submitting ? 'กำลังตรวจสอบ...' : 'เข้าสู่ระบบ'}
            </button>

            {isDefaultPassword &&
              (window.location.hostname === 'localhost' ||
                window.location.hostname === '127.0.0.1') && (
                <div className="rounded-[6px] border border-[#dcdad3] bg-[#f6f5f1] p-4 text-[14px] leading-[20px] text-[#1f2933]">
                  <p className="font-semibold">บัญชีเริ่มต้นสำหรับเครื่องนี้</p>
                  <p className="mt-1 text-[#667085]">
                    ชื่อผู้ใช้: <code className="font-semibold text-[#1f2933]">admin</code> •
                    รหัสผ่าน: <code className="font-semibold text-[#1f2933]">wko2520</code>
                  </p>
                </div>
              )}
          </form>
        </div>
      </div>
    </div>
  );
}
