export type DayKey = 'senin' | 'selasa' | 'rabu' | 'kamis' | 'jumat' | 'sabtu';

export interface DayMeta {
  key: DayKey;
  label: string;
  shortLabel: string;
  bitmask: string;
  accentBg: string;
  accentText: string;
  accentBorder: string;
}

export const DAYS_META: DayMeta[] = [
  {
    key: 'senin',
    label: 'Senin',
    shortLabel: 'SEN',
    bitmask: '100000',
    accentBg: '#2563EB',
    accentText: '#FFFFFF',
    accentBorder: '#1D4ED8',
  },
  {
    key: 'selasa',
    label: 'Selasa',
    shortLabel: 'SEL',
    bitmask: '010000',
    accentBg: '#059669',
    accentText: '#FFFFFF',
    accentBorder: '#047857',
  },
  {
    key: 'rabu',
    label: 'Rabu',
    shortLabel: 'RAB',
    bitmask: '001000',
    accentBg: '#D97706',
    accentText: '#FFFFFF',
    accentBorder: '#B45309',
  },
  {
    key: 'kamis',
    label: 'Kamis',
    shortLabel: 'KAM',
    bitmask: '000100',
    accentBg: '#7C3AED',
    accentText: '#FFFFFF',
    accentBorder: '#6D28D9',
  },
  {
    key: 'jumat',
    label: 'Jumat',
    shortLabel: 'JUM',
    bitmask: '000010',
    accentBg: '#0D9488',
    accentText: '#FFFFFF',
    accentBorder: '#0F766E',
  },
  {
    key: 'sabtu',
    label: 'Sabtu',
    shortLabel: 'SAB',
    bitmask: '000001',
    accentBg: '#E11D48',
    accentText: '#FFFFFF',
    accentBorder: '#BE123C',
  },
];

export interface PeriodSlot {
  period: number;
  name: string;
  starttime: string;
  endtime: string;
}

export interface BreakSlot {
  id: string;
  afterPeriod: number; // 0 = sebelum jam ke-1 (mis. Upacara / Imtaq), 1..N = setelah jam ke-N
  label: string;
  starttime: string;
  endtime: string;
}

export interface SubjectItem {
  id: string;
  name: string;
  short: string;
  color: string;
}

export interface TeacherItem {
  id: string;
  name: string;
  short: string;
  color: string;
  gender: string;
}

export interface ClassItem {
  id: string;
  name: string;
  short: string;
}

export interface LessonItem {
  id: string;
  subjectId: string;
  classIds: string[];
  teacherIds: string[];
  periodsPerCard: number;
  periodsPerWeek: number;
}

export interface CardItem {
  id: string;
  lessonId: string;
  period: number;
  dayKey: DayKey;
}

export interface PiketEntry {
  dayKey: DayKey;
  dayLabel: string;
  teacherIds: string[];
  customNames: string[];
}

export interface KopConfig {
  line1: string;
  line2: string;
  line3: string;
  line4: string;
  titleText: string;
  subtitleText: string;
  logoDataUrl: string;
  kabupatenLogoDataUrl?: string;
  showLogo: boolean;
  paperOrientation: 'landscape' | 'portrait';
  pageMode: 'single' | 'split';
}

export interface PrincipalConfig {
  city: string;
  dateText: string;
  roleLabel: string;
  name: string;
  nip: string;
}

export interface DailyActivity {
  id: string;
  dayKey: DayKey;
  label: string;
  starttime: string;
  endtime: string;
  placement: 'before_p1' | 'replace_p1' | 'after_period';
  afterPeriod?: number;
  color: string;
  enabled: boolean;
}

export interface TimeConfig {
  useDifferentFridaySchedule: boolean;
  regularPeriods: PeriodSlot[];
  fridayPeriods: PeriodSlot[];
  regularBreaks: BreakSlot[];
  fridayBreaks: BreakSlot[];
  dailyActivities?: DailyActivity[];
  cellDisplayMode: 'code' | 'code_subject' | 'full';
  colorBy: 'subject' | 'teacher';
}

export interface ScheduleProject {
  id: string;
  ownerId: string;
  title: string;
  sourceFileName: string;
  kopConfig: KopConfig;
  principalConfig: PrincipalConfig;
  timeConfig: TimeConfig;
  subjects: SubjectItem[];
  teachers: TeacherItem[];
  classes: ClassItem[];
  lessons: LessonItem[];
  cards: CardItem[];
  piketList: PiketEntry[];
  createdAt?: string;
  updatedAt?: string;
}

export interface PrintMargins {
  top: number;
  right: number;
  bottom: number;
  left: number;
}

export interface UserProfile {
  uid: string;
  email: string;
  displayName: string;
}
