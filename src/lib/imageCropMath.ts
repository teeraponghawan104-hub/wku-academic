export type CropAspectKey = 'circle' | 'square' | 'card' | 'wide' | 'banner' | 'original';
export type CropFitMode = 'cover' | 'contain';
export type AlignDirection = 'center' | 'top' | 'bottom' | 'left' | 'right';

export interface CropAspectOption {
  key: CropAspectKey;
  label: string;
  ratio: number | null; // null means use natural image ratio
  isCircle?: boolean;
  outputMaxWidth: number;
  outputMaxHeight: number;
}

export const CROP_ASPECT_OPTIONS: CropAspectOption[] = [
  {
    key: 'circle',
    label: 'วงกลม (1:1)',
    ratio: 1,
    isCircle: true,
    outputMaxWidth: 720,
    outputMaxHeight: 720,
  },
  {
    key: 'square',
    label: 'สี่เหลี่ยม (1:1)',
    ratio: 1,
    outputMaxWidth: 720,
    outputMaxHeight: 720,
  },
  {
    key: 'card',
    label: 'การ์ด (16:9)',
    ratio: 16 / 9,
    outputMaxWidth: 1440,
    outputMaxHeight: 810,
  },
  {
    key: 'wide',
    label: 'แถบกว้าง (3:1)',
    ratio: 3,
    outputMaxWidth: 1800,
    outputMaxHeight: 600,
  },
  {
    key: 'banner',
    label: 'แบนเนอร์ (5:1)',
    ratio: 5,
    outputMaxWidth: 2400,
    outputMaxHeight: 480,
  },
  {
    key: 'original',
    label: 'ตามสัดส่วนภาพจริง',
    ratio: null,
    outputMaxWidth: 2400,
    outputMaxHeight: 1600,
  },
];

export function getDefaultAspectKey(
  shape: 'square' | 'circle' | 'banner',
  folder: string,
): CropAspectKey {
  if (shape === 'circle') return 'circle';
  if (shape === 'banner') {
    if (folder === 'branding') return 'original';
    return 'card';
  }
  return 'square';
}

export function getDefaultFitMode(
  shape: 'square' | 'circle' | 'banner',
  folder: string,
): CropFitMode {
  if (shape === 'square' && (folder === 'branding' || folder.includes('icon') || folder === 'categories')) {
    return 'contain';
  }
  return 'cover';
}

/**
 * Returns the effective dimensions of an image after 0/90/180/270-degree rotation.
 */
export function getRotatedDimensions(
  naturalWidth: number,
  naturalHeight: number,
  rotationDeg: number,
): { width: number; height: number } {
  const normalized = ((Math.round(rotationDeg / 90) * 90) % 360 + 360) % 360;
  if (normalized === 90 || normalized === 270) {
    return { width: naturalHeight, height: naturalWidth };
  }
  return { width: naturalWidth, height: naturalHeight };
}

/**
 * Resolves the target aspect ratio for a given aspect preset and image dimensions.
 */
export function resolveAspectRatio(
  aspectKey: CropAspectKey,
  effectiveWidth: number,
  effectiveHeight: number,
): number {
  const preset = CROP_ASPECT_OPTIONS.find((item) => item.key === aspectKey);
  if (preset && preset.ratio !== null) {
    return preset.ratio;
  }
  if (effectiveWidth > 0 && effectiveHeight > 0) {
    return effectiveWidth / effectiveHeight;
  }
  return 16 / 9;
}

/**
 * Computes the preview crop frame dimensions that fit inside a stage box.
 */
export function computeCropFrameSize(
  aspectRatio: number,
  maxStageWidth: number,
  maxStageHeight: number,
): { width: number; height: number } {
  const safeRatio = Math.max(0.25, Math.min(12, aspectRatio || 1));
  const safeMaxW = Math.max(120, maxStageWidth);
  const safeMaxH = Math.max(80, maxStageHeight);

  let width = safeMaxW;
  let height = width / safeRatio;

  if (height > safeMaxH) {
    height = safeMaxH;
    width = height * safeRatio;
  }

  return {
    width: Math.round(width),
    height: Math.round(height),
  };
}

/**
 * Computes the unzoomed (zoom = 1) displayed size of the image inside the crop frame.
 */
export function computeBaseDisplaySize(
  imageWidth: number,
  imageHeight: number,
  frameWidth: number,
  frameHeight: number,
  fitMode: CropFitMode = 'cover',
): { width: number; height: number } {
  if (imageWidth <= 0 || imageHeight <= 0 || frameWidth <= 0 || frameHeight <= 0) {
    return { width: frameWidth, height: frameHeight };
  }

  const scaleX = frameWidth / imageWidth;
  const scaleY = frameHeight / imageHeight;
  const scale = fitMode === 'contain' ? Math.min(scaleX, scaleY) : Math.max(scaleX, scaleY);

  return {
    width: imageWidth * scale,
    height: imageHeight * scale,
  };
}

/**
 * Computes the maximum allowed pan offsets in pixels from center.
 */
