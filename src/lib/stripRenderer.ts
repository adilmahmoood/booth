import { getLookPreset, getStripTheme } from "./filters";
import { LookId, PhotoFrameItem, PrintLayoutMode, StripThemeId } from "./types";

export const STRIP_WIDTH = 600; // 2 inches @ 300 DPI
export const STRIP_HEIGHT = 1800; // 6 inches @ 300 DPI
export const HALF_FRAME_WIDTH = 400; // matches 264x380 half-frame aspect (~0.694)
export const HALF_FRAME_HEIGHT = 576;

function drawCoveredImage(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  boxX: number,
  boxY: number,
  boxW: number,
  boxH: number,
  photo: Pick<PhotoFrameItem, "zoom" | "offsetX" | "offsetY" | "mirrored">
) {
  ctx.save();
  ctx.beginPath();
  ctx.rect(boxX, boxY, boxW, boxH);
  ctx.clip();

  const imgRatio = img.naturalWidth / img.naturalHeight;
  const boxRatio = boxW / boxH;

  let drawW: number;
  let drawH: number;
  if (imgRatio > boxRatio) {
    drawH = boxH * photo.zoom;
    drawW = drawH * imgRatio;
  } else {
    drawW = boxW * photo.zoom;
    drawH = drawW / imgRatio;
  }

  const overflowX = Math.max(0, drawW - boxW);
  const overflowY = Math.max(0, drawH - boxH);

  const drawX = boxX + (boxW - drawW) / 2 + photo.offsetX * (overflowX / 2);
  const drawY = boxY + (boxH - drawH) / 2 + photo.offsetY * (overflowY / 2);

  if (photo.mirrored) {
    ctx.translate(boxX + boxW / 2, 0);
    ctx.scale(-1, 1);
    ctx.translate(-(boxX + boxW / 2), 0);
  }

  ctx.drawImage(img, drawX, drawY, drawW, drawH);
  ctx.restore();
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = (err) => reject(err);
    img.src = src;
  });
}

/**
 * Normalizes an uploaded image file (respecting browser EXIF decoding) and resizes
 * to a crisp max dimension (1400px) so mobile devices never run out of memory.
 */
