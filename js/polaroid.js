/**
 * 300 DPI Printable Polaroid Frame & A4 Print Sheet Generator
 * Uses qrcode-generator (window.qrcode) for pixel-crisp QR codes.
 */

export const DPI = 300;
const CM_TO_PX = DPI / 2.54; // 118.110236 px/cm

export const FRAME_PRESETS = {
  'polaroid-6x9': {
    id: 'polaroid-6x9',
    name: 'Polaroid Mini 6×9 cm',
    shortName: '6×9 cm',
    widthCm: 6.0,
    heightCm: 9.0,
    marginSideCm: 0.45,
    marginTopCm: 0.45,
    photoAspect: 3 / 4, // 5.1 x 6.8 cm -> chin 1.75 cm
    qrSizeCm: 1.42,
    a4Cols: 2,
    a4Rows: 2,
  },
  'polaroid-square': {
    id: 'polaroid-square',
    name: 'Polaroid Vuông 8.8×10.7 cm',
    shortName: '8.8×10.7 cm',
    widthCm: 8.8,
    heightCm: 10.7,
    marginSideCm: 0.55,
    marginTopCm: 0.55,
    photoAspect: 1.0, // 7.7 x 7.7 cm -> chin 2.45 cm
    qrSizeCm: 1.85,
    a4Cols: 2,
    a4Rows: 2,
  },
  'photo-10x15': {
    id: 'photo-10x15',
    name: 'Khổ Ảnh Rửa 10×15 cm',
    shortName: '10×15 cm',
    widthCm: 10.0,
    heightCm: 15.0,
    marginSideCm: 0.65,
    marginTopCm: 0.65,
    photoAspect: 3 / 4, // 8.7 x 11.6 cm -> chin 2.75 cm
    qrSizeCm: 2.15,
    a4Cols: 2,
    a4Rows: 1,
  },
};

export function cmToPx(cm) {
  return Math.round(cm * CM_TO_PX);
}

/**
 * Center-crop an image/video/canvas to the exact target aspect ratio.
 * Returns a new HTMLCanvasElement of (targetWidth x targetHeight).
 */
export function cropToCanvas(source, targetAspect, targetWidth = 900) {
  const srcW = source.naturalWidth || source.videoWidth || source.width;
  const srcH = source.naturalHeight || source.videoHeight || source.height;
  const targetHeight = Math.round(targetWidth / targetAspect);

  const srcAspect = srcW / srcH;
  let sx = 0, sy = 0, sw = srcW, sh = srcH;
  if (srcAspect > targetAspect) {
    sw = srcH * targetAspect;
    sx = (srcW - sw) / 2;
  } else {
    sh = srcW / targetAspect;
    sy = (srcH - sh) / 2;
  }

  const canvas = document.createElement('canvas');
  canvas.width = targetWidth;
  canvas.height = targetHeight;
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(source, sx, sy, sw, sh, 0, 0, targetWidth, targetHeight);
  return canvas;
}

/**
 * Draw crisp QR code onto ctx at (x, y) with total box size `sizePx` (including quiet zone).
 */
export function drawQrCode(ctx, text, x, y, sizePx) {
  if (typeof window.qrcode !== 'function') {
    ctx.fillStyle = '#eee';
    ctx.fillRect(x, y, sizePx, sizePx);
    return;
  }
  const qr = window.qrcode(0, 'M');
  qr.addData(text || 'https://example.com');
  qr.make();

  const count = qr.getModuleCount();
  const quietModules = 2;
  const totalModules = count + quietModules * 2;
  const cell = Math.floor(sizePx / totalModules);
  const actualSize = cell * totalModules;
  const offsetX = x + Math.floor((sizePx - actualSize) / 2);
  const offsetY = y + Math.floor((sizePx - actualSize) / 2);

  // Crisp quiet zone matching warm paper
  ctx.fillStyle = '#fcfaf6';
  ctx.fillRect(x, y, sizePx, sizePx);

  ctx.fillStyle = '#181614';
  for (let r = 0; r < count; r++) {
    for (let c = 0; c < count; c++) {
      if (qr.isDark(r, c)) {
        ctx.fillRect(
          offsetX + (c + quietModules) * cell,
          offsetY + (r + quietModules) * cell,
          cell,
          cell
        );
      }
    }
  }
}

