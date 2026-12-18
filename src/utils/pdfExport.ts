import { toPng } from 'html-to-image';
import { jsPDF } from 'jspdf';
import type { PrintMargins } from '../types/schedule';

export interface F4ExportOptions {
  orientation: 'landscape' | 'portrait';
  pageMode: 'single' | 'split';
  fileName: string;
  title?: string;
  margins?: PrintMargins;
}

function sanitizeFileName(name: string): string {
  const cleaned = name
    .trim()
    .replace(/[^a-zA-Z0-9\u00C0-\u024F\s_-]/g, '')
    .replace(/\s+/g, '_');
  return cleaned || 'Jadwal_Pelajaran';
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Gagal memproses gambar pratinjau F4.'));
    img.src = src;
  });
}

function collectSameOriginCss(): string {
  const chunks: string[] = [];
  for (const sheet of Array.from(document.styleSheets)) {
    try {
      const rules = sheet.cssRules;
      if (!rules) continue;
      for (const rule of Array.from(rules)) {
        chunks.push(rule.cssText);
      }
    } catch {
      // Skip cross-origin stylesheets (e.g. external font CDN) cleanly
    }
  }
  return chunks.join('\n');
}

export async function exportF4Pdf(
  sheetElement: HTMLElement,
  options: F4ExportOptions
): Promise<void> {
  const isLandscape = options.orientation === 'landscape';
  const margins: PrintMargins = options.margins || { top: 6, right: 6, bottom: 6, left: 6 };
  const pageW = isLandscape ? 330 : 215;
  const pageH = isLandscape ? 215 : 330;
  const usableW = Math.max(40, pageW - margins.left - margins.right);
  const usableH = Math.max(40, pageH - margins.top - margins.bottom);
  const sheetWidthCss = `${usableW}mm`;

  const host = document.createElement('div');
  host.style.position = 'fixed';
  host.style.left = '-99999px';
  host.style.top = '0';
  host.style.backgroundColor = '#ffffff';
  host.style.zIndex = '-1';
  host.style.pointerEvents = 'none';

  const clone = sheetElement.cloneNode(true) as HTMLElement;
  clone.classList.remove('transition-transform', 'duration-150', 'rounded-lg');
  clone.style.transform = 'none';
  clone.style.margin = '0';
  clone.style.marginBottom = '0';
  clone.style.boxShadow = 'none';
  clone.style.borderRadius = '0';
  clone.style.minHeight = 'auto';
  clone.style.height = 'auto';
  clone.style.width = sheetWidthCss;
  clone.style.padding = '0';
  clone.style.backgroundColor = '#ffffff';
  // Lock fonts to system fonts BEFORE measuring & capturing with skipFonts: true
  // so <foreignObject> layout matches DOM measurements pixel-for-pixel without overflow.
  clone.style.fontFamily = 'Arial, Helvetica, sans-serif';

  clone.querySelectorAll<HTMLElement>('.font-display').forEach((el) => {
    el.style.fontFamily = 'Arial, Helvetica, sans-serif';
  });
  clone.querySelectorAll<HTMLElement>('.font-mono-nums').forEach((el) => {
    el.style.fontFamily = '"Courier New", ui-monospace, monospace';
  });
  clone.querySelectorAll<HTMLElement>('.overflow-x-auto').forEach((el) => {
    el.style.overflow = 'visible';
  });
  clone.querySelectorAll<HTMLElement>('table').forEach((tbl) => {
    const parent = tbl.parentElement;
    if (parent && parent !== clone) {
      parent.style.paddingBottom = '16px';
      parent.style.overflow = 'visible';
    }
  });

  host.appendChild(clone);
  document.body.appendChild(host);

  try {
    await new Promise<void>((resolve) =>
      requestAnimationFrame(() => requestAnimationFrame(() => resolve()))
    );

    const cloneRect = clone.getBoundingClientRect();
    const breakOffsetsPx = Array.from(clone.querySelectorAll<HTMLElement>('.f4-page-break'))
      .map((el) => el.getBoundingClientRect().top - cloneRect.top)
      .filter((offset) => offset > 24 && offset < cloneRect.height - 24)
      .sort((a, b) => a - b);

    const pngDataUrl = await toPng(clone, {
      pixelRatio: 2.5,
      backgroundColor: '#ffffff',
      skipFonts: true,
      cacheBust: false,
    });

    const img = await loadImage(pngDataUrl);
    const scaleFactor = img.naturalHeight / cloneRect.height;

    const cutPoints: number[] = [0];
    for (const offsetPx of breakOffsetsPx) {
      const imgY = Math.round(offsetPx * scaleFactor);
      if (imgY > cutPoints[cutPoints.length - 1] + 20 && imgY < img.naturalHeight - 20) {
        cutPoints.push(imgY);
      }
    }
    cutPoints.push(img.naturalHeight);

    const pageFormat: [number, number] = isLandscape ? [330, 215] : [215, 330];
    const doc = new jsPDF({
      orientation: isLandscape ? 'landscape' : 'portrait',
      unit: 'mm',
      format: pageFormat,
      compress: true,
    });

    const docPageW = doc.internal.pageSize.getWidth();
    const docPageH = doc.internal.pageSize.getHeight();
    const docUsableW = Math.max(40, docPageW - margins.left - margins.right);
    const docUsableH = Math.max(40, docPageH - margins.top - margins.bottom);

    for (let i = 0; i < cutPoints.length - 1; i++) {
      const yStart = cutPoints[i];
      const yEnd = cutPoints[i + 1];
      const sliceHeight = yEnd - yStart;
      if (sliceHeight <= 10) continue;

      const canvas = document.createElement('canvas');
      canvas.width = img.naturalWidth;
      canvas.height = sliceHeight;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        throw new Error('Gagal menginisialisasi kanvas PDF.');
      }

      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(
        img,
        0,
        yStart,
        img.naturalWidth,
        sliceHeight,
        0,
        0,
        img.naturalWidth,
        sliceHeight
      );

      const sliceUrl = canvas.toDataURL('image/png');
      const fitScale = Math.min(docUsableW / canvas.width, docUsableH / canvas.height);
      const drawW = canvas.width * fitScale;
      const drawH = canvas.height * fitScale;
      const x = margins.left + (docUsableW - drawW) / 2;
      const y = margins.top;

      if (i > 0) {
        doc.addPage(pageFormat, isLandscape ? 'landscape' : 'portrait');
      }
      doc.addImage(sliceUrl, 'PNG', x, y, drawW, drawH, undefined, 'FAST');
    }

    doc.save(`${sanitizeFileName(options.fileName)}_F4.pdf`);
  } finally {
    host.remove();
  }
}

