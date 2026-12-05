import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Check,
  FlipHorizontal2,
  Grid3X3,
  Loader2,
  Maximize2,
  Minimize2,
  Move,
  RotateCcw,
  RotateCw,
  Upload,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import {
  CROP_ASPECT_OPTIONS,
  clampCropOffset,
  computeAlignmentOffset,
  computeBaseDisplaySize,
  computeCanvasDrawTransform,
  computeCropFrameSize,
  computeOutputDimensions,
  getDefaultAspectKey,
  getDefaultFitMode,
  getRotatedDimensions,
  resolveAspectRatio,
  type AlignDirection,
  type CropAspectKey,
  type CropFitMode,
} from '../lib/imageCropMath';

interface ImagePositionModalProps {
  isOpen: boolean;
  /** Preview URL (object URL or remote URL) of the image to position */
  imageSrc: string;
  /** Original File object if opened right after selecting a local file */
  sourceFile: File | null;
  /** Target slot shape from ImageUploadField */
  shape: 'square' | 'circle' | 'banner';
  /** Upload target folder (used to pick sensible defaults) */
  folder: string;
  /** Field label shown in modal header */
  fieldLabel: string;
  /** Whether an upload is currently in progress */
  uploading?: boolean;
  /** Close without uploading */
  onClose: () => void;
  /** Called with the cropped/positioned File ready to upload */
  onConfirmCropped: (croppedFile: File) => Promise<void> | void;
  /** Optional bypass to upload the untouched original File directly */
  onUploadOriginal?: (originalFile: File) => Promise<void> | void;
}

