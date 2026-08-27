import type { CarouselResult, CarouselSlide } from '../influencers/types';

const SLIDE_W = 1080;
const SLIDE_H = 1350;

const drawSlideToCanvas = (slide: CarouselSlide, index: number, total: number): HTMLCanvasElement => {
  const canvas = document.createElement('canvas');
  canvas.width = SLIDE_W;
  canvas.height = SLIDE_H;
  const ctx = canvas.getContext('2d')!;

  // Dark gradient background with orange accent
  const grad = ctx.createLinearGradient(0, 0, SLIDE_W, SLIDE_H);
  grad.addColorStop(0, '#111827');
  grad.addColorStop(1, '#1c1917');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, SLIDE_W, SLIDE_H);

  // Orange accent bar
  ctx.fillStyle = '#f97316';
  ctx.fillRect(0, 0, SLIDE_W, 8);

  // Badge
  ctx.fillStyle = 'rgba(249, 115, 22, 0.2)';
  ctx.strokeStyle = '#f97316';
  ctx.lineWidth = 2;
  roundRect(ctx, 60, 80, 200, 48, 24);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#fb923c';
  ctx.font = '24px sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText(slide.badge || `${index + 1}/${total}`, 240, 115);

  // Intro
  ctx.fillStyle = '#9ca3af';
  ctx.font = '28px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(slide.intro, SLIDE_W / 2, 200);

  // Line1
  ctx.fillStyle = '#d1d5db';
  ctx.font = '36px sans-serif';
  wrapText(ctx, slide.line1, SLIDE_W / 2, 280, SLIDE_W - 120, 44);

  // Hero (large)
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 64px sans-serif';
  wrapText(ctx, slide.hero, SLIDE_W / 2, 520, SLIDE_W - 100, 72);

  // Line2
  ctx.fillStyle = '#f97316';
  ctx.font = '32px sans-serif';
  wrapText(ctx, slide.line2, SLIDE_W / 2, 900, SLIDE_W - 120, 40);

  // Footer
  ctx.fillStyle = '#6b7280';
  ctx.font = '22px sans-serif';
  ctx.fillText('CreativeOS — Soldiom', SLIDE_W / 2, SLIDE_H - 60);

  return canvas;
};

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
): void {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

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

export const renderSlidePreview = (slide: CarouselSlide): string => {
  const canvas = drawSlideToCanvas(slide, 0, 1);
  return canvas.toDataURL('image/png');
};

export const exportCarouselZip = async (
  result: CarouselResult,
  filename = 'carousel-export'
): Promise<void> => {
  const slides = result.slides;
  const blobs: { name: string; blob: Blob }[] = [];

  for (let i = 0; i < slides.length; i++) {
    const canvas = drawSlideToCanvas(slides[i], i, slides.length);
    const blob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('canvas blob failed'))), 'image/png');
    });
    blobs.push({ name: `slide-${String(i + 1).padStart(2, '0')}.png`, blob });
  }

  blobs.push({
    name: 'caption.txt',
    blob: new Blob([result.caption], { type: 'text/plain;charset=utf-8' }),
  });

  // Minimal ZIP without external deps — use download individual files if zip unavailable
  if (blobs.length <= 8) {
    for (const { name, blob } of blobs) {
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${filename}-${name}`;
      a.click();
      URL.revokeObjectURL(url);
      await new Promise((r) => setTimeout(r, 200));
    }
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
