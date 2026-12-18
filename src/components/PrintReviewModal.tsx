import React, { useState } from 'react';
import {
  AlertCircle,
  Download,
  FileSearch,
  FileText,
  Printer,
  RotateCcw,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import type { KopConfig, PrintMargins } from '../types/schedule';

interface PrintReviewModalProps {
  open: boolean;
  onClose: () => void;
  kopConfig: KopConfig;
  margins: PrintMargins;
  onChangeMargins: (next: PrintMargins) => void;
  onChangeKopConfig: (next: KopConfig) => void;
  onBrowserPrint: () => void;
  onDownloadPdf: () => void;
  onDownloadHtml: () => void;
  exportingPdf: boolean;
  iframePrintNotice: boolean;
  children: React.ReactNode;
}

const MARGIN_PRESETS: { label: string; value: number }[] = [
  { label: 'Sempit (4mm)', value: 4 },
  { label: 'Standar (6mm)', value: 6 },
  { label: 'Normal (10mm)', value: 10 },
  { label: 'Lebar (15mm)', value: 15 },
];

export const PrintReviewModal: React.FC<PrintReviewModalProps> = ({
  open,
  onClose,
  kopConfig,
  margins,
  onChangeMargins,
  onChangeKopConfig,
  onBrowserPrint,
  onDownloadPdf,
  onDownloadHtml,
  exportingPdf,
  iframePrintNotice,
  children,
}) => {
  const [syncAll, setSyncAll] = useState<boolean>(false);
  const [reviewZoom, setReviewZoom] = useState<number>(0.52);

  if (!open) return null;

  const isLandscape = kopConfig.paperOrientation === 'landscape';
  const paperW = isLandscape ? 330 : 215;
  const paperH = isLandscape ? 215 : 330;
  const usableW = Math.max(40, paperW - margins.left - margins.right);
  const usableH = Math.max(40, paperH - margins.top - margins.bottom);

  const updateMarginSide = (side: keyof PrintMargins, rawVal: number) => {
    const val = Math.min(25, Math.max(2, Number.isFinite(rawVal) ? rawVal : 6));
    if (syncAll) {
      onChangeMargins({ top: val, right: val, bottom: val, left: val });
    } else {
      onChangeMargins({ ...margins, [side]: val });
    }
  };

  return (
    <div className="no-print fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5">
      <div className="bg-white border border-slate-200 rounded-2xl w-full max-w-6xl max-h-[92vh] flex flex-col shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between gap-4 bg-white">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-indigo-600 text-white flex items-center justify-center shrink-0">
              <FileSearch className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base font-bold text-slate-900 font-display truncate">
                Review & Atur Margin Sebelum Cetak
              </h2>
              <p className="text-xs text-slate-500 font-mono-nums">
                Kertas F4 {isLandscape ? 'Landscape (330 × 215 mm)' : 'Portrait (215 × 330 mm)'} · Area Cetak: {usableW} × {usableH} mm
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg hover:bg-slate-100 cursor-pointer shrink-0"
            aria-label="Tutup jendela review"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Main 2-Column Body */}
        <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12 overflow-hidden">
          {/* Left Panel: Margin & Paper Controls */}
          <div className="lg:col-span-4 border-b lg:border-b-0 lg:border-r border-slate-200 p-4 sm:p-5 overflow-y-auto space-y-5 bg-slate-50/60">
            {/* Presets */}
            <div>
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-700">
                  Preset Margin Cepat
                </span>
                <button
                  type="button"
                  onClick={() => onChangeMargins({ top: 6, right: 6, bottom: 6, left: 6 })}
                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-indigo-600 hover:underline cursor-pointer"
                >
                  <RotateCcw className="w-3 h-3" />
                  Reset
                </button>
              </div>
              <div className="grid grid-cols-2 gap-2">
                {MARGIN_PRESETS.map((preset) => {
                  const isActive =
                    margins.top === preset.value &&
                    margins.right === preset.value &&
                    margins.bottom === preset.value &&
                    margins.left === preset.value;
                  return (
                    <button
                      key={preset.value}
                      type="button"
                      onClick={() =>
                        onChangeMargins({
                          top: preset.value,
                          right: preset.value,
                          bottom: preset.value,
                          left: preset.value,
                        })
                      }
                      className={`px-2.5 py-2 text-xs font-semibold rounded-xl border transition-colors cursor-pointer whitespace-nowrap ${
                        isActive
                          ? 'bg-indigo-600 text-white border-indigo-600'
                          : 'bg-white text-slate-700 border-slate-200 hover:border-indigo-300'
                      }`}
                    >
                      {preset.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Individual Margins */}
            <div className="bg-white border border-slate-200 rounded-xl p-3.5 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-700">
                  Atur Margin (mm)
                </span>
                <label className="inline-flex items-center gap-1.5 text-[11px] font-medium text-slate-600 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={syncAll}
                    onChange={(e) => setSyncAll(e.target.checked)}
                    className="accent-indigo-600 rounded"
                  />
                  Samakan semua
                </label>
              </div>

              {(
                [
                  { key: 'top', label: 'Margin Atas' },
                  { key: 'bottom', label: 'Margin Bawah' },
                  { key: 'left', label: 'Margin Kiri' },
                  { key: 'right', label: 'Margin Kanan' },
                ] as { key: keyof PrintMargins; label: string }[]
              ).map(({ key, label }) => (
                <div key={key} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-slate-700">{label}</span>
                    <div className="flex items-center gap-1">
                      <input
                        type="number"
                        min={2}
                        max={25}
                        value={margins[key]}
                        onChange={(e) => updateMarginSide(key, Number(e.target.value))}
                        className="w-12 px-1.5 py-0.5 text-right font-mono-nums text-xs font-bold border border-slate-300 rounded-md bg-white"
                      />
                      <span className="text-[11px] text-slate-500">mm</span>
                    </div>
                  </div>
                  <input
                    type="range"
                    min={2}
                    max={25}
                    step={1}
                    value={margins[key]}
                    onChange={(e) => updateMarginSide(key, Number(e.target.value))}
                    className="w-full accent-indigo-600 cursor-pointer"
                  />
                </div>
              ))}
            </div>

            {/* Orientation & Page Mode */}
            <div className="bg-white border border-slate-200 rounded-xl p-3.5 space-y-3">
              <div>
                <div className="text-xs font-bold uppercase tracking-wider text-slate-700 mb-2">
                  Orientasi Kertas F4
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      onChangeKopConfig({ ...kopConfig, paperOrientation: 'portrait' })
                    }
                    className={`px-2.5 py-2 text-xs font-semibold rounded-lg border cursor-pointer ${
                      kopConfig.paperOrientation === 'portrait'
                        ? 'bg-indigo-600 text-white border-indigo-600'
                        : 'bg-slate-50 text-slate-700 border-slate-200'
                    }`}
                  >
                    Portrait (215×330)
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      onChangeKopConfig({ ...kopConfig, paperOrientation: 'landscape' })
                    }
                    className={`px-2.5 py-2 text-xs font-semibold rounded-lg border cursor-pointer ${
                      kopConfig.paperOrientation === 'landscape'
                        ? 'bg-indigo-600 text-white border-indigo-600'
                        : 'bg-slate-50 text-slate-700 border-slate-200'
                    }`}
                  >
                    Landscape (330×215)
                  </button>
                </div>
              </div>

              <div>
                <div className="text-xs font-bold uppercase tracking-wider text-slate-700 mb-2">
                  Susunan Halaman
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => onChangeKopConfig({ ...kopConfig, pageMode: 'single' })}
                    className={`px-2.5 py-2 text-xs font-semibold rounded-lg border cursor-pointer ${
                      kopConfig.pageMode === 'single'
                        ? 'bg-emerald-600 text-white border-emerald-600'
                        : 'bg-slate-50 text-slate-700 border-slate-200'
                    }`}
                  >
                    1 Halaman F4
                  </button>
                  <button
                    type="button"
                    onClick={() => onChangeKopConfig({ ...kopConfig, pageMode: 'split' })}
                    className={`px-2.5 py-2 text-xs font-semibold rounded-lg border cursor-pointer ${
                      kopConfig.pageMode === 'split'
                        ? 'bg-emerald-600 text-white border-emerald-600'
                        : 'bg-slate-50 text-slate-700 border-slate-200'
                    }`}
                  >
                    Pisah 2 Halaman
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* Right Panel: Live Paper Margin Preview */}
          <div className="lg:col-span-8 bg-slate-200/80 flex flex-col min-h-[320px] overflow-hidden">
            {/* Preview Sub-toolbar */}
            <div className="px-4 py-2 bg-slate-100 border-b border-slate-200 flex items-center justify-between text-xs text-slate-600">
              <div className="flex items-center gap-2">
                <span className="inline-block w-3 h-3 border border-dashed border-indigo-600 bg-indigo-50" />
                <span>Garis putus-putus menunjukkan batas margin cetak</span>
              </div>
              <div className="inline-flex items-center gap-1 bg-white border border-slate-300 rounded-lg px-1.5 py-0.5">
                <button
                  type="button"
                  onClick={() => setReviewZoom((z) => Math.max(0.35, +(z - 0.08).toFixed(2)))}
                  className="p-1 text-slate-600 hover:text-slate-900 cursor-pointer"
                  title="Perkecil tampilan review"
                >
                  <ZoomOut className="w-3.5 h-3.5" />
                </button>
                <span className="font-mono-nums font-semibold w-10 text-center">
                  {Math.round(reviewZoom * 100)}%
                </span>
                <button
                  type="button"
                  onClick={() => setReviewZoom((z) => Math.min(0.95, +(z + 0.08).toFixed(2)))}
                  className="p-1 text-slate-600 hover:text-slate-900 cursor-pointer"
                  title="Perbesar tampilan review"
                >
                  <ZoomIn className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {/* Scrollable F4 Paper Canvas */}
            <div className="flex-1 overflow-auto p-5 flex justify-center items-start">
              <div
                className="relative bg-white shadow-xl origin-top transition-all duration-150 shrink-0"
                style={{
                  width: `${paperW}mm`,
                  minHeight: `${paperH}mm`,
                  padding: `${margins.top}mm ${margins.right}mm ${margins.bottom}mm ${margins.left}mm`,
                  transform: `scale(${reviewZoom})`,
                  marginBottom: reviewZoom < 1 ? `-${(1 - reviewZoom) * 1050}px` : undefined,
                }}
              >
                {/* Visual Margin Guide Overlay */}
                <div
                  className="pointer-events-none absolute border border-dashed border-indigo-500/70"
                  style={{
                    top: `${margins.top}mm`,
                    right: `${margins.right}mm`,
                    bottom: `${margins.bottom}mm`,
                    left: `${margins.left}mm`,
                  }}
                />
                {children}
              </div>
            </div>
          </div>
        </div>

        {/* Footer Actions & Optional Notice */}
        <div className="px-5 py-3.5 border-t border-slate-200 bg-white space-y-2.5">
          {iframePrintNotice && (
            <div className="px-3.5 py-2 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-amber-600 shrink-0" />
              <span>
                Pratinjau browser ini membatasi dialog cetak langsung. Gunakan tombol{' '}
                <strong>Unduh PDF F4</strong> atau <strong>HTML Cetak</strong> untuk mencetak
                dengan margin yang baru saja Anda atur.
              </span>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="text-xs text-slate-500 font-mono-nums">
              Margin aktif: Atas {margins.top}mm · Bawah {margins.bottom}mm · Kiri {margins.left}mm · Kanan {margins.right}mm
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="px-3.5 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-xl cursor-pointer whitespace-nowrap"
              >
                Tutup
              </button>

              <button
                type="button"
                onClick={onDownloadHtml}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-semibold rounded-xl transition-colors cursor-pointer whitespace-nowrap"
              >
                <FileText className="w-3.5 h-3.5" />
                HTML Cetak
              </button>

              <button
                type="button"
                disabled={exportingPdf}
                onClick={onDownloadPdf}
                className="inline-flex items-center gap-1.5 px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold rounded-xl transition-colors disabled:opacity-50 cursor-pointer whitespace-nowrap"
              >
                <Download className="w-3.5 h-3.5" />
                {exportingPdf ? 'Membuat PDF...' : 'Unduh PDF F4'}
              </button>

              <button
                type="button"
                onClick={onBrowserPrint}
                className="inline-flex items-center gap-1.5 px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold rounded-xl transition-colors cursor-pointer whitespace-nowrap"
              >
                <Printer className="w-3.5 h-3.5" />
                Cetak Langsung
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
