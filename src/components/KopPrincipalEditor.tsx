import React, { useState } from 'react';
import { Building2, Calendar, FileCheck2, ImagePlus, Trash2, Upload } from 'lucide-react';
import type { KopConfig, PrincipalConfig } from '../types/schedule';
import { resizeLogoImage } from '../utils/imageUtils';
import { formatIndonesianDate } from '../utils/xmlParser';

interface KopPrincipalEditorProps {
  kopConfig: KopConfig;
  principalConfig: PrincipalConfig;
  onChangeKop: (next: KopConfig) => void;
  onChangePrincipal: (next: PrincipalConfig) => void;
}

export const KopPrincipalEditor: React.FC<KopPrincipalEditorProps> = ({
  kopConfig,
  principalConfig,
  onChangeKop,
  onChangePrincipal,
}) => {
  const [logoError, setLogoError] = useState<string | null>(null);
  const [kabLogoError, setKabLogoError] = useState<string | null>(null);
  const [uploadingLogo, setUploadingLogo] = useState(false);
  const [uploadingKabLogo, setUploadingKabLogo] = useState(false);

  const handleKabLogoFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setKabLogoError(null);
    setUploadingKabLogo(true);
    try {
      const dataUrl = await resizeLogoImage(file, 220);
      onChangeKop({ ...kopConfig, kabupatenLogoDataUrl: dataUrl, showLogo: true });
    } catch (err) {
      setKabLogoError(err instanceof Error ? err.message : 'Gagal memproses logo kabupaten.');
    } finally {
      setUploadingKabLogo(false);
      e.target.value = '';
    }
  };

  const handleLogoFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setLogoError(null);
    setUploadingLogo(true);
    try {
      const dataUrl = await resizeLogoImage(file, 220);
      onChangeKop({ ...kopConfig, logoDataUrl: dataUrl, showLogo: true });
    } catch (err) {
      setLogoError(err instanceof Error ? err.message : 'Gagal memproses logo sekolah.');
    } finally {
      setUploadingLogo(false);
      e.target.value = '';
    }
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left: Edit Kop Surat & Dual Logo (Kabupaten Kiri + Sekolah Kanan) */}
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-2xl p-6 space-y-5">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-violet-600 text-white flex items-center justify-center shrink-0">
              <Building2 className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-slate-900 font-display">
                Kop Surat & Logo Resmi
              </h2>
              <p className="text-xs text-slate-500">
                Pasang Logo Kabupaten di sebelah kiri dan Logo Sekolah di sebelah kanan Kop Surat.
              </p>
            </div>
          </div>

          {/* Dual Logo Upload Cards */}
          <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {/* Left: Logo Kabupaten */}
              <div className="bg-white border border-slate-200 rounded-xl p-3 flex items-center gap-3">
                <div className="w-16 h-16 rounded-lg bg-slate-50 border border-slate-200 flex items-center justify-center overflow-hidden shrink-0">
                  {kopConfig.kabupatenLogoDataUrl ? (
                    <img
                      src={kopConfig.kabupatenLogoDataUrl}
                      alt="Logo Kabupaten"
                      className="w-14 h-14 object-contain"
                    />
                  ) : (
                    <ImagePlus className="w-6 h-6 text-slate-300" />
                  )}
                </div>
                <div className="flex-1 min-w-0 space-y-1.5">
                  <div className="text-xs font-bold text-slate-800">
                    Logo Kabupaten (Kiri)
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <label className="inline-flex items-center gap-1.5 px-2.5 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white text-[11px] font-semibold rounded-lg cursor-pointer transition-colors whitespace-nowrap">
                      <Upload className="w-3 h-3" />
                      {uploadingKabLogo ? 'Memproses...' : 'Unggah Logo'}
                      <input
                        type="file"
                        accept="image/png,image/jpeg,image/webp,image/svg+xml"
                        onChange={handleKabLogoFileChange}
                        className="hidden"
                      />
                    </label>
                    {kopConfig.kabupatenLogoDataUrl && (
                      <button
                        type="button"
                        onClick={() => onChangeKop({ ...kopConfig, kabupatenLogoDataUrl: '' })}
                        className="inline-flex items-center gap-1 px-2 py-1.5 text-[11px] font-semibold text-rose-600 bg-rose-50 hover:bg-rose-100 rounded-lg cursor-pointer whitespace-nowrap"
                        title="Hapus Logo Kabupaten"
                      >
                        <Trash2 className="w-3 h-3" />
                        Hapus
                      </button>
                    )}
                  </div>
                  {kabLogoError && <p className="text-[11px] text-rose-600">{kabLogoError}</p>}
                </div>
              </div>

              {/* Right: Logo Sekolah */}
              <div className="bg-white border border-slate-200 rounded-xl p-3 flex items-center gap-3">
                <div className="w-16 h-16 rounded-lg bg-slate-50 border border-slate-200 flex items-center justify-center overflow-hidden shrink-0">
                  {kopConfig.logoDataUrl ? (
                    <img
                      src={kopConfig.logoDataUrl}
                      alt="Logo Sekolah"
                      className="w-14 h-14 object-contain"
                    />
                  ) : (
                    <ImagePlus className="w-6 h-6 text-slate-300" />
                  )}
                </div>
                <div className="flex-1 min-w-0 space-y-1.5">
                  <div className="text-xs font-bold text-slate-800">
                    Logo Sekolah (Kanan)
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <label className="inline-flex items-center gap-1.5 px-2.5 py-1.5 bg-violet-600 hover:bg-violet-700 text-white text-[11px] font-semibold rounded-lg cursor-pointer transition-colors whitespace-nowrap">
                      <Upload className="w-3 h-3" />
                      {uploadingLogo ? 'Memproses...' : 'Unggah Logo'}
                      <input
                        type="file"
                        accept="image/png,image/jpeg,image/webp,image/svg+xml"
                        onChange={handleLogoFileChange}
                        className="hidden"
                      />
                    </label>
                    {kopConfig.logoDataUrl && (
                      <button
                        type="button"
                        onClick={() => onChangeKop({ ...kopConfig, logoDataUrl: '' })}
                        className="inline-flex items-center gap-1 px-2 py-1.5 text-[11px] font-semibold text-rose-600 bg-rose-50 hover:bg-rose-100 rounded-lg cursor-pointer whitespace-nowrap"
                        title="Hapus Logo Sekolah"
                      >
                        <Trash2 className="w-3 h-3" />
                        Hapus
                      </button>
                    )}
                  </div>
                  {logoError && <p className="text-[11px] text-rose-600">{logoError}</p>}
                </div>
              </div>
            </div>

            <label className="inline-flex items-center gap-2 text-xs text-slate-600 cursor-pointer pt-1">
              <input
                type="checkbox"
                checked={kopConfig.showLogo}
                onChange={(e) => onChangeKop({ ...kopConfig, showLogo: e.target.checked })}
                className="accent-violet-600 rounded"
              />
              Tampilkan logo Kabupaten (kiri) &amp; logo Sekolah (kanan) di Kop Surat F4
            </label>
          </div>

          {/* 4 Kop Lines */}
          <div className="space-y-3">
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Baris 1 (Pemerintah Daerah / Yayasan)
              </label>
              <input
                type="text"
                value={kopConfig.line1}
                onChange={(e) => onChangeKop({ ...kopConfig, line1: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-violet-500"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Baris 2 (Dinas Pendidikan / Kementerian)
              </label>
              <input
                type="text"
                value={kopConfig.line2}
                onChange={(e) => onChangeKop({ ...kopConfig, line2: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-violet-500"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Baris 3 (Nama Sekolah — Cetak Tebal Besar)
              </label>
              <input
                type="text"
                value={kopConfig.line3}
                onChange={(e) => onChangeKop({ ...kopConfig, line3: e.target.value })}
                className="w-full px-3 py-2 text-sm font-bold border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-violet-500"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Baris 4 (Alamat, Telepon, Email, Website)
              </label>
              <input
                type="text"
                value={kopConfig.line4}
                onChange={(e) => onChangeKop({ ...kopConfig, line4: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-violet-500"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Judul Dokumen Jadwal
                </label>
                <input
                  type="text"
                  value={kopConfig.titleText}
                  onChange={(e) => onChangeKop({ ...kopConfig, titleText: e.target.value })}
                  className="w-full px-3 py-2 text-sm font-semibold border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-violet-500"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Subjudul (Tahun Pelajaran / Berlaku)
                </label>
                <input
                  type="text"
                  value={kopConfig.subtitleText}
                  onChange={(e) => onChangeKop({ ...kopConfig, subtitleText: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-violet-500"
                />
              </div>
            </div>
          </div>
        </div>

        {/* Right: Kepala Sekolah & Pengaturan Kertas F4 */}
        <div className="lg:col-span-5 space-y-6">
          <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0">
                <FileCheck2 className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-lg font-bold text-slate-900 font-display">
                  Tanggal & Kepala Sekolah
                </h2>
                <p className="text-xs text-slate-500">
                  Blok tanda tangan pengesahan pada bagian bawah jadwal F4.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Kota / Kabupaten
                </label>
                <input
                  type="text"
                  value={principalConfig.city}
                  onChange={(e) =>
                    onChangePrincipal({ ...principalConfig, city: e.target.value })
                  }
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Tanggal Pengesahan
                </label>
                <div className="flex gap-1.5">
                  <input
                    type="text"
                    value={principalConfig.dateText}
                    onChange={(e) =>
                      onChangePrincipal({ ...principalConfig, dateText: e.target.value })
                    }
                    className="flex-1 min-w-0 px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      onChangePrincipal({
                        ...principalConfig,
                        dateText: formatIndonesianDate(new Date()),
                      })
                    }
                    title="Gunakan tanggal hari ini"
                    className="px-2.5 py-2 bg-emerald-50 text-emerald-700 hover:bg-emerald-100 rounded-lg cursor-pointer shrink-0"
                  >
                    <Calendar className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Label Jabatan
              </label>
              <input
                type="text"
                value={principalConfig.roleLabel}
                onChange={(e) =>
                  onChangePrincipal({ ...principalConfig, roleLabel: e.target.value })
                }
                placeholder="Kepala Sekolah"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Nama Kepala Sekolah & Gelar
              </label>
              <input
                type="text"
                value={principalConfig.name}
                onChange={(e) =>
                  onChangePrincipal({ ...principalConfig, name: e.target.value })
                }
                className="w-full px-3 py-2 text-sm font-semibold border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                NIP Kepala Sekolah
              </label>
              <input
                type="text"
                value={principalConfig.nip}
                onChange={(e) =>
                  onChangePrincipal({ ...principalConfig, nip: e.target.value })
                }
                className="w-full px-3 py-2 text-sm font-mono-nums border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>
          </div>

          {/* Live Mini Preview of Signature Block */}
          <div className="bg-white border border-slate-200 rounded-2xl p-5">
            <div className="text-xs font-semibold text-slate-500 mb-3">
              Pratinjau Blok Pengesahan
            </div>
            <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 flex justify-end">
              <div className="text-left text-xs text-slate-900 min-w-[210px]">
                <div>
                  {principalConfig.city}, {principalConfig.dateText}
                </div>
                <div className="font-medium mt-0.5">{principalConfig.roleLabel},</div>
                <div className="h-12" />
                <div className="font-bold underline">{principalConfig.name}</div>
                <div className="font-mono-nums text-[11px] mt-0.5">
                  NIP. {principalConfig.nip}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
