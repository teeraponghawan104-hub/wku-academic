import test from 'node:test';
import assert from 'node:assert/strict';
import {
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
} from './imageCropMath';

test('selects sensible default aspect key and fit mode for each upload slot', () => {
  assert.equal(getDefaultAspectKey('circle', 'staff'), 'circle');
  assert.equal(getDefaultAspectKey('square', 'branding'), 'square');
  assert.equal(getDefaultAspectKey('banner', 'branding'), 'original');
  assert.equal(getDefaultAspectKey('banner', 'work-covers'), 'card');

  assert.equal(getDefaultFitMode('square', 'branding'), 'contain');
  assert.equal(getDefaultFitMode('square', 'work-icons'), 'contain');
  assert.equal(getDefaultFitMode('circle', 'staff'), 'cover');
  assert.equal(getDefaultFitMode('banner', 'work-covers'), 'cover');
});

test('handles 90 and 270 degree image rotations accurately', () => {
  assert.deepEqual(getRotatedDimensions(1200, 800, 0), { width: 1200, height: 800 });
  assert.deepEqual(getRotatedDimensions(1200, 800, 90), { width: 800, height: 1200 });
  assert.deepEqual(getRotatedDimensions(1200, 800, 180), { width: 1200, height: 800 });
  assert.deepEqual(getRotatedDimensions(1200, 800, 270), { width: 800, height: 1200 });
  assert.deepEqual(getRotatedDimensions(1200, 800, -90), { width: 800, height: 1200 });
});

test('computes cover vs contain base sizes and clamps pan offsets without blank borders in cover mode', () => {
  // Portrait photo (600x900) inside square 300x300 frame
  const cover = computeBaseDisplaySize(600, 900, 300, 300, 'cover');
  assert.equal(cover.width, 300);
  assert.equal(cover.height, 450);

  const contain = computeBaseDisplaySize(600, 900, 300, 300, 'contain');
  assert.equal(contain.width, 200);
  assert.equal(contain.height, 300);

  // At zoom=1 in cover mode, horizontal offset must clamp to 0, vertical offset to ±75
  const clamped = clampCropOffset(120, 200, 600, 900, 300, 300, 1, 'cover');
  assert.deepEqual(clamped, { x: 0, y: 75 });

  // Alignment presets shift to exact top/bottom edges
  const topAligned = computeAlignmentOffset('top', 0, 0, 600, 900, 300, 300, 1, 'cover');
  assert.deepEqual(topAligned, { x: 0, y: 75 });
  const bottomAligned = computeAlignmentOffset('bottom', 0, 0, 600, 900, 300, 300, 1, 'cover');
  assert.deepEqual(bottomAligned, { x: 0, y: -75 });
});

test('maps preview pan and zoom 1:1 onto high-resolution output canvas', () => {
  const frame = computeCropFrameSize(resolveAspectRatio('circle', 800, 1200), 400, 400);
  assert.deepEqual(frame, { width: 400, height: 400 });

  const out = computeOutputDimensions('circle', 800, 1200);
  assert.deepEqual(out, { width: 720, height: 720 });

  // Shift down by 50px in 400px preview -> shifts down by 90px in 720px output (50 * 720 / 400)
  const draw = computeCanvasDrawTransform({
    effectiveWidth: 800,
    effectiveHeight: 1200,
    frameWidth: 400,
    frameHeight: 400,
    offsetX: 0,
    offsetY: 50,
    zoom: 1.5,
    fitMode: 'cover',
    outputWidth: 720,
    outputHeight: 720,
  });

  assert.equal(draw.centerX, 360);
  assert.equal(draw.centerY, 450);
  assert.equal(draw.drawWidth, 1080);
  assert.equal(draw.drawHeight, 1620);
});

test('preserves wide banner natural aspect ratio when using original preset', () => {
  const ratio = resolveAspectRatio('original', 3044, 388);
  assert.ok(Math.abs(ratio - 3044 / 388) < 0.001);

  const out = computeOutputDimensions('original', 3044, 388);
  assert.equal(out.width, 2400);
  assert.equal(out.height, Math.round(388 * (2400 / 3044)));
});