export function computeMaxOffsets(
  imageWidth: number,
  imageHeight: number,
  frameWidth: number,
  frameHeight: number,
  zoom: number,
  fitMode: CropFitMode = 'cover',
): { maxX: number; maxY: number } {
  const base = computeBaseDisplaySize(imageWidth, imageHeight, frameWidth, frameHeight, fitMode);
  const scaledW = base.width * zoom;
  const scaledH = base.height * zoom;

  if (fitMode === 'cover') {
    return {
      maxX: Math.max(0, (scaledW - frameWidth) / 2),
      maxY: Math.max(0, (scaledH - frameHeight) / 2),
    };
  }

  // In contain mode, allow positioning anywhere inside the frame (or beyond if zoomed in)
  return {
    maxX: Math.max(Math.abs(frameWidth - scaledW) / 2, (scaledW - frameWidth) / 2),
    maxY: Math.max(Math.abs(frameHeight - scaledH) / 2, (scaledH - frameHeight) / 2),
  };
}

/**
 * Clamps drag offsets to safe bounds so cover mode never shows empty edges.
 */
export function clampCropOffset(
  offsetX: number,
  offsetY: number,
  imageWidth: number,
  imageHeight: number,
  frameWidth: number,
  frameHeight: number,
  zoom: number,
  fitMode: CropFitMode = 'cover',
): { x: number; y: number } {
  const { maxX, maxY } = computeMaxOffsets(
    imageWidth,
    imageHeight,
    frameWidth,
    frameHeight,
    zoom,
    fitMode,
  );
  return {
    x: Math.max(-maxX, Math.min(maxX, offsetX)),
    y: Math.max(-maxY, Math.min(maxY, offsetY)),
  };
}

/**
 * Computes preset alignment offset (top, bottom, left, right, center).
 */
export function computeAlignmentOffset(
  direction: AlignDirection,
  currentX: number,
  currentY: number,
  imageWidth: number,
  imageHeight: number,
  frameWidth: number,
  frameHeight: number,
  zoom: number,
  fitMode: CropFitMode = 'cover',
): { x: number; y: number } {
  const { maxX, maxY } = computeMaxOffsets(
    imageWidth,
    imageHeight,
    frameWidth,
    frameHeight,
    zoom,
    fitMode,
  );

  switch (direction) {
    case 'center':
      return { x: 0, y: 0 };
    case 'top':
      // Positive Y shifts image downward, revealing the top edge of the image
      return { x: clampVal(currentX, maxX), y: maxY };
    case 'bottom':
      // Negative Y shifts image upward, revealing the bottom edge of the image
      return { x: clampVal(currentX, maxX), y: -maxY };
    case 'left':
      // Positive X shifts image rightward, revealing the left edge of the image
      return { x: maxX, y: clampVal(currentY, maxY) };
    case 'right':
      // Negative X shifts image leftward, revealing the right edge of the image
      return { x: -maxX, y: clampVal(currentY, maxY) };
  }
}

function clampVal(val: number, maxAbs: number): number {
  return Math.max(-maxAbs, Math.min(maxAbs, val));
}

/**
 * Computes final export canvas pixel dimensions preserving aspect ratio and capping max resolution.
 */
export function computeOutputDimensions(
  aspectKey: CropAspectKey,
  effectiveWidth: number,
  effectiveHeight: number,
): { width: number; height: number } {
  const preset =
    CROP_ASPECT_OPTIONS.find((item) => item.key === aspectKey) || CROP_ASPECT_OPTIONS[1];
  const ratio = resolveAspectRatio(aspectKey, effectiveWidth, effectiveHeight);

  if (aspectKey === 'original' && effectiveWidth > 0 && effectiveHeight > 0) {
    const scale = Math.min(
      1,
      preset.outputMaxWidth / effectiveWidth,
      preset.outputMaxHeight / effectiveHeight,
    );
    return {
      width: Math.max(1, Math.round(effectiveWidth * scale)),
      height: Math.max(1, Math.round(effectiveHeight * scale)),
    };
  }

  let width = preset.outputMaxWidth;
  let height = width / ratio;
  if (height > preset.outputMaxHeight) {
    height = preset.outputMaxHeight;
    width = height * ratio;
  }
  return {
    width: Math.max(1, Math.round(width)),
    height: Math.max(1, Math.round(height)),
  };
}

/**
 * Maps preview frame transform (offsetX, offsetY, zoom) into exact high-resolution canvas draw coordinates
 * centered around (outputWidth/2, outputHeight/2).
 */
export function computeCanvasDrawTransform(params: {
  effectiveWidth: number;
  effectiveHeight: number;
  frameWidth: number;
  frameHeight: number;
  offsetX: number;
  offsetY: number;
  zoom: number;
  fitMode: CropFitMode;
  outputWidth: number;
  outputHeight: number;
}): {
  centerX: number;
  centerY: number;
  drawWidth: number;
  drawHeight: number;
} {
  const {
    effectiveWidth,
    effectiveHeight,
    frameWidth,
    frameHeight,
    offsetX,
    offsetY,
    zoom,
    fitMode,
    outputWidth,
    outputHeight,
  } = params;

  const base = computeBaseDisplaySize(
    effectiveWidth,
    effectiveHeight,
    frameWidth,
    frameHeight,
    fitMode,
  );
  const scaleToOutputX = frameWidth > 0 ? outputWidth / frameWidth : 1;
  const scaleToOutputY = frameHeight > 0 ? outputHeight / frameHeight : 1;

  return {
    centerX: outputWidth / 2 + offsetX * scaleToOutputX,
    centerY: outputHeight / 2 + offsetY * scaleToOutputY,
    drawWidth: base.width * zoom * scaleToOutputX,
    drawHeight: base.height * zoom * scaleToOutputY,
  };
}