/**
 * Render a 300 DPI printable Polaroid card onto the provided canvas (or a new one).
 * Returns the canvas.
 */
export function renderPolaroid({
  canvas,
  imageSource,
  presetId = 'polaroid-6x9',
  caption = 'Kỷ niệm sống động',
  dateText = '',
  qrUrl = 'https://thoaivo76.github.io/ar-polaroid-demo/view.html?id=demo-hoian',
  scale = 1, // 1 = full 300 DPI print resolution; <1 for fast preview
}) {
  const preset = FRAME_PRESETS[presetId] || FRAME_PRESETS['polaroid-6x9'];
  const W = Math.round(cmToPx(preset.widthCm) * scale);
  const H = Math.round(cmToPx(preset.heightCm) * scale);
  const mSide = Math.round(cmToPx(preset.marginSideCm) * scale);
  const mTop = Math.round(cmToPx(preset.marginTopCm) * scale);
  const photoW = W - mSide * 2;
  const photoH = Math.round(photoW / preset.photoAspect);

  const out = canvas || document.createElement('canvas');
  out.width = W;
  out.height = H;
  const ctx = out.getContext('2d');

  // 1. Warm archival Polaroid paper background
  ctx.fillStyle = '#fcfaf6';
  ctx.fillRect(0, 0, W, H);

  // Subtle paper border so white frame is visible on white background / when cutting
  ctx.strokeStyle = '#e6dfd5';
  ctx.lineWidth = Math.max(1, Math.round(2 * scale));
  ctx.strokeRect(
    ctx.lineWidth / 2,
    ctx.lineWidth / 2,
    W - ctx.lineWidth,
    H - ctx.lineWidth
  );

  // 2. Photo window
  if (imageSource) {
    const cropped = cropToCanvas(imageSource, preset.photoAspect, photoW);
    ctx.drawImage(cropped, mSide, mTop, photoW, photoH);
  } else {
    ctx.fillStyle = '#262320';
    ctx.fillRect(mSide, mTop, photoW, photoH);
    ctx.fillStyle = '#8d857d';
    ctx.font = `600 ${Math.round(26 * scale)}px "Be Vietnam Pro", sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('Chưa chọn ảnh', mSide + photoW / 2, mTop + photoH / 2);
  }

  // Crisp inner hairline around photo window
  ctx.strokeStyle = 'rgba(24, 22, 20, 0.14)';
  ctx.lineWidth = Math.max(1, Math.round(1.5 * scale));
  ctx.strokeRect(mSide, mTop, photoW, photoH);

  // 3. Bottom chin area
  const chinTop = mTop + photoH;
  const chinH = H - chinTop;

  // QR code on bottom-right
  const qrSize = Math.min(
    Math.round(cmToPx(preset.qrSizeCm) * scale),
    Math.round(chinH * 0.78)
  );
  const qrX = W - mSide - qrSize;
  const qrY = chinTop + Math.round((chinH - qrSize) / 2) - Math.round(chinH * 0.05);

  drawQrCode(ctx, qrUrl, qrX, qrY, qrSize);

  // Tiny "QUÉT AR" label under QR
  ctx.fillStyle = '#6f675f';
  ctx.font = `700 ${Math.max(9, Math.round(15 * scale))}px "Be Vietnam Pro", sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.fillText('QUÉT AR', qrX + qrSize / 2, qrY + qrSize + Math.round(4 * scale));

  // Left side: Caption + Date + subtle AR Living Photo tag
  const textMaxW = qrX - mSide - Math.round(18 * scale);
  const textX = mSide + Math.round(4 * scale);
  const centerY = chinTop + chinH * 0.44;

  // Caption (handwritten Dancing Script with full Vietnamese diacritics)
  const capText = (caption || '').trim() || 'Kỷ niệm sống động';
  let capSize = Math.round(Math.min(chinH * 0.25, 50 * scale));
  ctx.fillStyle = '#1e1b18';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.font = `700 ${capSize}px "Dancing Script", "Be Vietnam Pro", cursive`;
  while (ctx.measureText(capText).width > textMaxW && capSize > Math.round(18 * scale)) {
    capSize -= Math.max(1, Math.round(2 * scale));
    ctx.font = `700 ${capSize}px "Dancing Script", "Be Vietnam Pro", cursive`;
  }
  ctx.fillText(capText, textX, centerY - Math.round(chinH * 0.08), textMaxW);

  // Date & mini hint underneath
  const metaLine = [dateText?.trim(), 'AR Living Photo'].filter(Boolean).join(' · ');
  ctx.fillStyle = '#7e756c';
  ctx.font = `500 ${Math.max(9, Math.round(17 * scale))}px "Be Vietnam Pro", sans-serif`;
  ctx.fillText(metaLine, textX, centerY + Math.round(chinH * 0.22), textMaxW);

  return out;
}

/**
 * Render an A4 (21 x 29.7 cm @ 300 DPI = 2480 x 3508 px) print sheet
 * with tiled Polaroids and crisp L-shaped crop marks.
 */
export function renderA4PrintSheet(polaroidCanvas, presetId = 'polaroid-6x9') {
  const preset = FRAME_PRESETS[presetId] || FRAME_PRESETS['polaroid-6x9'];
  const A4_W = cmToPx(21.0); // 2480
  const A4_H = cmToPx(29.7); // 3508

  const sheet = document.createElement('canvas');
  sheet.width = A4_W;
  sheet.height = A4_H;
  const ctx = sheet.getContext('2d');

  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, A4_W, A4_H);

  const cardW = polaroidCanvas.width;
  const cardH = polaroidCanvas.height;
  const cols = preset.a4Cols;
  const rows = preset.a4Rows;
  const gap = cmToPx(1.0); // 1cm gap for easy cutting

  const gridW = cols * cardW + (cols - 1) * gap;
  const gridH = rows * cardH + (rows - 1) * gap;
  const startX = Math.round((A4_W - gridW) / 2);
  const startY = Math.round((A4_H - gridH) / 2) - cmToPx(0.4);

  const markLen = cmToPx(0.38);
  const markOffset = cmToPx(0.08);

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const x = startX + c * (cardW + gap);
      const y = startY + r * (cardH + gap);

      ctx.drawImage(polaroidCanvas, x, y, cardW, cardH);

      // Draw crisp L-shaped crop marks around each card
      ctx.strokeStyle = '#666666';
      ctx.lineWidth = 2;
      ctx.beginPath();
      // Top-left
      ctx.moveTo(x - markOffset - markLen, y);
      ctx.lineTo(x - markOffset, y);
      ctx.moveTo(x, y - markOffset - markLen);
      ctx.lineTo(x, y - markOffset);
      // Top-right
      ctx.moveTo(x + cardW + markOffset, y);
      ctx.lineTo(x + cardW + markOffset + markLen, y);
      ctx.moveTo(x + cardW, y - markOffset - markLen);
      ctx.lineTo(x + cardW, y - markOffset);
      // Bottom-left
      ctx.moveTo(x - markOffset - markLen, y + cardH);
      ctx.lineTo(x - markOffset, y + cardH);
      ctx.moveTo(x, y + cardH + markOffset);
      ctx.lineTo(x, y + cardH + markOffset + markLen);
      // Bottom-right
      ctx.moveTo(x + cardW + markOffset, y + cardH);
      ctx.lineTo(x + cardW + markOffset + markLen, y + cardH);
      ctx.moveTo(x + cardW, y + cardH + markOffset);
      ctx.lineTo(x + cardW, y + cardH + markOffset + markLen);
      ctx.stroke();
    }
  }

  // Footer printing guide
  ctx.fillStyle = '#777777';
  ctx.font = '500 28px "Be Vietnam Pro", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'bottom';
  ctx.fillText(
    `AR Polaroid (${preset.shortName}) · In tỷ lệ 100% (Actual Size / Không co giãn) trên giấy ảnh A4 · Cắt theo đường dấu góc`,
    A4_W / 2,
    A4_H - cmToPx(0.8)
  );

  return sheet;
}
