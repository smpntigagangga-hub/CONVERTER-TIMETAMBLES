import {
  DAYS_META,
  type BreakSlot,
  type CardItem,
  type ClassItem,
  type DailyActivity,
  type DayKey,
  type LessonItem,
  type PeriodSlot,
  type PiketEntry,
  type ScheduleProject,
  type SubjectItem,
  type TeacherItem,
} from '../types/schedule';

export const VIBRANT_SUBJECT_PALETTE = [
  '#3B82F6', // Royal Blue
  '#10B981', // Emerald
  '#F59E0B', // Amber
  '#EC4899', // Pink Rose
  '#8B5CF6', // Violet
  '#06B6D4', // Cyan
  '#F97316', // Orange
  '#6366F1', // Indigo
  '#14B8A6', // Teal
  '#E11D48', // Crimson
  '#84CC16', // Lime
  '#0EA5E9', // Sky
  '#A855F7', // Purple
  '#D97706', // Ochre
];

function parseMinutes(timeStr: string): number | null {
  const match = timeStr.trim().match(/^(\d{1,2}):(\d{2})$/);
  if (!match) return null;
  return parseInt(match[1], 10) * 60 + parseInt(match[2], 10);
}

export function formatMinutesToTime(totalMinutes: number): string {
  const clamped = ((totalMinutes % 1440) + 1440) % 1440;
  const h = Math.floor(clamped / 60);
  const m = clamped % 60;
  return `${h}:${m.toString().padStart(2, '0')}`;
}

function normalizeTime(timeStr: string): string {
  const mins = parseMinutes(timeStr);
  if (mins === null) return timeStr.trim();
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return `${h.toString().padStart(2, '0')}:${m.toString().padStart(2, '0')}`;
}

function mapBitmaskToDays(bitmask: string): DayKey[] {
  const keys: DayKey[] = [];
  DAYS_META.forEach((day, idx) => {
    if (bitmask[idx] === '1') {
      keys.push(day.key);
    }
  });
  return keys;
}

export function formatIndonesianDate(date: Date = new Date()): string {
  const months = [
    'Januari',
    'Februari',
    'Maret',
    'April',
    'Mei',
    'Juni',
    'Juli',
    'Agustus',
    'September',
    'Oktober',
    'November',
    'Desember',
  ];
  return `${date.getDate()} ${months[date.getMonth()]} ${date.getFullYear()}`;
}

export function buildDefaultPiketList(): PiketEntry[] {
  return DAYS_META.map((day) => ({
    dayKey: day.key,
    dayLabel: day.label,
    teacherIds: [],
    customNames: [],
  }));
}

export function buildDefaultDailyActivities(): DailyActivity[] {
  return [
    {
      id: 'act-senin-upacara',
      dayKey: 'senin',
      label: 'UPACARA BENDERA',
      starttime: '07:30',
      endtime: '08:10',
      placement: 'replace_p1',
      afterPeriod: 1,
      color: '#DC2626',
      enabled: true,
    },
    {
      id: 'act-selasa-senam',
      dayKey: 'selasa',
      label: 'SENAM PAGI',
      starttime: '07:15',
      endtime: '07:30',
      placement: 'before_p1',
      afterPeriod: 0,
      color: '#059669',
      enabled: true,
    },
    {
      id: 'act-rabu-senam',
      dayKey: 'rabu',
      label: 'SENAM PAGI',
      starttime: '07:15',
      endtime: '07:30',
      placement: 'before_p1',
      afterPeriod: 0,
      color: '#059669',
      enabled: true,
    },
    {
      id: 'act-kamis-senam',
      dayKey: 'kamis',
      label: 'SENAM PAGI',
      starttime: '07:15',
      endtime: '07:30',
      placement: 'before_p1',
      afterPeriod: 0,
      color: '#059669',
      enabled: true,
    },
    {
      id: 'act-jumat-imtak',
      dayKey: 'jumat',
      label: 'IMTAK',
      starttime: '07:00',
      endtime: '07:30',
      placement: 'before_p1',
      afterPeriod: 0,
      color: '#0D9488',
      enabled: true,
    },
    {
      id: 'act-sabtu-literasi',
      dayKey: 'sabtu',
      label: 'LITERASI NUMERASI',
      starttime: '07:30',
      endtime: '08:10',
      placement: 'replace_p1',
      afterPeriod: 1,
      color: '#7C3AED',
      enabled: true,
    },
  ];
}

export function buildFridayDefaultPeriods(regularPeriods: PeriodSlot[]): PeriodSlot[] {
  // Hari Jumat biasanya durasi per JP lebih singkat (mis. 35 menit) & istirahat setelah jam ke-3
  let current = parseMinutes(regularPeriods[0]?.starttime || '07:30') ?? 7 * 60 + 30;
  const duration = 35;
  const breakAfter = 3;
  const breakDuration = 20;

  return regularPeriods.map((p) => {
    const start = current;
    const end = start + duration;
    current = end;
    if (p.period === breakAfter) {
      current += breakDuration;
    }
    return {
      period: p.period,
      name: p.name,
      starttime: normalizeTime(formatMinutesToTime(start)),
      endtime: normalizeTime(formatMinutesToTime(end)),
    };
  });
}