export function exportF4PrintableHtml(
  sheetElement: HTMLElement,
  options: F4ExportOptions
): void {
  const isLandscape = options.orientation === 'landscape';
  const margins: PrintMargins = options.margins || { top: 6, right: 6, bottom: 6, left: 6 };
  const pageSizeCss = isLandscape ? '330mm 215mm' : '215mm 330mm';
  const sheetWidthCss = isLandscape ? '330mm' : '215mm';

  const clone = sheetElement.cloneNode(true) as HTMLElement;
  clone.style.transform = 'none';
  clone.style.margin = '0 auto';
  clone.style.marginBottom = '0';

  const collectedCss = collectSameOriginCss();
  const safeTitle = (options.title || options.fileName || 'Jadwal Pelajaran F4')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');

  const htmlDoc = `<!doctype html>
<html lang="id">
<head>
  <meta charset="UTF-8" />
  <title>${safeTitle}</title>
  <style>
${collectedCss}
    @page { size: ${pageSizeCss}; margin: ${margins.top}mm ${margins.right}mm ${margins.bottom}mm ${margins.left}mm; }
    body {
      background: #f1f5f9;
      margin: 0;
      padding: 20px;
      font-family: 'Plus Jakarta Sans', 'DM Sans', -apple-system, BlinkMacSystemFont, sans-serif;
    }
    .print-toolbar {
      max-width: ${sheetWidthCss};
      margin: 0 auto 16px auto;
      background: #ffffff;
      border: 1px solid #cbd5e1;
      border-radius: 12px;
      padding: 12px 16px;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
    }
    .print-btn {
      background: #4f46e5;
      color: #ffffff;
      border: none;
      border-radius: 8px;
      padding: 8px 16px;
      font-weight: 700;
      font-size: 13px;
      cursor: pointer;
    }
    .print-btn:hover { background: #4338ca; }
    @media print {
      body { background: #ffffff !important; padding: 0 !important; }
      .print-toolbar { display: none !important; }
    }
  </style>
</head>
<body>
  <div class="print-toolbar no-print">
    <div>
      <strong style="font-size:14px;color:#0f172a;">${safeTitle}</strong>
      <div style="font-size:12px;color:#475569;">Ukuran Kertas F4 (${isLandscape ? 'Landscape 330×215 mm' : 'Portrait 215×330 mm'})</div>
    </div>
    <button type="button" class="print-btn" onclick="window.print()">Cetak Sekarang</button>
  </div>
  ${clone.outerHTML}
  <script>
    window.addEventListener('load', function () {
      setTimeout(function () { window.print(); }, 250);
    });
  </script>
</body>
</html>`;

  const blob = new Blob([htmlDoc], { type: 'text/html;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `${sanitizeFileName(options.fileName)}_Siap_Cetak_F4.html`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 5000);
}
