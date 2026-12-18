import React, { useState } from 'react';
import { Clock, Coffee, Flag, Plus, RotateCcw, Trash2, Wand2 } from 'lucide-react';
import {
  DAYS_META,
  type BreakSlot,
  type DailyActivity,
  type DayKey,
  type PeriodSlot,
  type TimeConfig,
} from '../types/schedule';
import {
  buildDefaultDailyActivities,
  formatMinutesToTime,
} from '../utils/xmlParser';

interface BreakTimeEditorProps {
  timeConfig: TimeConfig;
  onChange: (next: TimeConfig) => void;
}

function parseTimeToMins(t: string): number {
  const m = t.trim().match(/^(\d{1,2}):(\d{2})$/);
  if (!m) return 7 * 60 + 30;
  return parseInt(m[1], 10) * 60 + parseInt(m[2], 10);
}

function padTime(t: string): string {
  const m = t.trim().match(/^(\d{1,2}):(\d{2})$/);
  if (!m) return t;
  return `${m[1].padStart(2, '0')}:${m[2]}`;
}

export const BreakTimeEditor: React.FC<BreakTimeEditorProps> = ({
  timeConfig,
  onChange,
}) => {
  const [activeProfile, setActiveProfile] = useState<'regular' | 'friday'>('regular');
  const [autoStartTime, setAutoStartTime] = useState('07:30');
  const [autoDuration, setAutoDuration] = useState(40);
  const [fridayAutoStartTime, setFridayAutoStartTime] = useState('07:30');
  const [fridayAutoDuration, setFridayAutoDuration] = useState(35);

  const isFridayTab = activeProfile === 'friday';
  const periods = isFridayTab ? timeConfig.fridayPeriods : timeConfig.regularPeriods;
  const breaks = isFridayTab ? timeConfig.fridayBreaks : timeConfig.regularBreaks;

  const updatePeriods = (nextPeriods: PeriodSlot[]) => {
    if (isFridayTab) {
      onChange({ ...timeConfig, fridayPeriods: nextPeriods });
    } else {
      onChange({ ...timeConfig, regularPeriods: nextPeriods });
    }
  };

  const updateBreaks = (nextBreaks: BreakSlot[]) => {
    if (isFridayTab) {
      onChange({ ...timeConfig, fridayBreaks: nextBreaks });
    } else {
      onChange({ ...timeConfig, regularBreaks: nextBreaks });
    }
  };

  const handleRecalculateTimes = () => {
    const startMins = parseTimeToMins(isFridayTab ? fridayAutoStartTime : autoStartTime);
    const jpDuration = Math.max(15, isFridayTab ? fridayAutoDuration : autoDuration);
    let cursor = startMins;

    // Include any pre-period-1 breaks (afterPeriod === 0)
    const sortedBreaks = [...breaks].sort((a, b) => a.afterPeriod - b.afterPeriod);
    const updatedBreaks = [...sortedBreaks];

    const preBreak = updatedBreaks.find((b) => b.afterPeriod === 0);
    if (preBreak) {
      const bDur = Math.max(5, parseTimeToMins(preBreak.endtime) - parseTimeToMins(preBreak.starttime));
      preBreak.starttime = padTime(formatMinutesToTime(cursor));
      cursor += bDur;
      preBreak.endtime = padTime(formatMinutesToTime(cursor));
    }

    const nextPeriods = periods.map((p) => {
      const pStart = cursor;
      const pEnd = pStart + jpDuration;
      cursor = pEnd;

      const brk = updatedBreaks.find((b) => b.afterPeriod === p.period);
      if (brk) {
        const bDur = Math.max(5, parseTimeToMins(brk.endtime) - parseTimeToMins(brk.starttime));
        brk.starttime = padTime(formatMinutesToTime(cursor));
        cursor += bDur;
        brk.endtime = padTime(formatMinutesToTime(cursor));
      }

      return {
        ...p,
        starttime: padTime(formatMinutesToTime(pStart)),
        endtime: padTime(formatMinutesToTime(pEnd)),
      };
    });

    if (isFridayTab) {
      onChange({
        ...timeConfig,
        fridayPeriods: nextPeriods,
        fridayBreaks: updatedBreaks,
      });
    } else {
      onChange({
        ...timeConfig,
        regularPeriods: nextPeriods,
        regularBreaks: updatedBreaks,
      });
    }
  };

  const handleAddPeriod = () => {
    const nextNum = periods.length > 0 ? Math.max(...periods.map((p) => p.period)) + 1 : 1;
    const lastEnd = periods.length > 0 ? parseTimeToMins(periods[periods.length - 1].endtime) : 7 * 60 + 30;
    const dur = isFridayTab ? 35 : 40;
    updatePeriods([
      ...periods,
      {
        period: nextNum,
        name: String(nextNum),
        starttime: padTime(formatMinutesToTime(lastEnd)),
        endtime: padTime(formatMinutesToTime(lastEnd + dur)),
      },
    ]);
  };

  const handleAddBreak = () => {
    const defaultAfter = isFridayTab ? 3 : 4;
    const refPeriod = periods.find((p) => p.period === defaultAfter) || periods[0];
    const start = refPeriod ? refPeriod.endtime : '10:00';
    const startMins = parseTimeToMins(start);
    const newBreak: BreakSlot = {
      id: `brk-${activeProfile}-${Date.now()}`,
      afterPeriod: refPeriod ? refPeriod.period : 0,
      label: isFridayTab ? 'ISTIRAHAT JUMAT' : 'ISTIRAHAT',
      starttime: padTime(formatMinutesToTime(startMins)),
      endtime: padTime(formatMinutesToTime(startMins + 20)),
    };
    updateBreaks([...breaks, newBreak]);
  };

  const handleCopyRegularToFriday = () => {
    onChange({
      ...timeConfig,
      fridayPeriods: timeConfig.regularPeriods.map((p) => ({ ...p })),
      fridayBreaks: timeConfig.regularBreaks.map((b, i) => ({
        ...b,
        id: `brk-fri-copy-${Date.now()}-${i}`,
      })),
    });
  };

  return (
    <div className="space-y-6">
      {/* Top Banner & Friday Toggle */}
      <div className="bg-white border border-slate-200 rounded-2xl p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900 font-display">
            Pengatur Jam Pelajaran & Jam Istirahat
          </h2>
          <p className="text-sm text-slate-600 mt-1">
            Atur jam masuk, durasi per jam pelajaran, serta posisi jam istirahat secara terpisah
            antara Hari Biasa (Senin–Kamis & Sabtu) dengan Hari Jumat.
          </p>
        </div>

        <label className="flex items-center gap-3 px-4 py-3 rounded-xl bg-teal-50 border border-teal-200 cursor-pointer shrink-0">
          <input
            type="checkbox"
            checked={timeConfig.useDifferentFridaySchedule}
            onChange={(e) =>
              onChange({ ...timeConfig, useDifferentFridaySchedule: e.target.checked })
            }
            className="w-4 h-4 accent-teal-600 rounded"
          />
          <div>
            <div className="text-sm font-semibold text-teal-950">
              Bedakan Jam & Istirahat Hari Jumat
            </div>
            <div className="text-xs text-teal-700">
              Tabel cetak F4 otomatis menampilkan waktu khusus pada baris Jumat
            </div>
          </div>
        </label>
      </div>

      {/* Mode Switcher Tabs: Regular vs Friday */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="inline-flex p-1 bg-slate-200/80 rounded-xl">
          <button
            type="button"
            onClick={() => setActiveProfile('regular')}
            className={`px-4 py-2 text-sm font-semibold rounded-lg transition-all cursor-pointer whitespace-nowrap ${
              activeProfile === 'regular'
                ? 'bg-indigo-600 text-white shadow-sm'
                : 'text-slate-700 hover:text-slate-900'
            }`}
          >
            Hari Biasa (Senin–Kamis & Sabtu)
          </button>
          <button
            type="button"
            onClick={() => setActiveProfile('friday')}
            className={`px-4 py-2 text-sm font-semibold rounded-lg transition-all cursor-pointer whitespace-nowrap ${
              activeProfile === 'friday'
                ? 'bg-teal-600 text-white shadow-sm'
                : 'text-slate-700 hover:text-slate-900'
            }`}
          >
            Khusus Hari Jumat
          </button>
        </div>

        {isFridayTab && (
          <button
            type="button"
            onClick={handleCopyRegularToFriday}
            className="px-3.5 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors cursor-pointer whitespace-nowrap"
          >
            Salin Pola dari Hari Biasa
          </button>
        )}
      </div>

      {isFridayTab && !timeConfig.useDifferentFridaySchedule && (
        <div className="bg-amber-50 border border-amber-200 text-amber-900 text-sm px-4 py-3 rounded-xl">
          Opsi <strong>Bedakan Jam & Istirahat Hari Jumat</strong> sedang nonaktif. Aktifkan
          kotak centang di kanan atas agar jadwal cetak memakai konfigurasi Hari Jumat di bawah ini.
        </div>
      )}

      {/* Auto-Calculate Toolbar */}
      <div className="bg-white border border-slate-200 rounded-2xl p-5">
        <div className="flex flex-wrap items-end gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              Jam Mulai ({isFridayTab ? 'Jumat' : 'Hari Biasa'})
            </label>
            <input
              type="text"
              value={isFridayTab ? fridayAutoStartTime : autoStartTime}
              onChange={(e) =>
                isFridayTab
                  ? setFridayAutoStartTime(e.target.value)
                  : setAutoStartTime(e.target.value)
              }
              placeholder="07:30"
              className="w-28 px-3 py-2 text-sm font-mono-nums border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              Durasi 1 JP (Menit)
            </label>
            <input
              type="number"
              min={15}
              max={90}
              value={isFridayTab ? fridayAutoDuration : autoDuration}
              onChange={(e) => {
                const v = parseInt(e.target.value || '35', 10);
                if (isFridayTab) setFridayAutoDuration(v);
                else setAutoDuration(v);
              }}
              className="w-28 px-3 py-2 text-sm font-mono-nums border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>
          <button
            type="button"
            onClick={handleRecalculateTimes}
            className={`inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white rounded-lg transition-colors cursor-pointer ${
              isFridayTab
                ? 'bg-teal-600 hover:bg-teal-700'
                : 'bg-indigo-600 hover:bg-indigo-700'
            }`}
          >
            <Wand2 className="w-4 h-4" />
            Hitung Jam Otomatis (Sesuai Istirahat)
          </button>
        </div>
      </div>

      {/* Main Two-Column Editor: Jam Pelajaran + Jam Istirahat */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Jam Pelajaran */}
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-2xl p-5">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2.5">
              <div
                className={`w-9 h-9 rounded-xl flex items-center justify-center text-white ${
                  isFridayTab ? 'bg-teal-600' : 'bg-indigo-600'
                }`}
              >
                <Clock className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-base font-bold text-slate-900 font-display">
                  Daftar Jam Pelajaran ({isFridayTab ? 'Hari Jumat' : 'Hari Biasa'})
                </h3>
                <p className="text-xs text-slate-500">
                  Total {periods.length} jam pelajaran
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={handleAddPeriod}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-indigo-700 bg-indigo-50 hover:bg-indigo-100 rounded-lg transition-colors cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              Tambah Jam
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-xs font-semibold text-slate-500">
                  <th className="text-left py-2 px-2">Jam Ke</th>
                  <th className="text-left py-2 px-2">Label</th>
                  <th className="text-left py-2 px-2">Mulai</th>
                  <th className="text-left py-2 px-2">Selesai</th>
                  <th className="text-right py-2 px-2">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {periods.map((p, idx) => (
                  <tr key={p.period} className="hover:bg-slate-50">
                    <td className="py-2 px-2 font-mono-nums font-semibold text-slate-700">
                      {p.period}
                    </td>
                    <td className="py-2 px-2">
                      <input
                        type="text"
                        value={p.name}
                        onChange={(e) => {
                          const next = [...periods];
                          next[idx] = { ...p, name: e.target.value };
                          updatePeriods(next);
                        }}
                        className="w-20 px-2.5 py-1.5 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                      />
                    </td>
                    <td className="py-2 px-2">
                      <input
                        type="text"
                        value={p.starttime}
                        onChange={(e) => {
                          const next = [...periods];
                          next[idx] = { ...p, starttime: e.target.value };
                          updatePeriods(next);
                        }}
                        className="w-24 px-2.5 py-1.5 font-mono-nums border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                      />
                    </td>
                    <td className="py-2 px-2">
                      <input
                        type="text"
                        value={p.endtime}
                        onChange={(e) => {
                          const next = [...periods];
                          next[idx] = { ...p, endtime: e.target.value };
                          updatePeriods(next);
                        }}
                        className="w-24 px-2.5 py-1.5 font-mono-nums border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                      />
                    </td>
                    <td className="py-2 px-2 text-right">
                      <button
                        type="button"
                        disabled={periods.length <= 1}
                        onClick={() => updatePeriods(periods.filter((_, i) => i !== idx))}
                        className="p-1.5 text-slate-400 hover:text-rose-600 disabled:opacity-30 cursor-pointer"
                        title="Hapus jam"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Jam Istirahat & Kegiatan */}
        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-2xl p-5">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-amber-500 text-white flex items-center justify-center">
                <Coffee className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-base font-bold text-slate-900 font-display">
                  Slot Istirahat & Pembiasaan
                </h3>
                <p className="text-xs text-slate-500">
                  {isFridayTab ? 'Tampil khusus pada Hari Jumat' : 'Tampil pada Senin–Kamis & Sabtu'}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={handleAddBreak}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-amber-800 bg-amber-50 hover:bg-amber-100 rounded-lg transition-colors cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              Tambah Istirahat
            </button>
          </div>

          {breaks.length === 0 ? (
            <div className="text-center py-8 px-4 border border-dashed border-slate-200 rounded-xl text-sm text-slate-500">
              Belum ada jam istirahat pada profil ini. Klik <strong>Tambah Istirahat</strong> untuk
              menambahkan baris istirahat atau pembiasaan pagi.
            </div>
          ) : (
            <div className="space-y-3">
              {breaks.map((brk, idx) => (
                <div
                  key={brk.id}
                  className="p-4 rounded-xl border border-amber-200 bg-amber-50/40 space-y-3"
                >
                  <div className="flex items-center justify-between gap-2">
                    <input
                      type="text"
                      value={brk.label}
                      onChange={(e) => {
                        const next = [...breaks];
                        next[idx] = { ...brk, label: e.target.value };
                        updateBreaks(next);
                      }}
                      placeholder="Misal: ISTIRAHAT 1 / IMTAQ"
                      className="flex-1 px-3 py-1.5 text-sm font-semibold bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-500"
                    />
                    <button
                      type="button"
                      onClick={() => updateBreaks(breaks.filter((b) => b.id !== brk.id))}
                      className="p-1.5 text-slate-400 hover:text-rose-600 cursor-pointer"
                      title="Hapus slot istirahat"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>

                  <div className="grid grid-cols-3 gap-2">
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                        Posisi Slot
                      </label>
                      <select
                        value={brk.afterPeriod}
                        onChange={(e) => {
                          const next = [...breaks];
                          next[idx] = { ...brk, afterPeriod: parseInt(e.target.value, 10) };
                          updateBreaks(next);
                        }}
                        className="w-full px-2 py-1.5 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-500"
                      >
                        <option value={0}>Sebelum Jam ke-1</option>
                        {periods.map((p) => (
                          <option key={p.period} value={p.period}>
                            Setelah Jam ke-{p.period}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                        Mulai
                      </label>
                      <input
                        type="text"
                        value={brk.starttime}
                        onChange={(e) => {
                          const next = [...breaks];
                          next[idx] = { ...brk, starttime: e.target.value };
                          updateBreaks(next);
                        }}
                        className="w-full px-2.5 py-1.5 text-xs font-mono-nums bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-500"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                        Selesai
                      </label>
                      <input
                        type="text"
                        value={brk.endtime}
                        onChange={(e) => {
                          const next = [...breaks];
                          next[idx] = { ...brk, endtime: e.target.value };
                          updateBreaks(next);
                        }}
                        className="w-full px-2.5 py-1.5 text-xs font-mono-nums bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-500"
                      />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Kegiatan Pagi & Pembiasaan Harian (Upacara, Senam, Imtak, Literasi Numerasi) */}
      <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-rose-600 text-white flex items-center justify-center shrink-0">
              <Flag className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-lg font-bold text-slate-900 font-display">
                Kegiatan Harian & Pembiasaan Pagi
              </h3>
              <p className="text-xs text-slate-500">
                Atur keterangan kegiatan per hari seperti Upacara (Senin), Senam (Selasa–Kamis),
                Imtak (Jumat), dan Literasi Numerasi (Sabtu).
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() =>
                onChange({
                  ...timeConfig,
                  dailyActivities: buildDefaultDailyActivities(),
                })
              }
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Muat Pola Standar
            </button>
            <button
              type="button"
              onClick={() => {
                const current = timeConfig.dailyActivities || [];
                const newAct: DailyActivity = {
                  id: `act-${Date.now()}`,
                  dayKey: 'senin',
                  label: 'KEGIATAN SEKOLAH',
                  starttime: '07:15',
                  endtime: '07:30',
                  placement: 'before_p1',
                  afterPeriod: 0,
                  color: '#2563EB',
                  enabled: true,
                };
                onChange({
                  ...timeConfig,
                  dailyActivities: [...current, newAct],
                });
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-rose-600 hover:bg-rose-700 rounded-lg transition-colors cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              Tambah Kegiatan
            </button>
          </div>
        </div>

        {(timeConfig.dailyActivities || []).length === 0 ? (
          <div className="text-center py-8 px-4 border border-dashed border-slate-200 rounded-xl text-sm text-slate-500">
            Belum ada kegiatan harian. Klik <strong>Muat Pola Standar</strong> atau{' '}
            <strong>Tambah Kegiatan</strong> untuk menambahkan Upacara, Senam, Imtak, atau Literasi
            Numerasi.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            {(timeConfig.dailyActivities || []).map((act, idx) => {
              const activities = timeConfig.dailyActivities || [];
              const updateActivity = (patch: Partial<DailyActivity>) => {
                const next = [...activities];
                next[idx] = { ...act, ...patch };
                onChange({ ...timeConfig, dailyActivities: next });
              };
              const dayMeta = DAYS_META.find((d) => d.key === act.dayKey);

              return (
                <div
                  key={act.id}
                  className={`p-4 rounded-xl border transition-opacity space-y-3 ${
                    act.enabled
                      ? 'border-slate-200 bg-slate-50/70'
                      : 'border-slate-200 bg-slate-50/30 opacity-60'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5 flex-1 min-w-0">
                      <input
                        type="checkbox"
                        checked={act.enabled}
                        onChange={(e) => updateActivity({ enabled: e.target.checked })}
                        title="Aktifkan/nonaktifkan di lembar cetak"
                        className="w-4 h-4 accent-rose-600 rounded shrink-0 cursor-pointer"
                      />
                      <span
                        className="px-2 py-0.5 rounded-md text-[11px] font-bold text-white shrink-0"
                        style={{ backgroundColor: dayMeta?.accentBg || '#334155' }}
                      >
                        {dayMeta?.label || act.dayKey}
                      </span>
                      <input
                        type="text"
                        value={act.label}
                        onChange={(e) => updateActivity({ label: e.target.value })}
                        placeholder="Nama kegiatan..."
                        className="flex-1 min-w-0 px-2.5 py-1.5 text-sm font-bold bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-rose-500"
                      />
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <input
                        type="color"
                        value={act.color}
                        onChange={(e) => updateActivity({ color: e.target.value })}
                        title="Warna baris kegiatan"
                        className="w-8 h-8 rounded-lg border border-slate-300 cursor-pointer p-0.5 bg-white"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          onChange({
                            ...timeConfig,
                            dailyActivities: activities.filter((item) => item.id !== act.id),
                          })
                        }
                        className="p-1.5 text-slate-400 hover:text-rose-600 cursor-pointer"
                        title="Hapus kegiatan"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-12 gap-2">
                    <div className="col-span-3">
                      <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                        Hari
                      </label>
                      <select
                        value={act.dayKey}
                        onChange={(e) => updateActivity({ dayKey: e.target.value as DayKey })}
                        className="w-full px-2 py-1.5 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-rose-500"
                      >
                        {DAYS_META.map((d) => (
                          <option key={d.key} value={d.key}>
                            {d.label}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="col-span-4">
                      <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                        Posisi di Jadwal
                      </label>
                      <select
                        value={act.placement}
                        onChange={(e) =>
                          updateActivity({
                            placement: e.target.value as DailyActivity['placement'],
                          })
                        }
                        className="w-full px-2 py-1.5 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-rose-500"
                      >
                        <option value="before_p1">Sebelum Jam ke-1</option>
                        <option value="replace_p1">Mengisi Jam ke-1</option>
                        <option value="after_period">Setelah Jam ke-N</option>
                      </select>
                    </div>

                    <div className="col-span-2">
                      <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                        Mulai
                      </label>
                      <input
                        type="text"
                        value={act.starttime}
                        onChange={(e) => updateActivity({ starttime: e.target.value })}
                        className="w-full px-2 py-1.5 text-xs font-mono-nums bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-rose-500"
                      />
                    </div>

                    <div className="col-span-3">
                      <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                        Selesai
                      </label>
                      <div className="flex gap-1">
                        <input
                          type="text"
                          value={act.endtime}
                          onChange={(e) => updateActivity({ endtime: e.target.value })}
                          className="w-full px-2 py-1.5 text-xs font-mono-nums bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-rose-500"
                        />
                        {act.placement === 'after_period' && (
                          <input
                            type="number"
                            min={1}
                            max={12}
                            value={act.afterPeriod ?? 1}
                            onChange={(e) =>
                              updateActivity({
                                afterPeriod: parseInt(e.target.value || '1', 10),
                              })
                            }
                            title="Setelah jam ke-"
                            className="w-12 px-1.5 py-1.5 text-xs font-mono-nums bg-white border border-slate-300 rounded-lg"
                          />
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
