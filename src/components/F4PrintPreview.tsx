import React, { useMemo, useState } from 'react';
import {
  Coffee,
  Download,
  Edit3,
  Eye,
  FileSearch,
  FileText,
  LayoutGrid,
  Printer,
  UserCheck,
  Users,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import {
  DAYS_META,
  type BreakSlot,
  type CardItem,
  type ClassItem,
  type DailyActivity,
  type DayKey,
  type LessonItem,
  type PeriodSlot,
  type PrintMargins,
  type ScheduleProject,
} from '../types/schedule';
import { getReadableTextColor, hexToTint } from '../utils/imageUtils';
import { PrintReviewModal } from './PrintReviewModal';

export type PrintViewMode = 'matrix' | 'per_class' | 'per_teacher';

interface F4PrintPreviewProps {
  project: ScheduleProject;
  onUpdateProject: (next: ScheduleProject) => void;
  margins: PrintMargins;
  onChangeMargins: (next: PrintMargins) => void;
  reviewOpen: boolean;
  onOpenReview: () => void;
  onCloseReview: () => void;
  onPrint: () => void;
  onBrowserPrint: () => void;
  onDownloadPdf?: () => void;
  onDownloadHtml?: () => void;
  exportingPdf?: boolean;
  iframePrintNotice?: boolean;
  sheetRef?: React.RefObject<HTMLDivElement | null>;
}

interface CellSlotEditTarget {
  dayKey: DayKey;
  dayLabel: string;
  period: number;
  classItem: ClassItem;
}

interface TimelineRow {
  type: 'period' | 'break' | 'activity';
  period?: PeriodSlot;
  breakSlot?: BreakSlot;
  activity?: DailyActivity;
}

function buildDayTimeline(
  periods: PeriodSlot[],
  breaks: BreakSlot[],
  dailyActivities: DailyActivity[],
  dayKey: DayKey
): TimelineRow[] {
  const rows: TimelineRow[] = [];
  const sortedBreaks = [...breaks].sort((a, b) => a.afterPeriod - b.afterPeriod);
  const dayActs = dailyActivities.filter((a) => a.enabled && a.dayKey === dayKey);

  // Activities placed before Period 1 (e.g., Senam 07:15-07:30, Imtak 07:00-07:30)
  dayActs
    .filter((a) => a.placement === 'before_p1')
    .forEach((a) => rows.push({ type: 'activity', activity: a }));

  sortedBreaks
    .filter((b) => b.afterPeriod === 0)
    .forEach((b) => rows.push({ type: 'break', breakSlot: b }));

  const replaceP1Act = dayActs.find((a) => a.placement === 'replace_p1');

  periods.forEach((p) => {
    if (p.period === 1 && replaceP1Act) {
      rows.push({ type: 'activity', period: p, activity: replaceP1Act });
    } else {
      rows.push({ type: 'period', period: p });
    }

    sortedBreaks
      .filter((b) => b.afterPeriod === p.period)
      .forEach((b) => rows.push({ type: 'break', breakSlot: b }));

    dayActs
      .filter((a) => a.placement === 'after_period' && (a.afterPeriod ?? 1) === p.period)
      .forEach((a) => rows.push({ type: 'activity', activity: a }));
  });

  return rows;
}

export const F4PrintPreview: React.FC<F4PrintPreviewProps> = ({
  project,
  onUpdateProject,
  margins,
  onChangeMargins,
  reviewOpen,
  onOpenReview,
  onCloseReview,
  onPrint,
  onBrowserPrint,
  onDownloadPdf,
  onDownloadHtml,
  exportingPdf = false,
  iframePrintNotice = false,
  sheetRef,
}) => {
  const [viewMode, setViewMode] = useState<PrintViewMode>('matrix');
  const [selectedClassId, setSelectedClassId] = useState<string>('ALL');
  const [selectedTeacherId, setSelectedTeacherId] = useState<string>(
    project.teachers[0]?.id || ''
  );
  const [zoom, setZoom] = useState<number>(0.85);
  const [editTarget, setEditTarget] = useState<CellSlotEditTarget | null>(null);
  const [editSubjectId, setEditSubjectId] = useState<string>('');
  const [editTeacherIds, setEditTeacherIds] = useState<string[]>([]);

  const { kopConfig, principalConfig, timeConfig, subjects, teachers, classes, lessons, cards, piketList } =
    project;

  const subjectMap = useMemo(() => new Map(subjects.map((s) => [s.id, s])), [subjects]);
  const teacherMap = useMemo(() => new Map(teachers.map((t) => [t.id, t])), [teachers]);
  const lessonMap = useMemo(() => new Map(lessons.map((l) => [l.id, l])), [lessons]);

  // Index cards by `${dayKey}|${period}|${classId}` -> LessonItem[]
  const cellIndex = useMemo(() => {
    const map = new Map<string, { card: CardItem; lesson: LessonItem }[]>();
    cards.forEach((card) => {
      const lesson = lessonMap.get(card.lessonId);
      if (!lesson) return;
      lesson.classIds.forEach((classId) => {
        const key = `${card.dayKey}|${card.period}|${classId}`;
        const list = map.get(key) || [];
        list.push({ card, lesson });
        map.set(key, list);
      });
    });
    return map;
  }, [cards, lessonMap]);

  // Teacher JP counts
  const teacherJpMap = useMemo(() => {
    const counts = new Map<string, number>();
    cards.forEach((c) => {
      const l = lessonMap.get(c.lessonId);
      if (!l) return;
      l.teacherIds.forEach((tid) => counts.set(tid, (counts.get(tid) || 0) + 1));
    });
    return counts;
  }, [cards, lessonMap]);

  const openCellEditor = (dayKey: DayKey, dayLabel: string, period: number, classItem: ClassItem) => {
    const existing = cellIndex.get(`${dayKey}|${period}|${classItem.id}`) || [];
    const firstLesson = existing[0]?.lesson;
    setEditSubjectId(firstLesson?.subjectId || subjects[0]?.id || '');
    setEditTeacherIds(firstLesson?.teacherIds || []);
    setEditTarget({ dayKey, dayLabel, period, classItem });
  };

  const handleSaveCellEdit = () => {
    if (!editTarget) return;
    const { dayKey, period, classItem } = editTarget;

    // Remove existing cards for this class at (dayKey, period)
    // If a lesson spans multiple classes, split this class out cleanly
    const updatedLessons = [...lessons];
    const updatedCards: CardItem[] = [];

    cards.forEach((card) => {
      if (card.dayKey !== dayKey || card.period !== period) {
        updatedCards.push(card);
        return;
      }
      const lsn = lessonMap.get(card.lessonId);
      if (!lsn || !lsn.classIds.includes(classItem.id)) {
        updatedCards.push(card);
        return;
      }
      if (lsn.classIds.length > 1) {
        // Keep the card for the remaining classes by cloning lesson without this class
        const clonedLessonId = `lsn-split-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
        updatedLessons.push({
          ...lsn,
          id: clonedLessonId,
          classIds: lsn.classIds.filter((cid) => cid !== classItem.id),
        });
        updatedCards.push({ ...card, lessonId: clonedLessonId });
      }
      // If single-class lesson, dropping this card clears the slot for this class
    });

    if (editSubjectId && editTeacherIds.length > 0) {
      const newLessonId = `lsn-edit-${Date.now()}`;
      updatedLessons.push({
        id: newLessonId,
        subjectId: editSubjectId,
        classIds: [classItem.id],
        teacherIds: editTeacherIds,
        periodsPerCard: 1,
        periodsPerWeek: 1,
      });
      updatedCards.push({
        id: `crd-edit-${Date.now()}`,
        lessonId: newLessonId,
        period,
        dayKey,
      });
    }

    onUpdateProject({
      ...project,
      lessons: updatedLessons,
      cards: updatedCards,
    });
    setEditTarget(null);
  };

  const handleClearCell = () => {
    if (!editTarget) return;
    setEditSubjectId('');
    setEditTeacherIds([]);
    const { dayKey, period, classItem } = editTarget;
    const updatedLessons = [...lessons];
    const updatedCards: CardItem[] = [];

    cards.forEach((card) => {
      if (card.dayKey !== dayKey || card.period !== period) {
        updatedCards.push(card);
        return;
      }
      const lsn = lessonMap.get(card.lessonId);
      if (!lsn || !lsn.classIds.includes(classItem.id)) {
        updatedCards.push(card);
        return;
      }
      if (lsn.classIds.length > 1) {
        const clonedLessonId = `lsn-split-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
        updatedLessons.push({
          ...lsn,
          id: clonedLessonId,
          classIds: lsn.classIds.filter((cid) => cid !== classItem.id),
        });
        updatedCards.push({ ...card, lessonId: clonedLessonId });
      }
    });

    onUpdateProject({
      ...project,
      lessons: updatedLessons,
      cards: updatedCards,
    });
    setEditTarget(null);
  };

  const isLandscape = kopConfig.paperOrientation === 'landscape';
  const pageSizeCss = isLandscape ? '330mm 215mm' : '215mm 330mm';
  const sheetWidthCss = isLandscape ? '330mm' : '215mm';

  // Build Kop Header reusable block
  const renderKopHeader = () => (
    <div className="mb-2">
      <div className="flex items-center gap-3 pb-1.5 border-b-[3px] border-double border-slate-900">
        {kopConfig.showLogo && (
          <div className="w-14 h-14 flex items-center justify-center shrink-0">
            {kopConfig.kabupatenLogoDataUrl ? (
              <img
                src={kopConfig.kabupatenLogoDataUrl}
                alt="Logo Kabupaten"
                className="w-14 h-14 object-contain"
              />
            ) : (
              <div className="w-12 h-12 rounded-lg border border-dashed border-slate-300 flex items-center justify-center text-[8px] text-slate-400 text-center leading-tight p-1">
                Logo Kab.
              </div>
            )}
          </div>
        )}
        <div className="flex-1 text-center leading-tight">
          {kopConfig.line1 && (
            <div className="text-[10px] font-semibold tracking-wide text-slate-700 uppercase">
              {kopConfig.line1}
            </div>
          )}
          {kopConfig.line2 && (
            <div className="text-[11px] font-bold tracking-wide text-slate-800 uppercase">
              {kopConfig.line2}
            </div>
          )}
          {kopConfig.line3 && (
            <div className="text-[15px] font-extrabold tracking-tight text-slate-950 uppercase font-display">
              {kopConfig.line3}
            </div>
          )}
          {kopConfig.line4 && (
            <div className="text-[8.5px] text-slate-600 mt-0.5">{kopConfig.line4}</div>
          )}
        </div>
        {kopConfig.showLogo && (
          <div className="w-14 h-14 flex items-center justify-center shrink-0">
            {kopConfig.logoDataUrl ? (
              <img
                src={kopConfig.logoDataUrl}
                alt="Logo Sekolah"
                className="w-14 h-14 object-contain"
              />
            ) : (
              <div className="w-12 h-12 rounded-lg border border-dashed border-slate-300 flex items-center justify-center text-[8px] text-slate-400 text-center leading-tight p-1">
                Logo Sekolah
              </div>
            )}
          </div>
        )}
      </div>

      <div className="text-center mt-1.5">
        <div className="text-[12px] font-extrabold text-slate-900 tracking-wide uppercase font-display">
          {kopConfig.titleText}
        </div>
        {kopConfig.subtitleText && (
          <div className="text-[10px] font-semibold text-indigo-700 uppercase">
            {kopConfig.subtitleText}
          </div>
        )}
      </div>
    </div>
  );

  // Build Legend + Guru Piket + Principal Signature Block
  const renderFooterMetadata = () => (
    <div className={`${kopConfig.pageMode === 'split' ? 'f4-page-break pt-2' : 'mt-3 pt-1'}`}>
      <div className="grid grid-cols-12 gap-2.5 items-stretch">
        {/* Keterangan Kode Guru & Mapel */}
        <div className="col-span-6 border border-slate-300 rounded-lg p-2.5 bg-slate-50/50 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between border-b border-slate-200 pb-1 mb-1.5">
              <span className="text-[8.8px] font-bold uppercase tracking-wider text-slate-800">
                Kode Guru & Mata Pelajaran
              </span>
              <span className="text-[7.5px] text-slate-500 font-mono-nums">
                Format Sel: KodeGuru-KodeMapel
              </span>
            </div>

            {/* Teachers compact multi-column grid */}
            <div className="grid grid-cols-2 gap-x-2 gap-y-[2px] text-[7.5px] leading-tight mb-2">
              {teachers.map((t) => (
                <div key={t.id} className="flex items-center gap-1 truncate">
                  <span
                    className="inline-flex items-center justify-center min-w-[16px] h-[13px] px-0.5 rounded font-bold font-mono-nums text-[7px] shrink-0 border border-black/10"
                    style={{
                      backgroundColor: hexToTint(t.color, 0.35),
                      color: '#0F172A',
                    }}
                  >
                    {t.short}
                  </span>
                  <span className="truncate text-slate-800">{t.name}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Subjects compact color chips */}
          <div className="border-t border-slate-200 pt-1.5 flex flex-wrap gap-1">
            {subjects.map((s) => (
              <span
                key={s.id}
                className="inline-flex items-center gap-1 px-1.5 py-[1px] rounded text-[7.2px] font-semibold border"
                style={{
                  backgroundColor: hexToTint(s.color, 0.2),
                  borderColor: hexToTint(s.color, 0.45),
                  color: '#0F172A',
                }}
              >
                <span
                  className="w-2 h-2 rounded-xs shrink-0"
                  style={{ backgroundColor: s.color }}
                />
                <span className="font-mono-nums font-bold">{s.short}</span>
                <span>= {s.name}</span>
              </span>
            ))}
          </div>
        </div>

        {/* Jadwal Guru Piket */}
        <div className="col-span-3 border border-slate-300 rounded-lg p-2.5 bg-white flex flex-col">
          <div className="text-[8.8px] font-bold uppercase tracking-wider text-slate-800 border-b border-slate-200 pb-1 mb-1.5">
            Jadwal Guru Piket
          </div>
          <div className="space-y-1.5">
            {piketList.map((entry) => {
              const meta = DAYS_META.find((d) => d.key === entry.dayKey);
              const names = [
                ...entry.teacherIds
                  .map((id) => teacherMap.get(id)?.name)
                  .filter(Boolean),
                ...entry.customNames,
              ];
              return (
                <div
                  key={entry.dayKey}
                  className="flex items-start gap-1.5 text-[7.5px] leading-tight"
                >
                  <span
                    className="inline-block w-11 text-center font-bold py-0.5 rounded text-[7px] text-white shrink-0"
                    style={{ backgroundColor: meta?.accentBg || '#334155' }}
                  >
                    {entry.dayLabel}
                  </span>
                  <span className="text-slate-700 leading-tight">
                    {names.length > 0 ? names.join('; ') : '—'}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Pengesahan Kepala Sekolah */}
        <div className="col-span-3 border border-slate-300 rounded-lg p-2.5 bg-white flex flex-col text-[8.2px] text-slate-900">
          <div className="text-[8.8px] font-bold uppercase tracking-wider text-slate-800 border-b border-slate-200 pb-1 mb-1.5">
            Pengesahan
          </div>
          <div className="text-slate-700 leading-snug">
            {principalConfig.city}, {principalConfig.dateText}
          </div>
          <div className="font-semibold text-slate-900 mt-0.5 leading-snug">
            {principalConfig.roleLabel},
          </div>

          <div className="h-9" />

          <div>
            <div className="font-bold underline leading-tight text-slate-950">
              {principalConfig.name}
            </div>
            <div className="font-mono-nums text-[7.8px] text-slate-700 mt-0.5">
              NIP. {principalConfig.nip}
            </div>
          </div>
        </div>
      </div>
    </div>
  );

  // Render Master Matrix (Semua Kelas)
  const renderMatrixTable = () => {
    return (
      <div className="w-full pb-3">
        <table className="w-full border-collapse border border-slate-400 text-[8px]">
          <thead>
            <tr className="bg-slate-900 text-white">
              <th className="border border-slate-400 px-0.5 py-1 w-8 text-center font-bold">
                HARI
              </th>
              <th className="border border-slate-400 px-0.5 py-1 w-6 text-center font-bold">
                JAM
              </th>
              <th className="border border-slate-400 px-1 py-1 w-14 text-center font-bold">
                WAKTU
              </th>
              {classes.map((cls) => (
                <th
                  key={cls.id}
                  className="border border-slate-400 px-0.5 py-1 text-center font-bold tracking-tight"
                >
                  {cls.name}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {DAYS_META.map((day) => {
              const useFriday =
                day.key === 'jumat' && timeConfig.useDifferentFridaySchedule;
              const dayPeriods = useFriday
                ? timeConfig.fridayPeriods
                : timeConfig.regularPeriods;
              const dayBreaks = useFriday
                ? timeConfig.fridayBreaks
                : timeConfig.regularBreaks;
              const timeline = buildDayTimeline(
                dayPeriods,
                dayBreaks,
                timeConfig.dailyActivities || [],
                day.key
              );

              return timeline.map((row, rowIdx) => {
                const isFirstRowOfDay = rowIdx === 0;

                if (row.type === 'activity' && row.activity) {
                  const act = row.activity;
                  const actBg = hexToTint(act.color, 0.18);
                  return (
                    <tr
                      key={`${day.key}-act-${act.id}-${rowIdx}`}
                      style={{ backgroundColor: actBg }}
                    >
                      {isFirstRowOfDay && (
                        <td
                          rowSpan={timeline.length}
                          className="border border-slate-400 text-center font-extrabold align-middle px-0.5"
                          style={{
                            backgroundColor: day.accentBg,
                            color: day.accentText,
                          }}
                        >
                          <div className="text-[8.5px] tracking-wider uppercase leading-tight">
                            {day.label}
                          </div>
                          {useFriday && (
                            <div className="text-[6.5px] font-medium opacity-90 mt-0.5">
                              Khusus
                            </div>
                          )}
                        </td>
                      )}
                      <td className="border border-slate-400 text-center font-bold font-mono-nums text-slate-800 py-0.5">
                        {row.period ? row.period.name : '•'}
                      </td>
                      <td className="border border-slate-400 text-center font-mono-nums text-[7.5px] font-semibold text-slate-800 py-0.5 whitespace-nowrap px-1">
                        {act.starttime}-{act.endtime}
                      </td>
                      <td
                        colSpan={classes.length}
                        className="border border-slate-400 text-center font-extrabold tracking-widest uppercase py-0.5 text-[8px]"
                        style={{ color: '#0F172A' }}
                      >
                        <span
                          className="inline-block px-2.5 py-0.5 rounded text-[7.5px] font-extrabold tracking-wider"
                          style={{
                            backgroundColor: act.color,
                            color: getReadableTextColor(act.color),
                          }}
                        >
                          {act.label}
                        </span>
                      </td>
                    </tr>
                  );
                }

                if (row.type === 'break' && row.breakSlot) {
                  const brk = row.breakSlot;
                  return (
                    <tr
                      key={`${day.key}-brk-${brk.id}`}
                      className={useFriday ? 'bg-teal-100/80' : 'bg-amber-100/80'}
                    >
                      {isFirstRowOfDay && (
                        <td
                          rowSpan={timeline.length}
                          className="border border-slate-400 text-center font-extrabold align-middle px-0.5"
                          style={{
                            backgroundColor: day.accentBg,
                            color: day.accentText,
                          }}
                        >
                          <div className="text-[8.5px] tracking-wider uppercase leading-tight">
                            {day.label}
                          </div>
                          {useFriday && (
                            <div className="text-[6.5px] font-medium opacity-90 mt-0.5">
                              Khusus
                            </div>
                          )}
                        </td>
                      )}
                      <td className="border border-slate-400 text-center font-bold text-amber-900 py-0.5">
                        —
                      </td>
                      <td className="border border-slate-400 text-center font-mono-nums text-[7.5px] font-semibold text-slate-800 py-0.5 whitespace-nowrap px-1">
                        {brk.starttime}-{brk.endtime}
                      </td>
                      <td
                        colSpan={classes.length}
                        className={`border border-slate-400 text-center font-bold tracking-widest uppercase py-0.5 text-[8px] ${
                          useFriday ? 'text-teal-900' : 'text-amber-950'
                        }`}
                      >
                        {brk.label}
                      </td>
                    </tr>
                  );
                }

                const period = row.period!;
                return (
                  <tr key={`${day.key}-p-${period.period}`} className="bg-white">
                    {isFirstRowOfDay && (
                      <td
                        rowSpan={timeline.length}
                        className="border border-slate-400 text-center font-extrabold align-middle px-0.5"
                        style={{
                          backgroundColor: day.accentBg,
                          color: day.accentText,
                        }}
                      >
                        <div className="text-[8.5px] tracking-wider uppercase leading-tight">
                          {day.label}
                        </div>
                        {useFriday && (
                          <div className="text-[6.5px] font-medium opacity-90 mt-0.5">
                            Khusus
                          </div>
                        )}
                      </td>
                    )}
                    <td className="border border-slate-400 text-center font-bold font-mono-nums bg-slate-50 text-slate-800 py-0.5">
                      {period.name}
                    </td>
                    <td className="border border-slate-400 text-center font-mono-nums text-[7.5px] bg-slate-50 text-slate-700 py-0.5 whitespace-nowrap px-1">
                      {period.starttime}-{period.endtime}
                    </td>

                    {classes.map((cls) => {
                      const entries =
                        cellIndex.get(`${day.key}|${period.period}|${cls.id}`) || [];
                      if (entries.length === 0) {
                        return (
                          <td
                            key={cls.id}
                            onClick={() =>
                              openCellEditor(day.key, day.label, period.period, cls)
                            }
                            title={`Klik untuk mengisi ${cls.name} (${day.label} Jam ${period.name})`}
                            className="border border-slate-300 text-center text-slate-300 hover:bg-indigo-50 cursor-pointer transition-colors py-0.5"
                          >
                            ·
                          </td>
                        );
                      }

                      const primary = entries[0].lesson;
                      const subj = subjectMap.get(primary.subjectId);
                      const firstTeacher = teacherMap.get(primary.teacherIds[0]);
                      const bgHex =
                        timeConfig.colorBy === 'teacher'
                          ? firstTeacher?.color || '#3B82F6'
                          : subj?.color || '#3B82F6';

                      const teacherCodes = entries
                        .flatMap((e) =>
                          e.lesson.teacherIds.map(
                            (tid) => teacherMap.get(tid)?.short || '?'
                          )
                        )
                        .filter((v, i, arr) => arr.indexOf(v) === i)
                        .join('/');

                      const subjCode = subj?.short || '?';
                      const subjName = subj?.name || '';
                      const teacherNames = entries
                        .flatMap((e) =>
                          e.lesson.teacherIds.map(
                            (tid) => teacherMap.get(tid)?.name || ''
                          )
                        )
                        .filter(Boolean)
                        .join(', ');

                      return (
                        <td
                          key={cls.id}
                          onClick={() =>
                            openCellEditor(day.key, day.label, period.period, cls)
                          }
                          title={`${cls.name} · ${day.label} Jam ${period.name}: ${subjName} (${teacherNames}) — Klik untuk ubah`}
                          style={{
                            backgroundColor: hexToTint(bgHex, 0.24),
                          }}
                          className="border border-slate-300 text-center align-middle px-0.5 py-0.5 cursor-pointer hover:ring-2 hover:ring-inset hover:ring-indigo-600 transition-all"
                        >
                          {timeConfig.cellDisplayMode === 'code' && (
                            <div className="font-bold font-mono-nums text-[7.5px] leading-tight text-slate-950">
                              <span
                                className="inline-block px-1 py-[1px] rounded text-[7.2px] whitespace-nowrap"
                                style={{
                                  backgroundColor: bgHex,
                                  color: getReadableTextColor(bgHex),
                                }}
                              >
                                {teacherCodes}-{subjCode}
                              </span>
                            </div>
                          )}

                          {timeConfig.cellDisplayMode === 'code_subject' && (
                            <div className="leading-tight">
                              <div className="font-bold font-mono-nums text-[7.8px] text-slate-950">
                                {teacherCodes} · {subjCode}
                              </div>
                              <div className="text-[6.5px] text-slate-700 truncate max-w-[52px] mx-auto">
                                {subjName}
                              </div>
                            </div>
                          )}

                          {timeConfig.cellDisplayMode === 'full' && (
                            <div className="leading-tight">
                              <div className="font-bold text-[7px] text-slate-950 truncate max-w-[56px] mx-auto">
                                {subjName}
                              </div>
                              <div className="text-[6.5px] text-slate-700 truncate max-w-[56px] mx-auto">
                                {teacherCodes}
                              </div>
                            </div>
                          )}
                        </td>
                      );
                    })}
                  </tr>
                );
              });
            })}
          </tbody>
        </table>
      </div>
    );
  };

  // Render Per-Class View (1 Class or All Classes stacked nicely)
  const renderPerClassView = () => {
    const targetClasses =
      selectedClassId === 'ALL'
        ? classes
        : classes.filter((c) => c.id === selectedClassId);

    // Use max periods across regular and friday
    const maxPeriods = Math.max(
      timeConfig.regularPeriods.length,
      timeConfig.fridayPeriods.length
    );

    return (
      <div className="space-y-4">
        {targetClasses.map((cls, cIdx) => (
          <div
            key={cls.id}
            className={`border border-slate-300 rounded-xl p-3 bg-white ${
              selectedClassId === 'ALL' && cIdx > 0 && cIdx % 2 === 0
                ? 'f4-page-break'
                : ''
            }`}
          >
            <div className="flex items-center justify-between mb-2 pb-1.5 border-b border-slate-200">
              <div className="flex items-center gap-2">
                <span className="px-2.5 py-0.5 rounded-md bg-indigo-600 text-white font-bold text-xs font-display">
                  KELAS {cls.name}
                </span>
                <span className="text-[10px] font-semibold text-slate-600">
                  {kopConfig.titleText} · {kopConfig.subtitleText}
                </span>
              </div>
              <span className="text-[10px] text-slate-500">{kopConfig.line3}</span>
            </div>

            <table className="w-full border-collapse border border-slate-300 text-[9px]">
              <thead>
                <tr className="bg-slate-900 text-white">
                  <th className="border border-slate-300 px-1.5 py-1 w-10 text-center">
                    JAM
                  </th>
                  <th className="border border-slate-300 px-1.5 py-1 w-24 text-center">
                    WAKTU BIASA
                  </th>
                  <th className="border border-slate-300 px-1.5 py-1 w-24 text-center bg-teal-800">
                    WAKTU JUMAT
                  </th>
                  {DAYS_META.map((d) => (
                    <th
                      key={d.key}
                      className="border border-slate-300 px-1.5 py-1 text-center"
                      style={{ backgroundColor: d.accentBg }}
                    >
                      {d.label.toUpperCase()}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {(timeConfig.dailyActivities || []).some(
                  (a) => a.enabled && a.placement === 'before_p1'
                ) && (
                  <tr className="bg-emerald-50/50">
                    <td className="border border-slate-300 text-center font-bold text-[8px] text-slate-700 py-1">
                      Pagi
                    </td>
                    <td className="border border-slate-300 text-center font-mono-nums text-[7.5px] text-slate-600 py-1">
                      07:15 - 07:30
                    </td>
                    <td className="border border-slate-300 text-center font-mono-nums text-[7.5px] text-teal-800 bg-teal-50/50 py-1">
                      07:00 - 07:30
                    </td>
                    {DAYS_META.map((day) => {
                      const act = (timeConfig.dailyActivities || []).find(
                        (a) =>
                          a.enabled &&
                          a.dayKey === day.key &&
                          a.placement === 'before_p1'
                      );
                      if (!act) {
                        return (
                          <td
                            key={day.key}
                            className="border border-slate-300 text-center text-slate-300 py-1"
                          >
                            —
                          </td>
                        );
                      }
                      return (
                        <td
                          key={day.key}
                          style={{ backgroundColor: hexToTint(act.color, 0.2) }}
                          className="border border-slate-300 px-1 py-1 text-center"
                        >
                          <div className="font-bold text-[8px] text-slate-900">
                            {act.label}
                          </div>
                          <div className="font-mono-nums text-[7px] text-slate-700">
                            {act.starttime}-{act.endtime}
                          </div>
                        </td>
                      );
                    })}
                  </tr>
                )}

                {Array.from({ length: maxPeriods }, (_, idx) => idx + 1).map(
                  (periodNum) => {
                    const regP = timeConfig.regularPeriods.find(
                      (p) => p.period === periodNum
                    );
                    const friP = timeConfig.useDifferentFridaySchedule
                      ? timeConfig.fridayPeriods.find((p) => p.period === periodNum)
                      : regP;
                    const regBrk = timeConfig.regularBreaks.find(
                      (b) => b.afterPeriod === periodNum
                    );
                    const friBrk = timeConfig.useDifferentFridaySchedule
                      ? timeConfig.fridayBreaks.find((b) => b.afterPeriod === periodNum)
                      : regBrk;

                    return (
                      <React.Fragment key={periodNum}>
                        <tr>
                          <td className="border border-slate-300 text-center font-bold font-mono-nums bg-slate-50 py-1">
                            {periodNum}
                          </td>
                          <td className="border border-slate-300 text-center font-mono-nums text-[8px] text-slate-700 py-1">
                            {regP ? `${regP.starttime} - ${regP.endtime}` : '—'}
                          </td>
                          <td className="border border-slate-300 text-center font-mono-nums text-[8px] text-teal-800 bg-teal-50/50 py-1">
                            {friP ? `${friP.starttime} - ${friP.endtime}` : '—'}
                          </td>
                          {DAYS_META.map((day) => {
                            const replaceAct =
                              periodNum === 1
                                ? (timeConfig.dailyActivities || []).find(
                                    (a) =>
                                      a.enabled &&
                                      a.dayKey === day.key &&
                                      a.placement === 'replace_p1'
                                  )
                                : undefined;

                            if (replaceAct) {
                              return (
                                <td
                                  key={day.key}
                                  style={{
                                    backgroundColor: hexToTint(replaceAct.color, 0.2),
                                  }}
                                  className="border border-slate-300 px-1.5 py-1 text-center"
                                >
                                  <div className="font-extrabold text-[8px] text-slate-900 uppercase">
                                    {replaceAct.label}
                                  </div>
                                  <div className="font-mono-nums text-[7px] text-slate-700">
                                    {replaceAct.starttime}-{replaceAct.endtime}
                                  </div>
                                </td>
                              );
                            }

                            const entries =
                              cellIndex.get(`${day.key}|${periodNum}|${cls.id}`) || [];
                            if (entries.length === 0) {
                              return (
                                <td
                                  key={day.key}
                                  onClick={() =>
                                    openCellEditor(day.key, day.label, periodNum, cls)
                                  }
                                  className="border border-slate-300 text-center text-slate-300 hover:bg-indigo-50 cursor-pointer py-1"
                                >
                                  —
                                </td>
                              );
                            }
                            const primary = entries[0].lesson;
                            const subj = subjectMap.get(primary.subjectId);
                            const bgHex = subj?.color || '#3B82F6';
                            const teacherNames = entries
                              .flatMap((e) =>
                                e.lesson.teacherIds.map(
                                  (tid) => teacherMap.get(tid)?.name || ''
                                )
                              )
                              .filter(Boolean)
                              .join(' / ');

                            return (
                              <td
                                key={day.key}
                                onClick={() =>
                                  openCellEditor(day.key, day.label, periodNum, cls)
                                }
                                style={{ backgroundColor: hexToTint(bgHex, 0.2) }}
                                className="border border-slate-300 px-1.5 py-1 cursor-pointer hover:ring-2 hover:ring-inset hover:ring-indigo-600"
                              >
                                <div className="font-bold text-slate-900 leading-tight text-[8.5px]">
                                  {subj?.name || subj?.short}
                                </div>
                                <div className="text-[7.5px] text-slate-700 leading-tight truncate max-w-[115px]">
                                  {teacherNames}
                                </div>
                              </td>
                            );
                          })}
                        </tr>
                        {(regBrk || friBrk) && (
                          <tr className="bg-amber-50 text-[8px] font-bold text-amber-900">
                            <td className="border border-slate-300 text-center py-0.5">—</td>
                            <td className="border border-slate-300 text-center font-mono-nums py-0.5">
                              {regBrk ? `${regBrk.starttime} - ${regBrk.endtime}` : '—'}
                            </td>
                            <td className="border border-slate-300 text-center font-mono-nums text-teal-900 bg-teal-50 py-0.5">
                              {friBrk ? `${friBrk.starttime} - ${friBrk.endtime}` : '—'}
                            </td>
                            <td
                              colSpan={DAYS_META.length}
                              className="border border-slate-300 text-center uppercase tracking-wider py-0.5"
                            >
                              {regBrk?.label || friBrk?.label}
                              {friBrk && regBrk && friBrk.starttime !== regBrk.starttime
                                ? ` (Jumat: ${friBrk.label} ${friBrk.starttime}-${friBrk.endtime})`
                                : ''}
                            </td>
                          </tr>
                        )}
                      </React.Fragment>
                    );
                  }
                )}
              </tbody>
            </table>
          </div>
        ))}
      </div>
    );
  };

  // Render Per-Teacher View
  const renderPerTeacherView = () => {
    const teacher =
      teacherMap.get(selectedTeacherId) || teachers[0];
    if (!teacher) return null;

    const maxPeriods = Math.max(
      timeConfig.regularPeriods.length,
      timeConfig.fridayPeriods.length
    );

    const totalJp = teacherJpMap.get(teacher.id) || 0;

    return (
      <div className="border border-slate-300 rounded-xl p-4 bg-white">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3 pb-2 border-b border-slate-200">
          <div className="flex items-center gap-2.5">
            <span
              className="px-2.5 py-1 rounded-lg font-bold font-mono-nums text-xs"
              style={{
                backgroundColor: teacher.color,
                color: getReadableTextColor(teacher.color),
              }}
            >
              Kode {teacher.short}
            </span>
            <div>
              <div className="text-sm font-bold text-slate-900 font-display">
                {teacher.name}
              </div>
              <div className="text-[10px] text-slate-500">
                Total Beban Mengajar: <strong className="font-mono-nums">{totalJp} JP / Minggu</strong>
              </div>
            </div>
          </div>
        </div>

        <table className="w-full border-collapse border border-slate-300 text-[9.5px]">
          <thead>
            <tr className="bg-slate-900 text-white">
              <th className="border border-slate-300 px-2 py-1.5 w-12 text-center">JAM</th>
              <th className="border border-slate-300 px-2 py-1.5 w-28 text-center">
                WAKTU BIASA
              </th>
              <th className="border border-slate-300 px-2 py-1.5 w-28 text-center bg-teal-800">
                WAKTU JUMAT
              </th>
              {DAYS_META.map((d) => (
                <th
                  key={d.key}
                  className="border border-slate-300 px-2 py-1.5 text-center"
                  style={{ backgroundColor: d.accentBg }}
                >
                  {d.label.toUpperCase()}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {Array.from({ length: maxPeriods }, (_, idx) => idx + 1).map((periodNum) => {
              const regP = timeConfig.regularPeriods.find((p) => p.period === periodNum);
              const friP = timeConfig.useDifferentFridaySchedule
                ? timeConfig.fridayPeriods.find((p) => p.period === periodNum)
                : regP;

              return (
                <tr key={periodNum}>
                  <td className="border border-slate-300 text-center font-bold font-mono-nums bg-slate-50 py-1.5">
                    {periodNum}
                  </td>
                  <td className="border border-slate-300 text-center font-mono-nums text-[8.5px] text-slate-700 py-1.5">
                    {regP ? `${regP.starttime} - ${regP.endtime}` : '—'}
                  </td>
                  <td className="border border-slate-300 text-center font-mono-nums text-[8.5px] text-teal-800 bg-teal-50/40 py-1.5">
                    {friP ? `${friP.starttime} - ${friP.endtime}` : '—'}
                  </td>
                  {DAYS_META.map((day) => {
                    const matchedCards = cards.filter((c) => {
                      if (c.dayKey !== day.key || c.period !== periodNum) return false;
                      const lsn = lessonMap.get(c.lessonId);
                      return lsn?.teacherIds.includes(teacher.id);
                    });

                    if (matchedCards.length === 0) {
                      return (
                        <td
                          key={day.key}
                          className="border border-slate-300 text-center text-slate-300 py-1.5"
                        >
                          —
                        </td>
                      );
                    }

                    const lsn = lessonMap.get(matchedCards[0].lessonId)!;
                    const subj = subjectMap.get(lsn.subjectId);
                    const classNames = matchedCards
                      .flatMap((mc) => lessonMap.get(mc.lessonId)?.classIds || [])
                      .map((cid) => classes.find((c) => c.id === cid)?.name)
                      .filter(Boolean)
                      .join(', ');
                    const bgHex = subj?.color || '#3B82F6';

                    return (
                      <td
                        key={day.key}
                        style={{ backgroundColor: hexToTint(bgHex, 0.22) }}
                        className="border border-slate-300 px-2 py-1.5 text-center"
                      >
                        <div className="font-bold text-slate-900">{classNames}</div>
                        <div className="text-[8px] text-slate-700">{subj?.name}</div>
                      </td>
                    );
                  })}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    );
  };

  const sheetInnerContent = (
    <>
      {renderKopHeader()}
      {viewMode === 'matrix' && renderMatrixTable()}
      {viewMode === 'per_class' && renderPerClassView()}
      {viewMode === 'per_teacher' && renderPerTeacherView()}
      {renderFooterMetadata()}
    </>
  );

  return (
    <div className="space-y-4">
      {/* Dynamic @page CSS for exact F4 Paper Printing */}
      <style>{`@media print { @page { size: ${pageSizeCss}; margin: ${margins.top}mm ${margins.right}mm ${margins.bottom}mm ${margins.left}mm; } }`}</style>

      {/* Studio Control Strip (Hidden during Print) */}
      <div className="no-print bg-white border border-slate-200 rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
        {/* View Mode & Filters */}
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="inline-flex p-1 bg-slate-100 rounded-xl">
            <button
              type="button"
              onClick={() => setViewMode('matrix')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                viewMode === 'matrix'
                  ? 'bg-indigo-600 text-white shadow-xs'
                  : 'text-slate-700 hover:text-slate-900'
              }`}
            >
              <LayoutGrid className="w-3.5 h-3.5" />
              Matriks Induk
            </button>
            <button
              type="button"
              onClick={() => setViewMode('per_class')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                viewMode === 'per_class'
                  ? 'bg-emerald-600 text-white shadow-xs'
                  : 'text-slate-700 hover:text-slate-900'
              }`}
            >
              <Users className="w-3.5 h-3.5" />
              Per Kelas
            </button>
            <button
              type="button"
              onClick={() => setViewMode('per_teacher')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                viewMode === 'per_teacher'
                  ? 'bg-amber-500 text-white shadow-xs'
                  : 'text-slate-700 hover:text-slate-900'
              }`}
            >
              <UserCheck className="w-3.5 h-3.5" />
              Per Guru
            </button>
          </div>

          {viewMode === 'per_class' && (
            <select
              value={selectedClassId}
              onChange={(e) => setSelectedClassId(e.target.value)}
              className="px-3 py-1.5 text-xs font-semibold border border-slate-300 rounded-lg bg-white"
            >
              <option value="ALL">Semua Kelas ({classes.length})</option>
              {classes.map((c) => (
                <option key={c.id} value={c.id}>
                  Kelas {c.name}
                </option>
              ))}
            </select>
          )}

          {viewMode === 'per_teacher' && (
            <select
              value={selectedTeacherId}
              onChange={(e) => setSelectedTeacherId(e.target.value)}
              className="px-3 py-1.5 text-xs font-semibold border border-slate-300 rounded-lg bg-white max-w-[240px]"
            >
              {teachers.map((t) => (
                <option key={t.id} value={t.id}>
                  [{t.short}] {t.name}
                </option>
              ))}
            </select>
          )}
        </div>

        {/* Display, Color, Paper Orientation & Zoom */}
        <div className="flex flex-wrap items-center gap-2">
          {viewMode === 'matrix' && (
            <>
              <select
                value={timeConfig.cellDisplayMode}
                onChange={(e) =>
                  onUpdateProject({
                    ...project,
                    timeConfig: {
                      ...timeConfig,
                      cellDisplayMode: e.target.value as 'code' | 'code_subject' | 'full',
                    },
                  })
                }
                className="px-2.5 py-1.5 text-xs font-medium border border-slate-300 rounded-lg bg-white"
                title="Format isi sel"
              >
                <option value="code">Sel: Kode Guru-Mapel</option>
                <option value="code_subject">Sel: Kode + Singkatan</option>
                <option value="full">Sel: Nama Mapel + Kode</option>
              </select>

              <select
                value={timeConfig.colorBy}
                onChange={(e) =>
                  onUpdateProject({
                    ...project,
                    timeConfig: {
                      ...timeConfig,
                      colorBy: e.target.value as 'subject' | 'teacher',
                    },
                  })
                }
                className="px-2.5 py-1.5 text-xs font-medium border border-slate-300 rounded-lg bg-white"
                title="Pewarnaan sel"
              >
                <option value="subject">Warna: Per Mapel</option>
                <option value="teacher">Warna: Per Guru</option>
              </select>
            </>
          )}

          <select
            value={kopConfig.paperOrientation}
            onChange={(e) =>
              onUpdateProject({
                ...project,
                kopConfig: {
                  ...kopConfig,
                  paperOrientation: e.target.value as 'landscape' | 'portrait',
                },
              })
            }
            className="px-2.5 py-1.5 text-xs font-semibold border border-slate-300 rounded-lg bg-white"
          >
            <option value="portrait">F4 Portrait (215×330 mm)</option>
            <option value="landscape">F4 Landscape (330×215 mm)</option>
          </select>

          <select
            value={kopConfig.pageMode}
            onChange={(e) =>
              onUpdateProject({
                ...project,
                kopConfig: {
                  ...kopConfig,
                  pageMode: e.target.value as 'single' | 'split',
                },
              })
            }
            className="px-2.5 py-1.5 text-xs font-semibold border border-slate-300 rounded-lg bg-white"
          >
            <option value="single">Muat 1 Halaman F4</option>
            <option value="split">Pisah 2 Halaman F4</option>
          </select>

          <div className="inline-flex items-center gap-1 border border-slate-300 rounded-lg px-1.5 py-1 bg-slate-50">
            <button
              type="button"
              onClick={() => setZoom((z) => Math.max(0.55, +(z - 0.1).toFixed(2)))}
              className="p-1 text-slate-600 hover:text-slate-900 cursor-pointer"
              title="Perkecil"
            >
              <ZoomOut className="w-3.5 h-3.5" />
            </button>
            <span className="text-xs font-mono-nums font-semibold w-10 text-center">
              {Math.round(zoom * 100)}%
            </span>
            <button
              type="button"
              onClick={() => setZoom((z) => Math.min(1.25, +(z + 0.1).toFixed(2)))}
              className="p-1 text-slate-600 hover:text-slate-900 cursor-pointer"
              title="Perbesar"
            >
              <ZoomIn className="w-3.5 h-3.5" />
            </button>
          </div>

          <button
            type="button"
            onClick={onOpenReview}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 text-xs font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0"
            title="Review tampilan kertas F4 dan atur margin sebelum mencetak"
          >
            <FileSearch className="w-3.5 h-3.5" />
            Review & Margin
          </button>

          {onDownloadPdf && (
            <button
              type="button"
              disabled={exportingPdf}
              onClick={onDownloadPdf}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold rounded-lg transition-colors disabled:opacity-50 cursor-pointer whitespace-nowrap shrink-0"
              title="Unduh langsung dalam format PDF ukuran F4 siap cetak"
            >
              <Download className="w-3.5 h-3.5" />
              {exportingPdf ? 'Membuat PDF...' : 'Unduh PDF F4'}
            </button>
          )}

          {onDownloadHtml && (
            <button
              type="button"
              onClick={onDownloadHtml}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0"
              title="Unduh file HTML F4 untuk dicetak lewat tab browser"
            >
              <FileText className="w-3.5 h-3.5" />
              HTML Cetak
            </button>
          )}

          <button
            type="button"
            onClick={onPrint}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <Printer className="w-3.5 h-3.5" />
            Cetak F4
          </button>
        </div>
      </div>

      {/* Interactive Tip */}
      <div className="no-print flex items-center justify-between text-xs text-slate-600 px-1">
        <div className="flex items-center gap-2">
          <Eye className="w-3.5 h-3.5 text-indigo-600" />
          <span>
            Klik sel jadwal mana saja pada lembar pratinjau untuk mengubah guru/mapel secara
            langsung.
          </span>
        </div>
        {timeConfig.useDifferentFridaySchedule && (
          <div className="inline-flex items-center gap-1.5 text-teal-700 font-medium">
            <Coffee className="w-3.5 h-3.5" />
            <span>Jam & istirahat Hari Jumat aktif dengan waktu berbeda</span>
          </div>
        )}
      </div>

      {/* Printable F4 Sheet Container */}
      <div className="print-only-container overflow-x-auto pb-8 flex justify-center">
        <div
          ref={sheetRef}
          className="f4-paper-sheet rounded-lg origin-top transition-transform duration-150"
          style={{
            width: sheetWidthCss,
            minHeight: isLandscape ? '215mm' : '330mm',
            padding: `${margins.top}mm ${margins.right}mm ${margins.bottom}mm ${margins.left}mm`,
            transform: `scale(${zoom})`,
            marginBottom: zoom < 1 ? `-${(1 - zoom) * 420}px` : undefined,
          }}
        >
          {sheetInnerContent}
        </div>
      </div>

      {/* Print Review & Margin Modal */}
      <PrintReviewModal
        open={reviewOpen}
        onClose={onCloseReview}
        kopConfig={kopConfig}
        margins={margins}
        onChangeMargins={onChangeMargins}
        onChangeKopConfig={(nextKop) => onUpdateProject({ ...project, kopConfig: nextKop })}
        onBrowserPrint={onBrowserPrint}
        onDownloadPdf={() => onDownloadPdf?.()}
        onDownloadHtml={() => onDownloadHtml?.()}
        exportingPdf={exportingPdf}
        iframePrintNotice={iframePrintNotice}
      >
        {sheetInnerContent}
      </PrintReviewModal>

      {/* Quick Cell Edit Modal */}
      {editTarget && (
        <div className="no-print fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-2xl max-w-md w-full p-6 shadow-xl space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-indigo-100 text-indigo-700 flex items-center justify-center">
                  <Edit3 className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-900 font-display">
                    Edit Slot Kelas {editTarget.classItem.name}
                  </h3>
                  <p className="text-xs text-slate-500">
                    Hari {editTarget.dayLabel} · Jam ke-{editTarget.period}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setEditTarget(null)}
                className="p-1.5 text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Mata Pelajaran
              </label>
              <select
                value={editSubjectId}
                onChange={(e) => setEditSubjectId(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
              >
                <option value="">-- Pilih Mata Pelajaran --</option>
                {subjects.map((s) => (
                  <option key={s.id} value={s.id}>
                    [{s.short}] {s.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1.5">
                Pilih Guru Pengajar (bisa lebih dari 1)
              </label>
              <div className="max-h-48 overflow-y-auto border border-slate-200 rounded-xl p-2 space-y-1">
                {teachers.map((t) => {
                  const checked = editTeacherIds.includes(t.id);
                  return (
                    <label
                      key={t.id}
                      className={`flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg text-sm cursor-pointer ${
                        checked ? 'bg-indigo-50 text-indigo-950 font-medium' : 'hover:bg-slate-50'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() =>
                          setEditTeacherIds((prev) =>
                            prev.includes(t.id)
                              ? prev.filter((id) => id !== t.id)
                              : [...prev, t.id]
                          )
                        }
                        className="accent-indigo-600 rounded"
                      />
                      <span className="font-mono-nums font-bold text-xs w-6 text-slate-500">
                        {t.short}
                      </span>
                      <span className="truncate">{t.name}</span>
                    </label>
                  );
                })}
              </div>
            </div>

            <div className="flex items-center justify-between gap-2 pt-2">
              <button
                type="button"
                onClick={handleClearCell}
                className="px-3.5 py-2 text-xs font-semibold text-rose-600 bg-rose-50 hover:bg-rose-100 rounded-xl cursor-pointer"
              >
                Kosongkan Slot
              </button>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setEditTarget(null)}
                  className="px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-xl cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="button"
                  disabled={!editSubjectId || editTeacherIds.length === 0}
                  onClick={handleSaveCellEdit}
                  className="px-4 py-2 text-xs font-semibold bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl disabled:opacity-40 cursor-pointer"
                >
                  Simpan Perubahan
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
