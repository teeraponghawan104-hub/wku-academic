import React, { useRef, useState } from 'react';
import { Image as ImageIcon, Loader2, Trash2, Upload } from 'lucide-react';
import { api } from '../lib/api';

interface ImageUploadFieldProps {
  label: string;
  value: string;
  onChange: (nextUrl: string) => void;
  folder: string;
  hint?: string;
  shape?: 'square' | 'circle' | 'banner';
  placeholder?: string;
}

function resolvePreviewUrl(raw: string): string {
  const clean = raw.trim();
  if (!clean) return '';
  if (clean.startsWith('/') && !clean.startsWith('//')) {
    const base = (import.meta.env.BASE_URL || '/').replace(/\/$/, '');
    return `${base}${clean}`;
  }
  return clean;
}

export function ImageUploadField({
  label,
  value,
  onChange,
  folder,
  hint,
  shape = 'square',
  placeholder = 'หรือวางลิงก์รูปภาพ https://...',
}: ImageUploadFieldProps) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError('');
    setUploading(true);
    try {
      const publicUrl = await api.uploadImage(file, folder, {
        preserveOriginal: shape === 'banner' || folder === 'branding',
      });
      onChange(publicUrl);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'อัปโหลดรูปไม่สำเร็จ');
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  const previewUrl = resolvePreviewUrl(value);
  const previewBoxClass =
    shape === 'circle'
      ? 'h-16 w-16 rounded-full'
      : shape === 'banner'
        ? 'h-16 w-28 rounded-xl'
        : 'h-16 w-16 rounded-xl';

  return (
    <div className="space-y-2">
      <label className="block text-[14px] leading-[20px] font-medium text-[#1b1b1b]">
        {label}
      </label>

      <div className="flex flex-col gap-3 rounded-xl border border-[#dce3ec] bg-[#f8fafc] p-3 sm:flex-row sm:items-center">
        <div
          className={`flex shrink-0 items-center justify-center overflow-hidden border border-[#cbd5e1] bg-white ${previewBoxClass}`}
        >
          {previewUrl ? (
            <img
              src={previewUrl}
              alt={label}
              className={`h-full w-full ${shape === 'square' ? 'object-contain p-1' : 'object-cover'}`}
            />
          ) : (
            <ImageIcon className="h-6 w-6 text-[#94a3b8]" />
          )}
        </div>

        <div className="min-w-0 flex-1 space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={uploading}
              onClick={() => fileRef.current?.click()}
              className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg bg-[#0058e0] px-3 text-[13px] font-medium text-white transition-colors hover:bg-[#0044b3] disabled:opacity-60"
            >
              {uploading ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Upload className="h-4 w-4" />
              )}
              <span>{uploading ? 'กำลังอัปโหลด...' : 'อัปโหลดรูปภาพ'}</span>
            </button>

            {value && (
              <button
                type="button"
                disabled={uploading}
                onClick={() => onChange('')}
                className="inline-flex h-9 cursor-pointer items-center gap-1 rounded-lg border border-[#FECACA] bg-white px-2.5 text-[13px] font-medium text-[#B91C1C] transition-colors hover:bg-[#FEF2F2]"
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>ลบรูป</span>
              </button>
            )}

            <input
              ref={fileRef}
              type="file"
              accept="image/jpeg,image/png,image/webp,image/gif,image/svg+xml"
              onChange={handleFileChange}
              className="hidden"
            />
          </div>

          <input
            type="text"
            value={value}
            onChange={(e) => onChange(e.target.value)}
            placeholder={placeholder}
            className="h-9 w-full rounded-lg border border-[#cbd5e1] bg-white px-3 text-[13px] text-[#1b1b1b] placeholder:text-[#94a3b8] focus:border-[#0058e0] focus:outline-none"
          />

          {hint && <p className="text-[12px] text-[#64748b]">{hint}</p>}
          {error && <p className="text-[12px] font-medium text-[#B91C1C]">{error}</p>}
        </div>
      </div>
    </div>
  );
}
