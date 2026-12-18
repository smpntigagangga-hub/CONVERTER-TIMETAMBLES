import React, { useMemo, useState } from 'react';
import { BookOpen, Plus, Search, Trash2, Users } from 'lucide-react';
import type { CardItem, LessonItem, SubjectItem, TeacherItem } from '../types/schedule';
import { VIBRANT_SUBJECT_PALETTE } from '../utils/xmlParser';

interface TeacherSubjectEditorProps {
  teachers: TeacherItem[];
  subjects: SubjectItem[];
  lessons: LessonItem[];
  cards: CardItem[];
  onChangeTeachers: (next: TeacherItem[]) => void;
  onChangeSubjects: (next: SubjectItem[]) => void;
}

export const TeacherSubjectEditor: React.FC<TeacherSubjectEditorProps> = ({
  teachers,
  subjects,
  lessons,
  cards,
  onChangeTeachers,
  onChangeSubjects,
}) => {
  const [subTab, setSubTab] = useState<'teachers' | 'subjects'>('teachers');
  const [searchQuery, setSearchQuery] = useState('');

  // New teacher form
  const [newTeacherCode, setNewTeacherCode] = useState('');
  const [newTeacherName, setNewTeacherName] = useState('');
  const [newTeacherGender, setNewTeacherGender] = useState('M');
  const [newTeacherColor, setNewTeacherColor] = useState('#3B82F6');

  // New subject form
  const [newSubjectCode, setNewSubjectCode] = useState('');
  const [newSubjectName, setNewSubjectName] = useState('');
  const [newSubjectColor, setNewSubjectColor] = useState('#10B981');

  // Compute JP count per teacher and per subject from cards + lessons
  const { teacherJpMap, subjectJpMap } = useMemo(() => {
    const lessonById = new Map(lessons.map((l) => [l.id, l]));
    const tMap = new Map<string, number>();
    const sMap = new Map<string, number>();

    cards.forEach((card) => {
      const lesson = lessonById.get(card.lessonId);
      if (!lesson) return;
      sMap.set(lesson.subjectId, (sMap.get(lesson.subjectId) || 0) + 1);
      lesson.teacherIds.forEach((tId) => {
        tMap.set(tId, (tMap.get(tId) || 0) + 1);
      });
    });

    return { teacherJpMap: tMap, subjectJpMap: sMap };
  }, [cards, lessons]);

  const suggestedNextTeacherCode = useMemo(() => {
    const nums = teachers
      .map((t) => parseInt(t.short, 10))
      .filter((n) => !Number.isNaN(n));
    const maxNum = nums.length > 0 ? Math.max(...nums) : 0;
    return String(maxNum + 1);
  }, [teachers]);

  const filteredTeachers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return teachers;
    return teachers.filter(
      (t) => t.name.toLowerCase().includes(q) || t.short.toLowerCase().includes(q)
    );
  }, [teachers, searchQuery]);

  const filteredSubjects = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return subjects;
    return subjects.filter(
      (s) => s.name.toLowerCase().includes(q) || s.short.toLowerCase().includes(q)
    );
  }, [subjects, searchQuery]);

  const handleAddTeacher = (e: React.FormEvent) => {
    e.preventDefault();
    const name = newTeacherName.trim();
    if (!name) return;
    const code = newTeacherCode.trim() || suggestedNextTeacherCode;
    const newTeacher: TeacherItem = {
      id: `tch-custom-${Date.now()}`,
      name,
      short: code,
      color: newTeacherColor,
      gender: newTeacherGender,
    };
    onChangeTeachers([...teachers, newTeacher]);
    setNewTeacherName('');
    setNewTeacherCode('');
    setNewTeacherColor(
      VIBRANT_SUBJECT_PALETTE[(teachers.length + 1) % VIBRANT_SUBJECT_PALETTE.length]
    );
  };

  const handleAddSubject = (e: React.FormEvent) => {
    e.preventDefault();
    const name = newSubjectName.trim();
    if (!name) return;
    const code =
      newSubjectCode.trim() || name.slice(0, 3).toUpperCase().replace(/\s+/g, '');
    const newSubj: SubjectItem = {
      id: `subj-custom-${Date.now()}`,
      name,
      short: code,
      color: newSubjectColor,
    };
    onChangeSubjects([...subjects, newSubj]);
    setNewSubjectName('');
    setNewSubjectCode('');
    setNewSubjectColor(
      VIBRANT_SUBJECT_PALETTE[(subjects.length + 1) % VIBRANT_SUBJECT_PALETTE.length]
    );
  };

  return (
    <div className="space-y-6">
      {/* Header + Sub-Tab Switcher */}
      <div className="bg-white border border-slate-200 rounded-2xl p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900 font-display">
            Manajemen Kode Guru & Mata Pelajaran
          </h2>
          <p className="text-sm text-slate-600 mt-1">
            Ubah kode guru, kode mapel, warna tampilan fullcolor, atau tambahkan guru dan mata
            pelajaran baru. Perubahan langsung tersinkron ke seluruh tabel F4.
          </p>
        </div>

        <div className="inline-flex p-1 bg-slate-100 rounded-xl shrink-0">
          <button
            type="button"
            onClick={() => setSubTab('teachers')}
            className={`inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold rounded-lg transition-all cursor-pointer whitespace-nowrap ${
              subTab === 'teachers'
                ? 'bg-amber-500 text-white shadow-sm'
                : 'text-slate-700 hover:text-slate-900'
            }`}
          >
            <Users className="w-4 h-4" />
            Daftar Guru ({teachers.length})
          </button>
          <button
            type="button"
            onClick={() => setSubTab('subjects')}
            className={`inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold rounded-lg transition-all cursor-pointer whitespace-nowrap ${
              subTab === 'subjects'
                ? 'bg-indigo-600 text-white shadow-sm'
                : 'text-slate-700 hover:text-slate-900'
            }`}
          >
            <BookOpen className="w-4 h-4" />
            Mata Pelajaran ({subjects.length})
          </button>
        </div>
      </div>

      {/* Search Bar + Add Form */}
      {subTab === 'teachers' ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Form Tambah Guru */}
          <form
            onSubmit={handleAddTeacher}
            className="lg:col-span-4 bg-white border border-slate-200 rounded-2xl p-5 space-y-4 h-fit"
          >
            <h3 className="text-base font-bold text-slate-900 font-display">
              Tambah Guru Baru
            </h3>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Kode Guru (Angka/Huruf)
              </label>
              <input
                type="text"
                value={newTeacherCode}
                onChange={(e) => setNewTeacherCode(e.target.value)}
                placeholder={`Contoh: ${suggestedNextTeacherCode}`}
                className="w-full px-3 py-2 text-sm font-mono-nums border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-500"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Nama Lengkap & Gelar
              </label>
              <input
                type="text"
                required
                value={newTeacherName}
                onChange={(e) => setNewTeacherName(e.target.value)}
                placeholder="Contoh: Drs. Budi Santoso, M.Pd."
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-500"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Jenis Kelamin
                </label>
                <select
                  value={newTeacherGender}
                  onChange={(e) => setNewTeacherGender(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-amber-500"
                >
                  <option value="M">Laki-laki</option>
                  <option value="F">Perempuan</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Warna Identitas
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="color"
                    value={newTeacherColor}
                    onChange={(e) => setNewTeacherColor(e.target.value)}
                    className="w-10 h-9 rounded-lg border border-slate-300 cursor-pointer p-0.5"
                  />
                  <span className="text-xs font-mono-nums text-slate-600">
                    {newTeacherColor}
                  </span>
                </div>
              </div>
            </div>
            <button
              type="submit"
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-amber-500 hover:bg-amber-600 text-white text-sm font-semibold rounded-xl transition-colors cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Tambah Guru
            </button>
          </form>

          {/* Table Edit Guru */}
          <div className="lg:col-span-8 bg-white border border-slate-200 rounded-2xl p-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
              <h3 className="text-base font-bold text-slate-900 font-display">
                Daftar Kode & Nama Guru
              </h3>
              <div className="relative w-full sm:w-64">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Cari nama atau kode guru..."
                  className="w-full pl-9 pr-3 py-1.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-500"
                />
              </div>
            </div>

            <div className="overflow-x-auto max-h-[540px] overflow-y-auto">
              <table className="w-full text-sm">
                <thead className="sticky top-0 bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                  <tr>
                    <th className="text-left py-2.5 px-2 w-24">Kode</th>
                    <th className="text-left py-2.5 px-2">Nama Guru</th>
                    <th className="text-left py-2.5 px-2 w-20">Warna</th>
                    <th className="text-right py-2.5 px-2 w-16">JP</th>
                    <th className="text-right py-2.5 px-2 w-14">Hapus</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredTeachers.map((teacher) => {
                    const realIdx = teachers.findIndex((t) => t.id === teacher.id);
                    const jp = teacherJpMap.get(teacher.id) || 0;
                    return (
                      <tr key={teacher.id} className="hover:bg-slate-50/80">
                        <td className="py-2 px-2">
                          <input
                            type="text"
                            value={teacher.short}
                            onChange={(e) => {
                              const next = [...teachers];
                              next[realIdx] = { ...teacher, short: e.target.value };
                              onChangeTeachers(next);
                            }}
                            className="w-20 px-2.5 py-1.5 text-sm font-bold font-mono-nums text-center border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-500"
                          />
                        </td>
                        <td className="py-2 px-2">
                          <input
                            type="text"
                            value={teacher.name}
                            onChange={(e) => {
                              const next = [...teachers];
                              next[realIdx] = { ...teacher, name: e.target.value };
                              onChangeTeachers(next);
                            }}
                            className="w-full px-2.5 py-1.5 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-500"
                          />
                        </td>
                        <td className="py-2 px-2">
                          <input
                            type="color"
                            value={teacher.color}
                            onChange={(e) => {
                              const next = [...teachers];
                              next[realIdx] = { ...teacher, color: e.target.value };
                              onChangeTeachers(next);
                            }}
                            className="w-10 h-8 rounded-lg border border-slate-200 cursor-pointer p-0.5"
                          />
                        </td>
                        <td className="py-2 px-2 text-right font-mono-nums text-xs font-semibold text-slate-600">
                          {jp}
                        </td>
                        <td className="py-2 px-2 text-right">
                          <button
                            type="button"
                            onClick={() =>
                              onChangeTeachers(teachers.filter((t) => t.id !== teacher.id))
                            }
                            className="p-1.5 text-slate-400 hover:text-rose-600 cursor-pointer"
                            title="Hapus guru"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Form Tambah Mapel */}
          <form
            onSubmit={handleAddSubject}
            className="lg:col-span-4 bg-white border border-slate-200 rounded-2xl p-5 space-y-4 h-fit"
          >
            <h3 className="text-base font-bold text-slate-900 font-display">
              Tambah Mata Pelajaran
            </h3>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Kode Mapel (Huruf/Singkatan)
              </label>
              <input
                type="text"
                value={newSubjectCode}
                onChange={(e) => setNewSubjectCode(e.target.value)}
                placeholder="Contoh: K / PRK / B.DAERAH"
                className="w-full px-3 py-2 text-sm font-mono-nums border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Nama Mata Pelajaran
              </label>
              <input
                type="text"
                required
                value={newSubjectName}
                onChange={(e) => setNewSubjectName(e.target.value)}
                placeholder="Contoh: BAHASA DAERAH"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1.5">
                Pilih Warna Fullcolor
              </label>
              <div className="flex flex-wrap gap-2 mb-2">
                {VIBRANT_SUBJECT_PALETTE.slice(0, 10).map((clr) => (
                  <button
                    key={clr}
                    type="button"
                    onClick={() => setNewSubjectColor(clr)}
                    style={{ backgroundColor: clr }}
                    className={`w-7 h-7 rounded-lg cursor-pointer transition-transform ${
                      newSubjectColor === clr
                        ? 'ring-2 ring-offset-2 ring-slate-900 scale-110'
                        : ''
                    }`}
                  />
                ))}
                <input
                  type="color"
                  value={newSubjectColor}
                  onChange={(e) => setNewSubjectColor(e.target.value)}
                  className="w-7 h-7 rounded-lg border border-slate-300 cursor-pointer p-0"
                />
              </div>
            </div>
            <button
              type="submit"
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold rounded-xl transition-colors cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Tambah Mapel
            </button>
          </form>

          {/* Table Edit Mapel */}
          <div className="lg:col-span-8 bg-white border border-slate-200 rounded-2xl p-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
              <h3 className="text-base font-bold text-slate-900 font-display">
                Daftar Kode & Warna Mata Pelajaran
              </h3>
              <div className="relative w-full sm:w-64">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Cari nama atau kode mapel..."
                  className="w-full pl-9 pr-3 py-1.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>
            </div>

            <div className="overflow-x-auto max-h-[540px] overflow-y-auto">
              <table className="w-full text-sm">
                <thead className="sticky top-0 bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                  <tr>
                    <th className="text-left py-2.5 px-2 w-28">Kode</th>
                    <th className="text-left py-2.5 px-2">Nama Mata Pelajaran</th>
                    <th className="text-left py-2.5 px-2 w-24">Warna</th>
                    <th className="text-right py-2.5 px-2 w-16">Slot</th>
                    <th className="text-right py-2.5 px-2 w-14">Hapus</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredSubjects.map((subj) => {
                    const realIdx = subjects.findIndex((s) => s.id === subj.id);
                    const jp = subjectJpMap.get(subj.id) || 0;
                    return (
                      <tr key={subj.id} className="hover:bg-slate-50/80">
                        <td className="py-2 px-2">
                          <input
                            type="text"
                            value={subj.short}
                            onChange={(e) => {
                              const next = [...subjects];
                              next[realIdx] = { ...subj, short: e.target.value };
                              onChangeSubjects(next);
                            }}
                            className="w-24 px-2.5 py-1.5 text-sm font-bold font-mono-nums text-center border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
                          />
                        </td>
                        <td className="py-2 px-2">
                          <input
                            type="text"
                            value={subj.name}
                            onChange={(e) => {
                              const next = [...subjects];
                              next[realIdx] = { ...subj, name: e.target.value };
                              onChangeSubjects(next);
                            }}
                            className="w-full px-2.5 py-1.5 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
                          />
                        </td>
                        <td className="py-2 px-2">
                          <div className="flex items-center gap-2">
                            <input
                              type="color"
                              value={subj.color}
                              onChange={(e) => {
                                const next = [...subjects];
                                next[realIdx] = { ...subj, color: e.target.value };
                                onChangeSubjects(next);
                              }}
                              className="w-10 h-8 rounded-lg border border-slate-200 cursor-pointer p-0.5"
                            />
                          </div>
                        </td>
                        <td className="py-2 px-2 text-right font-mono-nums text-xs font-semibold text-slate-600">
                          {jp}
                        </td>
                        <td className="py-2 px-2 text-right">
                          <button
                            type="button"
                            onClick={() =>
                              onChangeSubjects(subjects.filter((s) => s.id !== subj.id))
                            }
                            className="p-1.5 text-slate-400 hover:text-rose-600 cursor-pointer"
                            title="Hapus mapel"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