export function ImagePositionModal({
  isOpen,
  imageSrc,
  sourceFile,
  shape,
  folder,
  fieldLabel,
  uploading = false,
  onClose,
  onConfirmCropped,
  onUploadOriginal,
}: ImagePositionModalProps) {
  const stageWrapperRef = useRef<HTMLDivElement>(null);
  const imgRef = useRef<HTMLImageElement | null>(null);

  const [stageSize, setStageSize] = useState({ width: 540, height: 320 });
  const [naturalSize, setNaturalSize] = useState({ width: 0, height: 0 });
  const [loadError, setLoadError] = useState('');
  const [rendering, setRendering] = useState(false);

  const [aspectKey, setAspectKey] = useState<CropAspectKey>(() =>
    getDefaultAspectKey(shape, folder),
  );
  const [fitMode, setFitMode] = useState<CropFitMode>(() => getDefaultFitMode(shape, folder));
  const [zoom, setZoom] = useState(1);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [rotation, setRotation] = useState(0);
  const [flipX, setFlipX] = useState(false);
  const [showGrid, setShowGrid] = useState(true);
  const [isDragging, setIsDragging] = useState(false);

  const dragRef = useRef<{
    pointerId: number;
    startClientX: number;
    startClientY: number;
    startOffsetX: number;
    startOffsetY: number;
  } | null>(null);

  // Reset controls whenever a new image opens; immediately read cached images if already complete
  useEffect(() => {
    if (!isOpen) return;
    setAspectKey(getDefaultAspectKey(shape, folder));
    setFitMode(getDefaultFitMode(shape, folder));
    setZoom(1);
    setOffset({ x: 0, y: 0 });
    setRotation(0);
    setFlipX(false);
    setLoadError('');

    const el = imgRef.current;
    if (el && el.complete && el.naturalWidth > 0 && el.naturalHeight > 0) {
      setNaturalSize({ width: el.naturalWidth, height: el.naturalHeight });
    } else {
      setNaturalSize({ width: 0, height: 0 });
    }
  }, [isOpen, imageSrc, shape, folder]);

  // Observe available stage width for responsive crop frame sizing
  useEffect(() => {
    if (!isOpen) return;
    const node = stageWrapperRef.current;
    if (!node) return;

    const updateSize = () => {
      const rect = node.getBoundingClientRect();
      const maxW = Math.max(240, Math.min(680, Math.floor(rect.width - 24)));
      const maxH = window.innerWidth < 640 ? 240 : 340;
      setStageSize({ width: maxW, height: maxH });
    };

    updateSize();
    const ro = new ResizeObserver(updateSize);
    ro.observe(node);
    window.addEventListener('resize', updateSize);
    return () => {
      ro.disconnect();
      window.removeEventListener('resize', updateSize);
    };
  }, [isOpen]);

  // Close on Escape
  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !uploading && !rendering) {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose, uploading, rendering]);

  const effectiveSize = useMemo(
    () => getRotatedDimensions(naturalSize.width, naturalSize.height, rotation),
    [naturalSize.width, naturalSize.height, rotation],
  );

  const aspectRatio = useMemo(
    () => resolveAspectRatio(aspectKey, effectiveSize.width, effectiveSize.height),
    [aspectKey, effectiveSize.width, effectiveSize.height],
  );

  const frameSize = useMemo(
    () => computeCropFrameSize(aspectRatio, stageSize.width, stageSize.height),
    [aspectRatio, stageSize.width, stageSize.height],
  );

  const baseDisplay = useMemo(
    () =>
      computeBaseDisplaySize(
        effectiveSize.width,
        effectiveSize.height,
        frameSize.width,
        frameSize.height,
        fitMode,
      ),
    [effectiveSize.width, effectiveSize.height, frameSize.width, frameSize.height, fitMode],
  );

  const outputSize = useMemo(
    () => computeOutputDimensions(aspectKey, effectiveSize.width, effectiveSize.height),
    [aspectKey, effectiveSize.width, effectiveSize.height],
  );

  const minZoom = fitMode === 'contain' ? 0.5 : 1;
  const maxZoom = 4;

  // Keep offset clamped whenever zoom, frame, rotation, or fitMode changes
  useEffect(() => {
    if (!effectiveSize.width || !effectiveSize.height) return;
    setOffset((prev) =>
      clampCropOffset(
        prev.x,
        prev.y,
        effectiveSize.width,
        effectiveSize.height,
        frameSize.width,
        frameSize.height,
        zoom,
        fitMode,
      ),
    );
  }, [
    effectiveSize.width,
    effectiveSize.height,
    frameSize.width,
    frameSize.height,
    zoom,
    fitMode,
  ]);

  const applyZoom = useCallback(
    (nextZoom: number) => {
      const clampedZ = Math.max(minZoom, Math.min(maxZoom, Number(nextZoom.toFixed(2))));
      setZoom(clampedZ);
    },
    [minZoom],
  );

  const handleFitModeChange = (nextMode: CropFitMode) => {
    setFitMode(nextMode);
    if (nextMode === 'cover' && zoom < 1) {
      setZoom(1);
    }
  };

  const handleAlign = (direction: AlignDirection) => {
    if (!effectiveSize.width || !effectiveSize.height) return;
    const next = computeAlignmentOffset(
      direction,
      offset.x,
      offset.y,
      effectiveSize.width,
      effectiveSize.height,
      frameSize.width,
      frameSize.height,
      zoom,
      fitMode,
    );
    setOffset(next);
  };

  const handleNudge = (dx: number, dy: number) => {
    if (!effectiveSize.width || !effectiveSize.height) return;
    setOffset((prev) =>
      clampCropOffset(
        prev.x + dx,
        prev.y + dy,
        effectiveSize.width,
        effectiveSize.height,
        frameSize.width,
        frameSize.height,
        zoom,
        fitMode,
      ),
    );
  };

  const handleReset = () => {
    setZoom(1);
    setOffset({ x: 0, y: 0 });
    setRotation(0);
    setFlipX(false);
    setFitMode(getDefaultFitMode(shape, folder));
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (uploading || rendering || !naturalSize.width) return;
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    setIsDragging(true);
    dragRef.current = {
      pointerId: e.pointerId,
      startClientX: e.clientX,
      startClientY: e.clientY,
      startOffsetX: offset.x,
      startOffsetY: offset.y,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== e.pointerId) return;
    const dx = e.clientX - drag.startClientX;
    const dy = e.clientY - drag.startClientY;
    const next = clampCropOffset(
      drag.startOffsetX + dx,
      drag.startOffsetY + dy,
      effectiveSize.width,
      effectiveSize.height,
      frameSize.width,
      frameSize.height,
      zoom,
      fitMode,
    );
    setOffset(next);
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (dragRef.current && dragRef.current.pointerId === e.pointerId) {
      dragRef.current = null;
      setIsDragging(false);
    }
  };

  const handleWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    if (!naturalSize.width || uploading || rendering) return;
    e.preventDefault();
    const delta = e.deltaY < 0 ? 0.12 : -0.12;
    applyZoom(zoom + delta);
  };

  const handleConfirm = async () => {
    const img = imgRef.current;
    if (!img || !naturalSize.width || !naturalSize.height) return;

    setRendering(true);
    setLoadError('');
    try {
      const canvas = document.createElement('canvas');
      canvas.width = outputSize.width;
      canvas.height = outputSize.height;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        throw new Error('เบราว์เซอร์ไม่รองรับการสร้างภาพสำหรับครอป');
      }

      const sourceMime = (sourceFile?.type || '').toLowerCase();
      const keepAlpha =
        sourceMime === 'image/png' ||
        sourceMime === 'image/webp' ||
        fitMode === 'contain' ||
        imageSrc.toLowerCase().includes('.png');

      if (!keepAlpha) {
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
      }

      const draw = computeCanvasDrawTransform({
        effectiveWidth: effectiveSize.width,
        effectiveHeight: effectiveSize.height,
        frameWidth: frameSize.width,
        frameHeight: frameSize.height,
        offsetX: offset.x,
        offsetY: offset.y,
        zoom,
        fitMode,
        outputWidth: canvas.width,
        outputHeight: canvas.height,
      });

      const normalizedRot = ((Math.round(rotation / 90) * 90) % 360 + 360) % 360;
      const isSwapped = normalizedRot === 90 || normalizedRot === 270;
      const unrotW = isSwapped ? draw.drawHeight : draw.drawWidth;
      const unrotH = isSwapped ? draw.drawWidth : draw.drawHeight;

      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.save();
      ctx.translate(draw.centerX, draw.centerY);
      ctx.rotate((normalizedRot * Math.PI) / 180);
      ctx.scale(flipX ? -1 : 1, 1);
      ctx.drawImage(img, -unrotW / 2, -unrotH / 2, unrotW, unrotH);
      ctx.restore();

      const outType = keepAlpha ? 'image/png' : 'image/jpeg';
      const outExt = keepAlpha ? 'png' : 'jpg';

      const blob = await new Promise<Blob>((resolve, reject) => {
        canvas.toBlob(
          (result) => {
            if (result) resolve(result);
            else reject(new Error('ไม่สามารถสร้างไฟล์ภาพที่ปรับตำแหน่งได้'));
          },
          outType,
          keepAlpha ? undefined : 0.92,
        );
      });

      const baseName = (sourceFile?.name || 'positioned-image').replace(/\.[^.]+$/, '');
      const croppedFile = new File([blob], `${baseName}-positioned.${outExt}`, {
        type: outType,
      });

      await onConfirmCropped(croppedFile);
    } catch (err) {
      setLoadError(
        err instanceof Error
          ? err.message
          : 'ไม่สามารถบันทึกตำแหน่งภาพได้ (ภาพจากเว็บไซต์ภายนอกอาจไม่อนุญาตให้แก้ไข กรุณาอัปโหลดไฟล์จากเครื่อง)',
      );
    } finally {
      setRendering(false);
    }
  };

  if (!isOpen) return null;

  const normalizedRot = ((Math.round(rotation / 90) * 90) % 360 + 360) % 360;
  const isSwapped = normalizedRot === 90 || normalizedRot === 270;
  const previewImgW = isSwapped ? baseDisplay.height * zoom : baseDisplay.width * zoom;
  const previewImgH = isSwapped ? baseDisplay.width * zoom : baseDisplay.height * zoom;
  const isCircleMask = aspectKey === 'circle';
  const busy = uploading || rendering;

  const modalNode = (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`จัดตำแหน่งภาพ - ${fieldLabel}`}
      className="fixed inset-0 z-[95] flex items-center justify-center bg-slate-950/75 p-3 sm:p-5"
      onClick={(e) => {
        if (e.target === e.currentTarget && !busy) onClose();
      }}
    >
      <div className="flex max-h-[94vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-[#cbd5e1] bg-white shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between gap-3 bg-[#0058e0] px-5 py-3.5 text-white">
          <div className="flex min-w-0 items-center gap-2.5">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white/15">
              <Move className="h-4.5 w-4.5" />
            </div>
            <div className="min-w-0">
              <h3 className="truncate text-[16px] font-bold">จัดตำแหน่งและครอปรูปภาพ</h3>
              <p className="truncate text-[12px] text-white/85">{fieldLabel}</p>
            </div>
          </div>
          <button
            type="button"
            disabled={busy}
            onClick={onClose}
            aria-label="ปิดหน้าต่างจัดตำแหน่งภาพ"
            className="cursor-pointer rounded-lg p-1.5 text-white transition-colors hover:bg-white/20 disabled:opacity-50"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 space-y-4 overflow-y-auto p-4 sm:p-5">
          {/* Aspect Ratio Selector */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              {CROP_ASPECT_OPTIONS.map((opt) => {
                const active = aspectKey === opt.key;
                return (
                  <button
                    key={opt.key}
                    type="button"
                    disabled={busy}
                    onClick={() => setAspectKey(opt.key)}
                    className={`cursor-pointer rounded-lg border px-2.5 py-1.5 text-[12px] font-medium transition-colors ${
                      active
                        ? 'border-[#0058e0] bg-[#0058e0] text-white'
                        : 'border-[#cbd5e1] bg-[#f8fafc] text-[#334155] hover:border-[#0058e0] hover:text-[#0058e0]'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>

            <div className="flex items-center gap-1 rounded-lg border border-[#cbd5e1] bg-[#f8fafc] p-0.5 text-[12px]">
              <button
                type="button"
                disabled={busy}
                onClick={() => handleFitModeChange('cover')}
                className={`inline-flex cursor-pointer items-center gap-1 rounded-md px-2 py-1 font-medium transition-colors ${
                  fitMode === 'cover'
                    ? 'bg-white text-[#0058e0] shadow-xs'
                    : 'text-[#475569] hover:text-[#0f172a]'
                }`}
              >
                <Maximize2 className="h-3.5 w-3.5" />
                <span>เต็มกรอบ</span>
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => handleFitModeChange('contain')}
                className={`inline-flex cursor-pointer items-center gap-1 rounded-md px-2 py-1 font-medium transition-colors ${
                  fitMode === 'contain'
                    ? 'bg-white text-[#0058e0] shadow-xs'
                    : 'text-[#475569] hover:text-[#0f172a]'
                }`}
              >
                <Minimize2 className="h-3.5 w-3.5" />
                <span>พอดีภาพ</span>
              </button>
            </div>
          </div>

          {/* Interactive Drag & Zoom Stage */}
          <div
            ref={stageWrapperRef}
            className="relative flex min-h-[260px] w-full flex-col items-center justify-center rounded-xl border border-[#cbd5e1] bg-[#0f172a] p-3 select-none sm:min-h-[364px]"
          >
            <div
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              onPointerCancel={handlePointerUp}
              onWheel={handleWheel}
              style={{
                width: frameSize.width,
                height: frameSize.height,
                touchAction: 'none',
                backgroundImage:
                  'linear-gradient(45deg, #1e293b 25%, transparent 25%), linear-gradient(-45deg, #1e293b 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #1e293b 75%), linear-gradient(-45deg, transparent 75%, #1e293b 75%)',
                backgroundSize: '16px 16px',
                backgroundPosition: '0 0, 0 8px, 8px -8px, -8px 0px',
              }}
              className={`relative overflow-hidden bg-[#334155] ring-2 ring-white/90 ${
                isDragging ? 'cursor-grabbing' : 'cursor-grab'
              }`}
            >
              {imageSrc && (
                <img
                  ref={imgRef}
                  src={imageSrc}
                  alt="ตัวอย่างการจัดตำแหน่งภาพ"
                  draggable={false}
                  onLoad={(e) => {
                    const target = e.currentTarget;
                    setNaturalSize({
                      width: target.naturalWidth,
                      height: target.naturalHeight,
                    });
                    setLoadError('');
                  }}
                  onError={() => {
                    setLoadError(
                      'ไม่สามารถโหลดรูปภาพเพื่อจัดตำแหน่งได้ กรุณากด “อัปโหลดรูปภาพ” เพื่อเลือกไฟล์จากเครื่อง',
                    );
                  }}
                  style={{
                    position: 'absolute',
                    left: '50%',
                    top: '50%',
                    width: previewImgW || frameSize.width,
                    height: previewImgH || frameSize.height,
                    maxWidth: 'none',
                    maxHeight: 'none',
                    transform: `translate(-50%, -50%) translate(${offset.x}px, ${offset.y}px) rotate(${normalizedRot}deg) scaleX(${flipX ? -1 : 1})`,
                  }}
                />
              )}

              {/* Circular mask for round profile/staff avatars */}
              {isCircleMask && (
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 rounded-full ring-2 ring-white"
                  style={{ boxShadow: '0 0 0 9999px rgba(15, 23, 42, 0.58)' }}
                />
              )}

              {/* Rule-of-thirds alignment grid */}
              {showGrid && (
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0"
                >
                  <div className="absolute top-1/3 right-0 left-0 h-px bg-white/35" />
                  <div className="absolute top-2/3 right-0 left-0 h-px bg-white/35" />
                  <div className="absolute top-0 bottom-0 left-1/3 w-px bg-white/35" />
                  <div className="absolute top-0 bottom-0 left-2/3 w-px bg-white/35" />
                  <div className="absolute top-1/2 left-1/2 h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full border border-white/60" />
                </div>
              )}

              {!naturalSize.width && !loadError && (
                <div className="absolute inset-0 flex items-center justify-center bg-slate-900/60 text-white">
                  <Loader2 className="h-6 w-6 animate-spin" />
                </div>
              )}
            </div>

            <div className="mt-2.5 flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-[11.5px] text-slate-300">
              <span>ลากภาพเพื่อขยับตำแหน่ง • เลื่อนลูกกลิ้งเมาส์เพื่อซูม</span>
              {naturalSize.width > 0 && (
                <span className="font-mono text-sky-300">
                  ขนาดผลลัพธ์ {outputSize.width} × {outputSize.height} px • ซูม{' '}
                  {Math.round(zoom * 100)}%
                </span>
              )}
            </div>
          </div>

          {/* Controls Bar: Zoom + Quick Align + Fine Nudge + Rotate/Flip */}
          <div className="grid grid-cols-1 gap-3 rounded-xl border border-[#dce3ec] bg-[#f8fafc] p-3.5 md:grid-cols-2">
            {/* Zoom Slider */}
            <div className="space-y-2">
              <div className="flex items-center justify-between text-[12.5px] font-medium text-[#334155]">
                <span>ซูมภาพ (ขยาย / ย่อ)</span>
                <span className="font-mono text-[#0058e0]">{Math.round(zoom * 100)}%</span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={busy || zoom <= minZoom}
                  onClick={() => applyZoom(zoom - 0.15)}
                  aria-label="ซูมออก"
                  className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-lg border border-[#cbd5e1] bg-white text-[#334155] hover:border-[#0058e0] hover:text-[#0058e0] disabled:opacity-40"
                >
                  <ZoomOut className="h-4 w-4" />
                </button>
                <input
                  type="range"
                  min={minZoom}
                  max={maxZoom}
                  step={0.02}
                  value={zoom}
                  disabled={busy}
                  onChange={(e) => applyZoom(parseFloat(e.target.value))}
                  aria-label="ระดับการซูมภาพ"
                  className="h-2 flex-1 cursor-pointer accent-[#0058e0]"
                />
                <button
                  type="button"
                  disabled={busy || zoom >= maxZoom}
                  onClick={() => applyZoom(zoom + 0.15)}
                  aria-label="ซูมเข้า"
                  className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-lg border border-[#cbd5e1] bg-white text-[#334155] hover:border-[#0058e0] hover:text-[#0058e0] disabled:opacity-40"
                >
                  <ZoomIn className="h-4 w-4" />
                </button>
              </div>

              {/* Rotate, Flip, Grid, Reset */}
              <div className="flex flex-wrap items-center gap-1.5 pt-1">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => setRotation((r) => (r + 90) % 360)}
                  className="inline-flex h-8 cursor-pointer items-center gap-1 rounded-lg border border-[#cbd5e1] bg-white px-2.5 text-[12px] font-medium text-[#334155] hover:border-[#0058e0] hover:text-[#0058e0]"
                >
                  <RotateCw className="h-3.5 w-3.5" />
                  <span>หมุน 90°</span>
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => setFlipX((v) => !v)}
                  className={`inline-flex h-8 cursor-pointer items-center gap-1 rounded-lg border px-2.5 text-[12px] font-medium ${
                    flipX
                      ? 'border-[#0058e0] bg-[#eff6ff] text-[#0058e0]'
                      : 'border-[#cbd5e1] bg-white text-[#334155] hover:border-[#0058e0] hover:text-[#0058e0]'
                  }`}
                >
                  <FlipHorizontal2 className="h-3.5 w-3.5" />
                  <span>กลับด้าน</span>
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => setShowGrid((v) => !v)}
                  className={`inline-flex h-8 cursor-pointer items-center gap-1 rounded-lg border px-2.5 text-[12px] font-medium ${
                    showGrid
                      ? 'border-[#0058e0] bg-[#eff6ff] text-[#0058e0]'
                      : 'border-[#cbd5e1] bg-white text-[#334155] hover:border-[#0058e0] hover:text-[#0058e0]'
                  }`}
                >
                  <Grid3X3 className="h-3.5 w-3.5" />
                  <span>เส้นกริด</span>
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleReset}
                  className="inline-flex h-8 cursor-pointer items-center gap-1 rounded-lg border border-[#cbd5e1] bg-white px-2.5 text-[12px] font-medium text-[#475569] hover:border-[#0058e0] hover:text-[#0058e0]"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>รีเซ็ต</span>
                </button>
              </div>
            </div>

            {/* Quick Align & Fine-Tune Arrow Nudge */}
            <div className="space-y-2">
              <div className="text-[12.5px] font-medium text-[#334155]">
                จัดตำแหน่งด่วน / ขยับละเอียด
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                {(
                  [
                    ['top', 'ชิดบน'],
                    ['center', 'กึ่งกลาง'],
                    ['bottom', 'ชิดล่าง'],
                    ['left', 'ชิดซ้าย'],
                    ['right', 'ชิดขวา'],
                  ] as [AlignDirection, string][]
                ).map(([dir, text]) => (
                  <button
                    key={dir}
                    type="button"
                    disabled={busy}
                    onClick={() => handleAlign(dir)}
                    className="h-8 cursor-pointer rounded-lg border border-[#cbd5e1] bg-white px-2.5 text-[12px] font-medium text-[#334155] transition-colors hover:border-[#0058e0] hover:bg-[#eff6ff] hover:text-[#0058e0]"
                  >
                    {text}
                  </button>
                ))}
              </div>
              <div className="flex items-center gap-1.5 pt-0.5">
                <span className="text-[11.5px] text-[#64748b]">ขยับทีละนิด:</span>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => handleNudge(-12, 0)}
                  aria-label="ขยับภาพไปทางซ้าย"
                  className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-md border border-[#cbd5e1] bg-white text-[#334155] hover:border-[#0058e0] hover:text-[#0058e0]"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => handleNudge(12, 0)}
                  aria-label="ขยับภาพไปทางขวา"
                  className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-md border border-[#cbd5e1] bg-white text-[#334155] hover:border-[#0058e0] hover:text-[#0058e0]"
                >
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => handleNudge(0, -12)}
                  aria-label="ขยับภาพขึ้น"
                  className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-md border border-[#cbd5e1] bg-white text-[#334155] hover:border-[#0058e0] hover:text-[#0058e0]"
                >
                  <ArrowUp className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => handleNudge(0, 12)}
                  aria-label="ขยับภาพลง"
                  className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-md border border-[#cbd5e1] bg-white text-[#334155] hover:border-[#0058e0] hover:text-[#0058e0]"
                >
                  <ArrowDown className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          </div>

          {loadError && (
            <div className="rounded-lg border border-[#FECACA] bg-[#FEF2F2] px-3.5 py-2.5 text-[12.5px] font-medium text-[#B91C1C]">
              {loadError}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#e2e8f0] bg-[#f8fafc] px-5 py-3.5">
          <button
            type="button"
            disabled={busy}
            onClick={onClose}
            className="h-9 cursor-pointer rounded-lg border border-[#cbd5e1] bg-white px-4 text-[13px] font-medium text-[#475569] hover:bg-[#f1f5f9] disabled:opacity-50"
          >
            ยกเลิก
          </button>

          <div className="flex flex-wrap items-center gap-2">
            {sourceFile && onUploadOriginal && (
              <button
                type="button"
                disabled={busy}
                onClick={() => onUploadOriginal(sourceFile)}
                className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg border border-[#cbd5e1] bg-white px-3.5 text-[13px] font-medium text-[#334155] hover:border-[#0058e0] hover:text-[#0058e0] disabled:opacity-50"
              >
                <Upload className="h-3.5 w-3.5" />
                <span>ใช้ต้นฉบับไม่ครอป</span>
              </button>
            )}

            <button
              type="button"
              disabled={busy || !naturalSize.width}
              onClick={handleConfirm}
              className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg bg-[#0058e0] px-4 text-[13px] font-semibold text-white transition-colors hover:bg-[#0044b3] disabled:opacity-50"
            >
              {busy ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Check className="h-4 w-4" />
              )}
              <span>{busy ? 'กำลังบันทึกและอัปโหลด...' : 'ยืนยันตำแหน่งและอัปโหลด'}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );

  return createPortal(modalNode, document.body);
}