export function parseAscTimetableXml(
  xmlText: string,
  fileName = 'jadwal_impor.xml',
  ownerId = 'local-draft'
): ScheduleProject {
  const parser = new DOMParser();
  const doc = parser.parseFromString(xmlText, 'text/xml');
  const parseError = doc.querySelector('parsererror');
  if (parseError) {
    throw new Error('File XML tidak valid atau rusak. Pastikan file berasal dari ekspor aSc Timetables XML.');
  }

  const timetableEl = doc.querySelector('timetable');
  if (!timetableEl) {
    throw new Error('Tag <timetable> tidak ditemukan. Pastikan format XML sesuai aSc Timetables.');
  }

  // 1. Parse periods
  const periodEls = Array.from(doc.querySelectorAll('periods > period'));
  const regularPeriods: PeriodSlot[] = periodEls
    .map((el, idx) => ({
      period: parseInt(el.getAttribute('period') || String(idx + 1), 10),
      name: el.getAttribute('name') || String(idx + 1),
      starttime: normalizeTime(el.getAttribute('starttime') || '07:30'),
      endtime: normalizeTime(el.getAttribute('endtime') || '08:10'),
    }))
    .sort((a, b) => a.period - b.period);

  if (regularPeriods.length === 0) {
    for (let i = 1; i <= 8; i++) {
      const start = 7 * 60 + 30 + (i - 1) * 40 + (i > 4 ? 20 : 0);
      regularPeriods.push({
        period: i,
        name: String(i),
        starttime: normalizeTime(formatMinutesToTime(start)),
        endtime: normalizeTime(formatMinutesToTime(start + 40)),
      });
    }
  }

  // Auto-detect breaks from gaps in regular periods or explicit <breaks>
  const regularBreaks: BreakSlot[] = [];
  const explicitBreaks = Array.from(doc.querySelectorAll('breaks > break'));
  if (explicitBreaks.length > 0) {
    explicitBreaks.forEach((b, idx) => {
      const bStart = normalizeTime(b.getAttribute('starttime') || '10:10');
      const bEnd = normalizeTime(b.getAttribute('endtime') || '10:30');
      const bStartMin = parseMinutes(bStart) ?? 610;
      let afterPeriod = 0;
      for (const p of regularPeriods) {
        const pEnd = parseMinutes(p.endtime) ?? 0;
        if (pEnd <= bStartMin) afterPeriod = p.period;
      }
      regularBreaks.push({
        id: `brk-reg-${idx + 1}`,
        afterPeriod,
        label: b.getAttribute('name') || 'ISTIRAHAT',
        starttime: bStart,
        endtime: bEnd,
      });
    });
  } else {
    for (let i = 0; i < regularPeriods.length - 1; i++) {
      const currEnd = parseMinutes(regularPeriods[i].endtime);
      const nextStart = parseMinutes(regularPeriods[i + 1].starttime);
      if (currEnd !== null && nextStart !== null && nextStart - currEnd >= 10) {
        regularBreaks.push({
          id: `brk-reg-${regularBreaks.length + 1}`,
          afterPeriod: regularPeriods[i].period,
          label: 'ISTIRAHAT',
          starttime: regularPeriods[i].endtime,
          endtime: regularPeriods[i + 1].starttime,
        });
      }
    }
  }

  if (regularBreaks.length === 0 && regularPeriods.length >= 4) {
    regularBreaks.push({
      id: 'brk-reg-1',
      afterPeriod: 4,
      label: 'ISTIRAHAT',
      starttime: regularPeriods[3].endtime,
      endtime: regularPeriods[4]?.starttime || regularPeriods[3].endtime,
    });
  }

  // Friday schedule defaults (distinct from regular days!)
  const fridayPeriods = buildFridayDefaultPeriods(regularPeriods);
  const fridayBreaks: BreakSlot[] = [];
  if (fridayPeriods.length >= 4) {
    fridayBreaks.push({
      id: 'brk-fri-1',
      afterPeriod: 3,
      label: 'ISTIRAHAT JUMAT',
      starttime: fridayPeriods[2].endtime,
      endtime: fridayPeriods[3].starttime,
    });
  }

  // 2. Parse subjects
  const subjectEls = Array.from(doc.querySelectorAll('subjects > subject'));
  const subjects: SubjectItem[] = subjectEls.map((el, idx) => ({
    id: el.getAttribute('id') || `subj-${idx + 1}`,
    name: el.getAttribute('name') || `Mata Pelajaran ${idx + 1}`,
    short: el.getAttribute('short') || String.fromCharCode(65 + (idx % 26)),
    color: VIBRANT_SUBJECT_PALETTE[idx % VIBRANT_SUBJECT_PALETTE.length],
  }));

  // 3. Parse teachers
  const teacherEls = Array.from(doc.querySelectorAll('teachers > teacher'));
  const teachers: TeacherItem[] = teacherEls.map((el, idx) => {
    const rawColor = el.getAttribute('color') || '';
    const validHex = /^#[0-9A-Fa-f]{6}$/.test(rawColor) && rawColor.toUpperCase() !== '#FFFFFF'
      ? rawColor
      : VIBRANT_SUBJECT_PALETTE[(idx + 3) % VIBRANT_SUBJECT_PALETTE.length];
    return {
      id: el.getAttribute('id') || `tch-${idx + 1}`,
      name: el.getAttribute('name') || `Guru ${idx + 1}`,
      short: el.getAttribute('short') || String(idx + 1),
      color: validHex,
      gender: el.getAttribute('gender') || 'M',
    };
  });

  // 4. Parse classes
  const classEls = Array.from(doc.querySelectorAll('classes > class'));
  const classes: ClassItem[] = classEls.map((el, idx) => ({
    id: el.getAttribute('id') || `cls-${idx + 1}`,
    name: el.getAttribute('name') || `Kelas ${idx + 1}`,
    short: el.getAttribute('short') || el.getAttribute('name') || `K-${idx + 1}`,
  }));

  // 5. Parse lessons
  const lessonEls = Array.from(doc.querySelectorAll('lessons > lesson'));
  const lessons: LessonItem[] = lessonEls.map((el, idx) => ({
    id: el.getAttribute('id') || `lsn-${idx + 1}`,
    subjectId: el.getAttribute('subjectid') || '',
    classIds: (el.getAttribute('classids') || '')
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean),
    teacherIds: (el.getAttribute('teacherids') || '')
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean),
    periodsPerCard: parseInt(el.getAttribute('periodspercard') || '1', 10) || 1,
    periodsPerWeek: parseFloat(el.getAttribute('periodsperweek') || '1') || 1,
  }));

  // 6. Parse cards
  const cardEls = Array.from(doc.querySelectorAll('cards > card'));
  const cards: CardItem[] = [];
  cardEls.forEach((el, idx) => {
    const lessonId = el.getAttribute('lessonid') || '';
    const period = parseInt(el.getAttribute('period') || '1', 10) || 1;
    const daysMask = el.getAttribute('days') || '100000';
    const matchedDays = mapBitmaskToDays(daysMask);
    matchedDays.forEach((dayKey, dIdx) => {
      cards.push({
        id: `crd-${idx + 1}-${dIdx}`,
        lessonId,
        period,
        dayKey,
      });
    });
  });

  // Pre-seed sensible piket defaults from teacher list if available
  const piketList = buildDefaultPiketList();
  if (teachers.length >= 6) {
    piketList.forEach((entry, idx) => {
      const t1 = teachers[(idx * 2) % teachers.length];
      const t2 = teachers[(idx * 2 + 1) % teachers.length];
      if (t1 && t2 && t1.id !== t2.id) {
        entry.teacherIds = [t1.id, t2.id];
      } else if (t1) {
        entry.teacherIds = [t1.id];
      }
    });
  }

  const baseTitle = fileName.replace(/\.xml$/i, '').replace(/[_-]+/g, ' ').trim();

  return {
    id: `sched-${Date.now()}`,
    ownerId,
    title: baseTitle ? `Jadwal ${baseTitle}` : 'Jadwal Pelajaran Sekolah',
    sourceFileName: fileName,
    kopConfig: {
      line1: 'PEMERINTAH KABUPATEN LOMBOK TENGAH',
      line2: 'DINAS PENDIDIKAN DAN KEBUDAYAAN',
      line3: 'SMP NEGERI 1 CONTOH',
      line4: 'Jl. Pendidikan No. 1, Telp. (0370) 123456 · Website: www.smpn1contoh.sch.id',
      titleText: 'JADWAL PELAJARAN SEMESTER GENAP',
      subtitleText: 'TAHUN PELAJARAN 2025 / 2026',
      logoDataUrl: '',
      kabupatenLogoDataUrl: '',
      showLogo: true,
      paperOrientation: 'portrait',
      pageMode: 'single',
    },
    principalConfig: {
      city: 'Praya',
      dateText: formatIndonesianDate(),
      roleLabel: 'Kepala Sekolah',
      name: 'H. Ahmad Suryadi, S.Pd., M.Pd.',
      nip: '19720815 199802 1 003',
    },
    timeConfig: {
      useDifferentFridaySchedule: true,
      regularPeriods,
      fridayPeriods,
      regularBreaks,
      fridayBreaks,
      dailyActivities: buildDefaultDailyActivities(),
      cellDisplayMode: 'code',
      colorBy: 'subject',
    },
    subjects,
    teachers,
    classes,
    lessons,
    cards,
    piketList,
  };
}
