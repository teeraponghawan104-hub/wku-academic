import React, { useEffect, useState } from 'react';
import { Eye, EyeOff, X } from 'lucide-react';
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

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onBack();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onBack]);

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
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 text-[#1b1b1b] backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="admin-login-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          onBack();
        }
      }}
    >
      <div className="w-full max-w-md overflow-hidden rounded-2xl border border-[#dce3ec] bg-white shadow-[0_24px_48px_-12px_rgba(8,29,71,0.35)]">
        <div className="flex items-center justify-between gap-3 border-b-[3px] border-[#0058e0] bg-[#0099ff] px-6 py-4 text-white">
          <div className="flex items-center gap-3.5">
            <SchoolCrest
              logoUrl={settings.logoUrl}
              shortName={settings.schoolShortName}
              size={52}
              inverted
            />
            <div>
              <h1 id="admin-login-title" className="font-display text-[20px] leading-[28px] font-bold text-white">
                เข้าสู่ระบบผู้ดูแล
              </h1>
              <p className="mt-0.5 text-[13px] leading-[18px] text-white/95">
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
              className="h-10 w-full rounded-xl border border-[#cbd5e1] bg-[#f8fafc] px-4 text-[15px] leading-[24px] text-[#1b1b1b] transition-colors focus:border-[#0058e0] focus:bg-white focus:outline-none"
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
              ยกเลิก / กลับหน้าเว็บ
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="h-10 flex-1 cursor-pointer rounded-xl bg-[#0058e0] px-4 text-[15px] leading-[24px] font-medium text-white transition-colors duration-150 hover:bg-[#0044b3] disabled:opacity-60"
            >
              {submitting ? 'กำลังตรวจสอบ...' : 'เข้าสู่ระบบ'}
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
      </div>
    </div>
  );
}
