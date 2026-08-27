import type { CarouselResult, CarouselSlide } from '../influencers/types';

const SLIDE_W = 1080;
const SLIDE_H = 1350;

/** White Instagram-style slide — matches prototype editor preview */
const drawWhiteSlide = (slide: CarouselSlide, index: number, total: number): HTMLCanvasElement => {
  const canvas = document.createElement('canvas');
  canvas.width = SLIDE_W;
  canvas.height = SLIDE_H;
  const ctx = canvas.getContext('2d')!;

  // White background
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, SLIDE_W, SLIDE_H);

  // Faint slide number watermark
  ctx.fillStyle = 'rgba(0,0,0,0.04)';
  ctx.font = 'bold 420px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(String(index + 1).padStart(2, '0'), SLIDE_W / 2, SLIDE_H * 0.55);

  // Top-right orange circle
  ctx.fillStyle = '#f97316';
  ctx.beginPath();
  ctx.arc(SLIDE_W - 90, 90, 36, 0, Math.PI * 2);
  ctx.fill();

  // Slide counter badge (top-left)
  ctx.fillStyle = '#111827';
  ctx.font = 'bold 28px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(`${index + 1}/${total}`, 70, 100);

  // AI badge
  if (slide.badge) {
    ctx.fillStyle = '#ef4444';
    ctx.font = 'bold 22px sans-serif';
    ctx.fillText(slide.badge, 70, 135);
  }

  // Intro (BREAKING style — red small caps area)
  ctx.fillStyle = '#ef4444';
  ctx.font = 'bold 32px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(slide.intro.toUpperCase(), SLIDE_W / 2, 280);

  // Hero word — large black
  ctx.fillStyle = '#111827';
  ctx.font = 'bold 96px sans-serif';
  wrapText(ctx, slide.hero, SLIDE_W / 2, 400, SLIDE_W - 140, 100);

  // Line1 — orange Arabic
  ctx.fillStyle = '#ea580c';
  ctx.font = 'bold 52px sans-serif';
  wrapText(ctx, slide.line1, SLIDE_W / 2, 620, SLIDE_W - 120, 62);

  // Orange separator line
  ctx.strokeStyle = '#f97316';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(SLIDE_W * 0.15, 780);
  ctx.lineTo(SLIDE_W * 0.85, 780);
  ctx.stroke();

  // Line2 — body text
  ctx.fillStyle = '#374151';
  ctx.font = '36px sans-serif';
  wrapText(ctx, slide.line2, SLIDE_W / 2, 860, SLIDE_W - 120, 48);

  // Footer swipe hint on first slide
  if (index === 0) {
    ctx.fillStyle = '#9ca3af';
    ctx.font = '28px sans-serif';
    ctx.fillText('← اسحب', SLIDE_W / 2, SLIDE_H - 80);
  }

  return canvas;
};

/** Compact thumbnail for review board strip */
export const drawSlideThumb = (slide: CarouselSlide, index: number, total: number, w = 220, h = 275): string => {
  const full = drawWhiteSlide(slide, index, total);
  const thumb = document.createElement('canvas');
  thumb.width = w;
  thumb.height = h;
  const ctx = thumb.getContext('2d')!;
  ctx.drawImage(full, 0, 0, w, h);
  return thumb.toDataURL('image/png');
};

function wrapText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  lineHeight: number
): void {
  const words = text.split(/\s+/);
  let line = '';
  let cy = y;
  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && line) {
      ctx.fillText(line, x, cy);
      line = word;
      cy += lineHeight;
    } else {
      line = test;
    }
  }
  if (line) ctx.fillText(line, x, cy);
}

export const SLIDE_ROLE_LABELS = ['تمهيد', 'نقاط', 'بطاقات', 'مقارنة', 'خطوات', 'نقاط', 'CTA'];

export const renderSlidePreview = (slide: CarouselSlide, index = 0, total = 7): string => {
  const canvas = drawWhiteSlide(slide, index, total);
  return canvas.toDataURL('image/png');
};

export const exportCarouselZip = async (
  result: CarouselResult,
  filename = 'carousel-export'
): Promise<void> => {
  const slides = result.slides;
  const blobs: { name: string; blob: Blob }[] = [];

  for (let i = 0; i < slides.length; i++) {
    const canvas = drawWhiteSlide(slides[i], i, slides.length);
    const blob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('canvas blob failed'))), 'image/png');
    });
    blobs.push({ name: `slide-${String(i + 1).padStart(2, '0')}.png`, blob });
  }

  blobs.push({
    name: 'caption.txt',
    blob: new Blob([result.caption], { type: 'text/plain;charset=utf-8' }),
  });

  for (const { name, blob } of blobs) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${filename}-${name}`;
    a.click();
    URL.revokeObjectURL(url);
    await new Promise((r) => setTimeout(r, 200));
  }
};

export const downloadCaption = (caption: string): void => {
  const blob = new Blob([caption], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'caption.txt';
  a.click();
  URL.revokeObjectURL(url);
};