export async function normalizeUploadedImage(file: File): Promise<string> {
  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await loadImage(objectUrl);
    const maxDim = 1400;
    const scale = Math.min(1, maxDim / Math.max(img.naturalWidth, img.naturalHeight));
    const width = Math.round(img.naturalWidth * scale);
    const height = Math.round(img.naturalHeight * scale);

    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Canvas context unavailable");

    ctx.drawImage(img, 0, 0, width, height);
    return canvas.toDataURL("image/jpeg", 0.92);
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

/**
 * Renders the 4-photo vertical strip at 300 DPI (600 x 1800 px).
 */
export async function renderPhotoStrip(params: {
  photos: PhotoFrameItem[];
  look: LookId;
  theme: StripThemeId;
  caption: string;
}): Promise<string> {
  const { photos, look, theme, caption } = params;
  if (photos.length !== 4) {
    throw new Error("Exactly 4 photos are required to generate a strip.");
  }

  const preset = getLookPreset(look);
  const stripTheme = getStripTheme(theme);

  const canvas = document.createElement("canvas");
  canvas.width = STRIP_WIDTH;
  canvas.height = STRIP_HEIGHT;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas 2D context unavailable");

  // Paper background
  ctx.fillStyle = stripTheme.background;
  ctx.fillRect(0, 0, STRIP_WIDTH, STRIP_HEIGHT);

  // Subtle top accent star / border line
  const padX = 36;
  const topPad = 40;
  const gapY = 24;
  const footerHeight = 165;
  const frameWidth = STRIP_WIDTH - padX * 2; // 528px
  const totalFramesArea = STRIP_HEIGHT - topPad - footerHeight - gapY * 3;
  const frameHeight = Math.floor(totalFramesArea / 4); // ~380px (~4:3 aspect ratio)

  const loadedImages = await Promise.all(photos.map((p) => loadImage(p.dataUrl)));

  for (let i = 0; i < 4; i++) {
    const photo = photos[i];
    const img = loadedImages[i];
    const x = padX;
    const y = topPad + i * (frameHeight + gapY);

    ctx.save();
    ctx.beginPath();
    ctx.rect(x, y, frameWidth, frameHeight);
    ctx.clip();

    // Compute object-cover base scaling + user zoom & pan
    const imgRatio = img.naturalWidth / img.naturalHeight;
    const boxRatio = frameWidth / frameHeight;

    let drawW: number;
    let drawH: number;
    if (imgRatio > boxRatio) {
      drawH = frameHeight * photo.zoom;
      drawW = drawH * imgRatio;
    } else {
      drawW = frameWidth * photo.zoom;
      drawH = drawW / imgRatio;
    }

    const overflowX = Math.max(0, drawW - frameWidth);
    const overflowY = Math.max(0, drawH - frameHeight);

    const drawX = x + (frameWidth - drawW) / 2 + photo.offsetX * (overflowX / 2);
    const drawY = y + (frameHeight - drawH) / 2 + photo.offsetY * (overflowY / 2);

    ctx.filter = preset.cssFilter;

    if (photo.mirrored) {
      ctx.translate(x + frameWidth / 2, 0);
      ctx.scale(-1, 1);
      ctx.translate(-(x + frameWidth / 2), 0);
    }

    ctx.drawImage(img, drawX, drawY, drawW, drawH);
    ctx.filter = "none";

    if (preset.tintOverlay) {
      ctx.fillStyle = preset.tintOverlay;
      ctx.fillRect(x, y, frameWidth, frameHeight);
    }
    ctx.restore();

    // Crisp frame hairline border
    ctx.strokeStyle = stripTheme.frameBorder;
    ctx.lineWidth = 2;
    ctx.strokeRect(x, y, frameWidth, frameHeight);
  }

  // Footer area
  const footerTop = topPad + 4 * frameHeight + 3 * gapY + 26;

  // Small retro divider line + star
  ctx.strokeStyle = stripTheme.frameBorder;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(padX, footerTop);
  ctx.lineTo(STRIP_WIDTH - padX, footerTop);
  ctx.stroke();

  // Caption title
  const cleanCaption = caption.trim() || "SNAPSTRIP BOOTH";
  ctx.fillStyle = stripTheme.textColor;
  ctx.textAlign = "center";
  ctx.font = "700 32px 'Oswald', Impact, sans-serif";
  ctx.fillText(cleanCaption.toUpperCase(), STRIP_WIDTH / 2, footerTop + 56);

  // Date stamp
  const now = new Date();
  const dateStr = now.toLocaleDateString("en-US", {
    month: "short",
    day: "2-digit",
    year: "numeric",
  }).toUpperCase();
  const timeStr = now.toLocaleTimeString("en-US", {
    hour: "2-digit",
    minute: "2-digit",
  });

  ctx.fillStyle = stripTheme.subTextColor;
  ctx.font = "500 18px 'Space Mono', monospace";
  ctx.fillText(`✦  ${dateStr} · ${timeStr}  ✦`, STRIP_WIDTH / 2, footerTop + 94);

  return canvas.toDataURL("image/png");
}

/**
 * Optionally wraps a 2x6 strip (600x1800) into a 4x6 (1200x1800) 2-up print sheet
 * with a light cut line down the middle for standard 4x6 photo printers.
 */
export async function renderPrintableSheet(
  stripDataUrl: string,
  layout: PrintLayoutMode
): Promise<string> {
  if (layout === "2x6-single") {
    return stripDataUrl;
  }

  const stripImg = await loadImage(stripDataUrl);
  const canvas = document.createElement("canvas");
  canvas.width = STRIP_WIDTH * 2; // 1200px (4 inches @ 300 DPI)
  canvas.height = STRIP_HEIGHT; // 1800px (6 inches @ 300 DPI)

  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas context unavailable");

  ctx.drawImage(stripImg, 0, 0, STRIP_WIDTH, STRIP_HEIGHT);
  ctx.drawImage(stripImg, STRIP_WIDTH, 0, STRIP_WIDTH, STRIP_HEIGHT);

  // Subtle dashed cut guide down the center
  ctx.save();
  ctx.strokeStyle = "rgba(120, 110, 100, 0.35)";
  ctx.lineWidth = 2;
  ctx.setLineDash([12, 12]);
  ctx.beginPath();
  ctx.moveTo(STRIP_WIDTH, 16);
  ctx.lineTo(STRIP_WIDTH, STRIP_HEIGHT - 16);
  ctx.stroke();
  ctx.restore();

  return canvas.toDataURL("image/png");
}

/**
 * Crops a PhotoFrameItem (camera or gallery upload) into a 400x576 half-frame JPEG.
 */
export async function renderHalfFrame(photo: PhotoFrameItem): Promise<PhotoFrameItem> {
  const img = await loadImage(photo.dataUrl);
  const canvas = document.createElement("canvas");
  canvas.width = HALF_FRAME_WIDTH;
  canvas.height = HALF_FRAME_HEIGHT;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas context unavailable");

  drawCoveredImage(ctx, img, 0, 0, HALF_FRAME_WIDTH, HALF_FRAME_HEIGHT, photo);

  return {
    id: photo.id,
    dataUrl: canvas.toDataURL("image/jpeg", 0.9),
    offsetX: 0,
    offsetY: 0,
    zoom: 1,
    mirrored: false,
  };
}

/**
 * Stitches a left half-frame and right half-frame side-by-side into a full 800x576 (~4:3) frame.
 */
export async function stitchHalfFrames(
  leftPhoto: PhotoFrameItem,
  rightPhoto: PhotoFrameItem
): Promise<PhotoFrameItem> {
  const [leftImg, rightImg] = await Promise.all([
    loadImage(leftPhoto.dataUrl),
    loadImage(rightPhoto.dataUrl),
  ]);

  const canvas = document.createElement("canvas");
  canvas.width = HALF_FRAME_WIDTH * 2; // 800
  canvas.height = HALF_FRAME_HEIGHT; // 576
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas context unavailable");

  drawCoveredImage(ctx, leftImg, 0, 0, HALF_FRAME_WIDTH, HALF_FRAME_HEIGHT, leftPhoto);
  drawCoveredImage(
    ctx,
    rightImg,
    HALF_FRAME_WIDTH,
    0,
    HALF_FRAME_WIDTH,
    HALF_FRAME_HEIGHT,
    rightPhoto
  );

  return {
    id: `collab_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    dataUrl: canvas.toDataURL("image/jpeg", 0.92),
    offsetX: 0,
    offsetY: 0,
    zoom: 1,
    mirrored: false,
  };
}
