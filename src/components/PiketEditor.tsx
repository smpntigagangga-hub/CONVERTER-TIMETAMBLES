import React, { useState } from 'react';
import { Plus, ShieldCheck, Trash2, UserPlus } from 'lucide-react';
import { DAYS_META, type PiketEntry, type TeacherItem } from '../types/schedule';

interface PiketEditorProps {
  piketList: PiketEntry[];
  teachers: TeacherItem[];
  onChange: (next: PiketEntry[]) => void;
}

export const PiketEditor: React.FC<PiketEditorProps> = ({
  piketList,
  teachers,
  onChange,
}) => {
  const [selectedTeacherByDay, setSelectedTeacherByDay] = useState<Record<string, string>>({});
  const [customNameByDay, setCustomNameByDay] = useState<Record<string, string>>({});

  const teacherMap = new Map(teachers.map((t) => [t.id, t]));

  const handleAddTeacherToDay = (dayKey: string) => {
    const teacherId = selectedTeacherByDay[dayKey];
    if (!teacherId) return;
    onChange(
      piketList.map((entry) => {
        if (entry.dayKey !== dayKey) return entry;
        if (entry.teacherIds.includes(teacherId)) return entry;
        return { ...entry, teacherIds: [...entry.teacherIds, teacherId] };
      })
    );
    setSelectedTeacherByDay((prev) => ({ ...prev, [dayKey]: '' }));
  };

  const handleAddCustomNameToDay = (e: React.FormEvent, dayKey: string) => {
    e.preventDefault();
    const name = (customNameByDay[dayKey] || '').trim();
    if (!name) return;
    onChange(
      piketList.map((entry) => {
        if (entry.dayKey !== dayKey) return entry;
        return { ...entry, customNames: [...entry.customNames, name] };
      })
    );
    setCustomNameByDay((prev) => ({ ...prev, [dayKey]: '' }));
  };

  const handleRemoveTeacher = (dayKey: string, teacherId: string) => {
    onChange(
      piketList.map((entry) =>
        entry.dayKey === dayKey
          ? { ...entry, teacherIds: entry.teacherIds.filter((id) => id !== teacherId) }
          : entry
      )
    );
  };

  const handleRemoveCustomName = (dayKey: string, idx: number) => {
    onChange(
      piketList.map((entry) =>
        entry.dayKey === dayKey
          ? { ...entry, customNames: entry.customNames.filter((_, i) => i !== idx) }
          : entry
      )
    );
  };

  return (
    <div className="space-y-6">
      <div className="bg-white border border-slate-200 rounded-2xl p-6">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-rose-500 text-white flex items-center justify-center shrink-0">
            <ShieldCheck className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-xl font-bold text-slate-900 font-display">
              Pengaturan Guru Piket Harian
            </h2>
            <p className="text-sm text-slate-600 mt-1">
              Tambahkan guru piket dari daftar guru yang sudah ada atau ketik nama petugas piket
              tambahan untuk setiap hari (Senin–Sabtu). Daftar ini otomatis tercetak pada lembar F4.
            </p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
        {piketList.map((entry) => {
          const meta = DAYS_META.find((d) => d.key === entry.dayKey);
          const availableTeachers = teachers.filter(
            (t) => !entry.teacherIds.includes(t.id)
          );

          return (
            <div
              key={entry.dayKey}
              className="bg-white border border-slate-200 rounded-2xl overflow-hidden flex flex-col"
            >
              {/* Colored Day Header */}
              <div
                className="px-5 py-3.5 flex items-center justify-between text-white"
                style={{ backgroundColor: meta?.accentBg || '#2563EB' }}
              >
                <span className="font-bold font-display text-base">{entry.dayLabel}</span>
                <span className="text-xs font-medium opacity-90 tabular-nums">
                  {entry.teacherIds.length + entry.customNames.length} petugas
                </span>
              </div>

              <div className="p-5 space-y-4 flex-1 flex flex-col">
                {/* Assigned Teachers List */}
                <div className="space-y-2 flex-1">
                  {entry.teacherIds.length === 0 && entry.customNames.length === 0 ? (
                    <div className="text-xs text-slate-400 italic py-3 text-center border border-dashed border-slate-200 rounded-xl">
                      Belum ada guru piket ditugaskan
                    </div>
                  ) : (
                    <>
                      {entry.teacherIds.map((tId) => {
                        const teacher = teacherMap.get(tId);
                        if (!teacher) return null;
                        return (
                          <div
                            key={tId}
                            className="flex items-center justify-between gap-2 px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm"
                          >
                            <div className="flex items-center gap-2 min-w-0">
                              <span
                                className="w-6 h-6 rounded-md text-xs font-bold font-mono-nums flex items-center justify-center shrink-0"
                                style={{
                                  backgroundColor: teacher.color,
                                  color: '#0F172A',
                                }}
                              >
                                {teacher.short}
                              </span>
                              <span className="truncate font-medium text-slate-800">
                                {teacher.name}
                              </span>
                            </div>
                            <button
                              type="button"
                              onClick={() => handleRemoveTeacher(entry.dayKey, tId)}
                              className="p-1 text-slate-400 hover:text-rose-600 cursor-pointer shrink-0"
                              title="Hapus dari piket"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        );
                      })}

                      {entry.customNames.map((name, idx) => (
                        <div
                          key={`${entry.dayKey}-custom-${idx}`}
                          className="flex items-center justify-between gap-2 px-3 py-2 bg-rose-50/50 border border-rose-200 rounded-xl text-sm"
                        >
                          <span className="truncate font-medium text-slate-800">{name}</span>
                          <button
                            type="button"
                            onClick={() => handleRemoveCustomName(entry.dayKey, idx)}
                            className="p-1 text-slate-400 hover:text-rose-600 cursor-pointer shrink-0"
                            title="Hapus petugas"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ))}
                    </>
                  )}
                </div>

                {/* Add From Master Teacher List */}
                <div className="pt-3 border-t border-slate-100 space-y-2.5">
                  <div className="flex gap-2">
                    <select
                      value={selectedTeacherByDay[entry.dayKey] || ''}
                      onChange={(e) =>
                        setSelectedTeacherByDay((prev) => ({
                          ...prev,
                          [entry.dayKey]: e.target.value,
                        }))
                      }
                      className="flex-1 min-w-0 px-2.5 py-2 text-xs border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-rose-500"
                    >
                      <option value="">-- Pilih dari daftar guru --</option>
                      {availableTeachers.map((t) => (
                        <option key={t.id} value={t.id}>
                          [{t.short}] {t.name}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      onClick={() => handleAddTeacherToDay(entry.dayKey)}
                      disabled={!selectedTeacherByDay[entry.dayKey]}
                      className="inline-flex items-center gap-1 px-3 py-2 text-xs font-semibold bg-slate-900 text-white rounded-lg hover:bg-slate-800 disabled:opacity-40 cursor-pointer shrink-0"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      Pilih
                    </button>
                  </div>

                  {/* Or Add Custom Name */}
                  <form
                    onSubmit={(e) => handleAddCustomNameToDay(e, entry.dayKey)}
                    className="flex gap-2"
                  >
                    <input
                      type="text"
                      value={customNameByDay[entry.dayKey] || ''}
                      onChange={(e) =>
                        setCustomNameByDay((prev) => ({
                          ...prev,
                          [entry.dayKey]: e.target.value,
                        }))
                      }
                      placeholder="Atau ketik nama guru piket..."
                      className="flex-1 min-w-0 px-2.5 py-2 text-xs border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-rose-500"
                    />
                    <button
                      type="submit"
                      className="inline-flex items-center gap-1 px-3 py-2 text-xs font-semibold bg-rose-600 text-white rounded-lg hover:bg-rose-700 cursor-pointer shrink-0"
                    >
                      <UserPlus className="w-3.5 h-3.5" />
                      Tambah
                    </button>
                  </form>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
