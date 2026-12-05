import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Image as ImageIcon, Loader2, Move, Trash2, Upload } from 'lucide-react';
import { api } from '../lib/api';
import { ImagePositionModal } from './ImagePositionModal';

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

function isBypassFormat(mimeOrUrl: string): boolean {
  const lower = mimeOrUrl.toLowerCase();
  return (
    lower === 'image/svg+xml' ||
    lower === 'image/gif' ||
    lower.endsWith('.svg') ||
    lower.endsWith('.gif')
  );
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
  const [loadingEditor, setLoadingEditor] = useState(false);
  const [error, setError] = useState('');

  // Editor modal state
  const [editorOpen, setEditorOpen] = useState(false);
  const [editorImageSrc, setEditorImageSrc] = useState('');
  const [editorSourceFile, setEditorSourceFile] = useState<File | null>(null);
  const [editorIsFreshUpload, setEditorIsFreshUpload] = useState(false);
  const objectUrlRef = useRef<string | null>(null);

  const revokeObjectUrl = useCallback(() => {
    if (objectUrlRef.current) {
      URL.revokeObjectURL(objectUrlRef.current);
      objectUrlRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => revokeObjectUrl();
  }, [revokeObjectUrl]);

  const closeEditor = useCallback(() => {
    setEditorOpen(false);
    setEditorImageSrc('');
    setEditorSourceFile(null);
    setEditorIsFreshUpload(false);
    revokeObjectUrl();
  }, [revokeObjectUrl]);

  const performUpload = async (file: File, preserveOriginal: boolean) => {
    setError('');
    setUploading(true);
    try {
      const publicUrl = await api.uploadImage(file, folder, { preserveOriginal });
      onChange(publicUrl);
      closeEditor();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'อัปโหลดรูปไม่สำเร็จ');
      closeEditor();
    } finally {
      setUploading(false);
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setError('');
    if (!file.type.startsWith('image/')) {
      setError('กรุณาเลือกไฟล์รูปภาพเท่านั้น (JPG, PNG, WebP, GIF, SVG)');
      return;
    }

    // Preserve vector SVG and animated GIF directly without rasterizing
    if (isBypassFormat(file.type)) {
      await performUpload(file, shape === 'banner' || folder === 'branding');
      return;
    }

    revokeObjectUrl();
    const objUrl = URL.createObjectURL(file);
    objectUrlRef.current = objUrl;
    setEditorSourceFile(file);
    setEditorImageSrc(objUrl);
    setEditorIsFreshUpload(true);
    setEditorOpen(true);
  };

  const handleOpenExistingEditor = async () => {
    const targetUrl = resolvePreviewUrl(value);
    if (!targetUrl) return;
    if (isBypassFormat(targetUrl)) {
      setError('ไฟล์ SVG หรือ GIF แบบเคลื่อนไหวไม่สามารถครอปได้ กรุณาใช้ไฟล์ PNG หรือ JPG');
      return;
    }

    setError('');
    setLoadingEditor(true);
    try {
      // Fetch image as a local Blob so HTML5 canvas export never hits CORS tainted-canvas errors
      const res = await fetch(targetUrl, { mode: 'cors' });
      if (!res.ok) {
        throw new Error('ไม่สามารถโหลดภาพเดิมเพื่อจัดตำแหน่งได้');
      }
      const blob = await res.blob();
      const mime = blob.type || 'image/png';
      const ext = mime.includes('png') ? 'png' : mime.includes('webp') ? 'webp' : 'jpg';
      const fetchedFile = new File([blob], `current-image.${ext}`, { type: mime });

      revokeObjectUrl();
      const objUrl = URL.createObjectURL(blob);
      objectUrlRef.current = objUrl;
      setEditorSourceFile(fetchedFile);
      setEditorImageSrc(objUrl);
      setEditorIsFreshUpload(false);
      setEditorOpen(true);
    } catch {
      setError('ไม่สามารถดึงภาพจากลิงก์นี้มาจัดตำแหน่งได้ กรุณากด “อัปโหลดรูปภาพ” จากเครื่องแทน');
    } finally {
      setLoadingEditor(false);
    }
  };

  const previewUrl = resolvePreviewUrl(value);
  const canReposition = Boolean(previewUrl && !isBypassFormat(previewUrl));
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
        <button
          type="button"
          disabled={!canReposition || uploading || loadingEditor}
          onClick={() => {
            if (canReposition) void handleOpenExistingEditor();
          }}
          title={canReposition ? 'คลิกเพื่อขยับ/จัดตำแหน่งภาพ' : undefined}
          className={`group relative flex shrink-0 items-center justify-center overflow-hidden border border-[#cbd5e1] bg-white ${previewBoxClass} ${
            canReposition ? 'cursor-pointer hover:border-[#0058e0]' : 'cursor-default'
          }`}
        >
          {previewUrl ? (
            <>
              <img
                src={previewUrl}
                alt={label}
                className={`h-full w-full ${shape === 'square' ? 'object-contain p-1' : 'object-cover'}`}
              />
              {canReposition && (
                <span className="pointer-events-none absolute inset-0 flex items-center justify-center bg-slate-900/45 text-white opacity-0 transition-opacity group-hover:opacity-100">
                  <Move className="h-4 w-4" />
                </span>
              )}
            </>
          ) : (
            <ImageIcon className="h-6 w-6 text-[#94a3b8]" />
          )}
        </button>

        <div className="min-w-0 flex-1 space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={uploading || loadingEditor}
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

            {canReposition && (
              <button
                type="button"
                disabled={uploading || loadingEditor}
                onClick={() => void handleOpenExistingEditor()}
                className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg border border-[#0058e0]/40 bg-white px-2.5 text-[13px] font-medium text-[#0058e0] transition-colors hover:bg-[#eff6ff] disabled:opacity-60"
              >
                {loadingEditor ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Move className="h-3.5 w-3.5" />
                )}
                <span>{loadingEditor ? 'กำลังเปิด...' : 'จัดตำแหน่งภาพ'}</span>
              </button>
            )}

            {value && (
              <button
                type="button"
                disabled={uploading || loadingEditor}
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

      <ImagePositionModal
        isOpen={editorOpen}
        imageSrc={editorImageSrc}
        sourceFile={editorSourceFile}
        shape={shape}
        folder={folder}
        fieldLabel={label}
        uploading={uploading}
        onClose={closeEditor}
        onConfirmCropped={(croppedFile) => performUpload(croppedFile, true)}
        onUploadOriginal={
          editorIsFreshUpload && editorSourceFile
            ? (origFile) =>
                performUpload(origFile, shape === 'banner' || folder === 'branding')
            : undefined
        }
      />
    </div>
  );
}
