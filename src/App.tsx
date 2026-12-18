import React, { useCallback, useEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  AlertCircle,
  CheckCircle2,
  Cloud,
  FileUp,
  Printer,
  RotateCcw,
  Save,
} from 'lucide-react';
import { auth, logOut, signInWithGoogle } from './lib/firebase';
import {
  deleteScheduleFromCloud,
  loadUserSchedules,
  saveScheduleToCloud,
  syncUserProfile,
} from './lib/firestoreService';
import type { PrintMargins, ScheduleProject } from './types/schedule';
import { exportF4Pdf, exportF4PrintableHtml } from './utils/pdfExport';
import { parseAscTimetableXml } from './utils/xmlParser';
import { F4PrintPreview } from './components/F4PrintPreview';
import { BreakTimeEditor } from './components/BreakTimeEditor';
import { TeacherSubjectEditor } from './components/TeacherSubjectEditor';
import { PiketEditor } from './components/PiketEditor';
import { KopPrincipalEditor } from './components/KopPrincipalEditor';
import { CloudProjectsDrawer } from './components/CloudProjectsDrawer';

type StudioTab = 'preview' | 'breaks' | 'teachers' | 'piket' | 'kop';

const SAMPLE_XML_PATH = `${import.meta.env.BASE_URL}assets/aistudio/jadwal_genap_966741bd.xml`;
const MARGIN_STORAGE_KEY = 'sijadwal_f4_margins_v1';
const DEFAULT_MARGINS: PrintMargins = { top: 6, right: 6, bottom: 6, left: 6 };

function loadStoredMargins(): PrintMargins {
  try {
    const raw = localStorage.getItem(MARGIN_STORAGE_KEY);
    if (!raw) return DEFAULT_MARGINS;
    const parsed = JSON.parse(raw) as Partial<PrintMargins>;
    const clamp = (n: unknown) =>
      typeof n === 'number' && Number.isFinite(n)
        ? Math.min(25, Math.max(2, Math.round(n)))
        : 6;
    return {
      top: clamp(parsed.top),
      right: clamp(parsed.right),
      bottom: clamp(parsed.bottom),
      left: clamp(parsed.left),
    };
  } catch {
    return DEFAULT_MARGINS;
  }
}

export default function App() {
  const [activeTab, setActiveTab] = useState<StudioTab>('preview');
  const [project, setProject] = useState<ScheduleProject | null>(null);
  const [loadingInitial, setLoadingInitial] = useState<boolean>(true);
  const [statusMessage, setStatusMessage] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  // Auth & Cloud State
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState<boolean>(false);
  const [cloudDrawerOpen, setCloudDrawerOpen] = useState<boolean>(false);
  const [savedSchedules, setSavedSchedules] = useState<ScheduleProject[]>([]);
  const [loadingCloud, setLoadingCloud] = useState<boolean>(false);
  const [savingCloud, setSavingCloud] = useState<boolean>(false);
  const [exportingPdf, setExportingPdf] = useState<boolean>(false);
  const [margins, setMargins] = useState<PrintMargins>(loadStoredMargins);
  const [reviewModalOpen, setReviewModalOpen] = useState<boolean>(false);
  const [iframePrintNotice, setIframePrintNotice] = useState<boolean>(false);
  const sheetRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(MARGIN_STORAGE_KEY, JSON.stringify(margins));
    } catch {
      // Ignore storage write errors
    }
  }, [margins]);

  const showStatus = useCallback((type: 'success' | 'error', text: string) => {
    setStatusMessage({ type, text });
    window.setTimeout(() => {
      setStatusMessage((curr) => (curr?.text === text ? null : curr));
    }, 5000);
  }, []);

  const loadSampleXml = useCallback(async () => {
    setLoadingInitial(true);
    try {
      const response = await fetch(SAMPLE_XML_PATH);
      if (!response.ok) {
        throw new Error('Gagal memuat file jadwal bawaan.');
      }
      const buffer = await response.arrayBuffer();
      const decoder = new TextDecoder('windows-1252');
      const xmlText = decoder.decode(buffer);
      const parsed = parseAscTimetableXml(
        xmlText,
        'jadwal_genap_966741bd.xml',
        auth.currentUser?.uid || 'local-draft'
      );
      setProject(parsed);
    } catch (err) {
      showStatus(
        'error',
        err instanceof Error ? err.message : 'Gagal membaca file XML jadwal.'
      );
    } finally {
      setLoadingInitial(false);
    }
  }, [showStatus]);

  useEffect(() => {
    void loadSampleXml();
  }, [loadSampleXml]);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
      if (nextUser) {
        try {
          await syncUserProfile(nextUser);
          setLoadingCloud(true);
          const list = await loadUserSchedules(nextUser.uid);
          setSavedSchedules(list);
        } catch (err) {
          console.error(err);
        } finally {
          setLoadingCloud(false);
        }
      } else {
        setSavedSchedules([]);
      }
    });
    return unsub;
  }, []);

  const handleUploadXml = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const buffer = await file.arrayBuffer();
      let xmlText = new TextDecoder('utf-8').decode(buffer);
      if (xmlText.includes('windows-1252') || xmlText.includes('\uFFFD')) {
        xmlText = new TextDecoder('windows-1252').decode(buffer);
      }
      const parsed = parseAscTimetableXml(
        xmlText,
        file.name,
        user?.uid || 'local-draft'
      );
      // Preserve existing kop & logo if user already customized them
      if (project) {
        parsed.kopConfig = { ...project.kopConfig };
        parsed.principalConfig = { ...project.principalConfig };
      }
      setProject(parsed);
      setActiveTab('preview');
      showStatus(
        'success',
        `File "${file.name}" berhasil dimuat (${parsed.classes.length} kelas, ${parsed.teachers.length} guru).`
      );
    } catch (err) {
      showStatus(
        'error',
        err instanceof Error ? err.message : 'File XML tidak dapat diproses.'
      );
    } finally {
      e.target.value = '';
    }
  };

  const handleSignIn = async () => {
    try {
      await signInWithGoogle();
      showStatus('success', 'Berhasil masuk dengan akun Google.');
    } catch (err) {
      showStatus(
        'error',
        err instanceof Error ? err.message : 'Proses masuk Google dibatalkan.'
      );
    }
  };

  const handleSignOut = async () => {
    try {
      await logOut();
      showStatus('success', 'Anda telah keluar dari sesi cloud.');
    } catch (err) {
      console.error(err);
    }
  };

  const handleSaveToCloud = async () => {
    if (!project) return;
    if (!user) {
      setCloudDrawerOpen(true);
      return;
    }
    setSavingCloud(true);
    try {
      const saved = await saveScheduleToCloud(user.uid, project);
      setProject(saved);
      setSavedSchedules((prev) => {
        const exists = prev.some((p) => p.id === saved.id);
        return exists
          ? prev.map((p) => (p.id === saved.id ? saved : p))
          : [saved, ...prev];
      });
      showStatus('success', 'Jadwal berhasil disimpan ke penyimpanan cloud.');
    } catch (err) {
      showStatus(
        'error',
        err instanceof Error ? err.message : 'Gagal menyimpan jadwal ke cloud.'
      );
    } finally {
      setSavingCloud(false);
    }
  };

  const handleDeleteCloudProject = async (id: string) => {
    try {
      await deleteScheduleFromCloud(id);
      setSavedSchedules((prev) => prev.filter((p) => p.id !== id));
      showStatus('success', 'Jadwal tersimpan berhasil dihapus.');
    } catch (err) {
      showStatus(
        'error',
        err instanceof Error ? err.message : 'Gagal menghapus jadwal.'
      );
    }
  };

  const handleOpenReview = () => {
    if (!project) return;
    if (activeTab !== 'preview') {
      flushSync(() => {
        setActiveTab('preview');
      });
    }
    setIframePrintNotice(false);
    setReviewModalOpen(true);
  };

  const handleBrowserPrint = () => {
    if (!project) return;
    if (activeTab !== 'preview') {
      flushSync(() => {
        setActiveTab('preview');
      });
    }

    let beforePrintFired = false;
    const onBeforePrint = () => {
      beforePrintFired = true;
    };
    window.addEventListener('beforeprint', onBeforePrint);

    try {
      window.print();
    } catch {
      beforePrintFired = false;
    }

    window.setTimeout(() => {
      window.removeEventListener('beforeprint', onBeforePrint);
      if (!beforePrintFired) {
        setIframePrintNotice(true);
        setReviewModalOpen(true);
      }
    }, 180);
  };

  const handleDownloadPdf = async () => {
    if (!project) return;
    if (activeTab !== 'preview') {
      flushSync(() => {
        setActiveTab('preview');
      });
    }
    const el = sheetRef.current;
    if (!el) {
      showStatus('error', 'Pratinjau F4 belum siap untuk diekspor.');
      return;
    }
    setExportingPdf(true);
    try {
      await exportF4Pdf(el, {
        orientation: project.kopConfig.paperOrientation,
        pageMode: project.kopConfig.pageMode,
        fileName: project.title,
        title: project.kopConfig.titleText,
        margins,
      });
      setReviewModalOpen(false);
      showStatus('success', 'File PDF ukuran F4 berhasil diunduh dan siap dicetak.');
    } catch (err) {
      showStatus(
        'error',
        err instanceof Error ? err.message : 'Gagal membuat file PDF F4.'
      );
    } finally {
      setExportingPdf(false);
    }
  };

  const handleDownloadHtml = () => {
    if (!project) return;
    if (activeTab !== 'preview') {
      flushSync(() => {
        setActiveTab('preview');
      });
    }
    const el = sheetRef.current;
    if (!el) {
      showStatus('error', 'Pratinjau F4 belum siap untuk diekspor.');
      return;
    }
    exportF4PrintableHtml(el, {
      orientation: project.kopConfig.paperOrientation,
      pageMode: project.kopConfig.pageMode,
      fileName: project.title,
      title: `${project.kopConfig.titleText} - ${project.title}`,
      margins,
    });
    setReviewModalOpen(false);
    showStatus(
      'success',
      'File HTML siap cetak F4 berhasil diunduh. Buka file tersebut di browser untuk langsung mencetak.'
    );
  };

  const navItems: { key: StudioTab; label: string }[] = [
    { key: 'preview', label: 'Pratinjau F4' },
    { key: 'breaks', label: 'Jam & Kegiatan' },
    { key: 'teachers', label: 'Guru & Mapel' },
    { key: 'piket', label: 'Guru Piket' },
    { key: 'kop', label: 'Kop & Pengesahan' },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-[#F4F7FB] text-slate-900">
      {/* Strict 3-Zone Top Bar */}
      <header className="no-print sticky top-0 z-30 bg-white/95 backdrop-blur-xs border-b border-slate-200">
        <div className="max-w-[1440px] mx-auto px-6 h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Brand Wordmark */}
          <a
            href="#top"
            onClick={(e) => {
              e.preventDefault();
              setActiveTab('preview');
            }}
            className="text-lg font-extrabold tracking-tight text-slate-950 font-display whitespace-nowrap shrink-0"
          >
            SiJadwal F4
          </a>

          {/* Zone 2: 5 Clean Single-Line Navigation Links */}
          <nav className="hidden md:flex items-center gap-6 overflow-x-auto">
            {navItems.map((item) => {
              const isActive = activeTab === item.key;
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => setActiveTab(item.key)}
                  className={`py-5 text-sm font-semibold border-b-2 transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    isActive
                      ? 'border-indigo-600 text-indigo-600'
                      : 'border-transparent text-slate-600 hover:text-slate-950'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: 1 Primary Action */}
          <div className="shrink-0">
            <button
              type="button"
              onClick={handleOpenReview}
              className="inline-flex items-center gap-2 px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold rounded-xl transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <Printer className="w-4 h-4" />
              Cetak F4
            </button>
          </div>
        </div>

        {/* Mobile Tab Navigation */}
        <div className="md:hidden border-t border-slate-100 px-4 py-2 flex items-center gap-4 overflow-x-auto">
          {navItems.map((item) => {
            const isActive = activeTab === item.key;
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => setActiveTab(item.key)}
                className={`text-xs font-semibold py-1 whitespace-nowrap shrink-0 ${
                  isActive ? 'text-indigo-600 underline underline-offset-4' : 'text-slate-600'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </div>
      </header>

      {/* Workspace Action Bar (Upload XML, Metadata, Cloud Save) */}
      <div className="no-print bg-white border-b border-slate-200">
        <div className="max-w-[1440px] mx-auto px-6 py-3 flex flex-wrap items-center justify-between gap-4">
          {/* Left: Active Schedule Info & Unboxed Metadata */}
          <div className="min-w-0">
            {project ? (
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                <input
                  type="text"
                  value={project.title}
                  onChange={(e) => setProject({ ...project, title: e.target.value })}
                  aria-label="Nama Dokumen Jadwal"
                  className="text-sm font-bold text-slate-900 font-display bg-transparent border-b border-transparent hover:border-slate-300 focus:border-indigo-500 focus:outline-none px-0.5 py-0.5 min-w-[180px]"
                />
                <div className="flex items-center gap-2 text-xs text-slate-500 tabular-nums">
                  <span>{project.sourceFileName}</span>
                  <span aria-hidden="true">·</span>
                  <span>{project.classes.length} Kelas</span>
                  <span aria-hidden="true">·</span>
                  <span>{project.teachers.length} Guru</span>
                  <span aria-hidden="true">·</span>
                  <span>{project.subjects.length} Mapel</span>
                  <span aria-hidden="true">·</span>
                  <span>{project.cards.length} Slot</span>
                </div>
              </div>
            ) : (
              <span className="text-sm text-slate-500">Memuat jadwal...</span>
            )}
          </div>

          {/* Right: File Upload + Reload Sample + Cloud Actions */}
          <div className="flex flex-wrap items-center gap-2">
            <label className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold rounded-xl cursor-pointer transition-colors whitespace-nowrap">
              <FileUp className="w-3.5 h-3.5" />
              Unggah File XML
              <input
                type="file"
                accept=".xml,text/xml,application/xml"
                onChange={handleUploadXml}
                className="hidden"
              />
            </label>

            <button
              type="button"
              onClick={() => void loadSampleXml()}
              title="Muat ulang file XML bawaan"
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-xl transition-colors cursor-pointer whitespace-nowrap"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reset XML Awal
            </button>

            {authReady && user && (
              <button
                type="button"
                disabled={savingCloud || !project}
                onClick={() => void handleSaveToCloud()}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-amber-500 hover:bg-amber-600 text-white text-xs font-semibold rounded-xl transition-colors disabled:opacity-50 cursor-pointer whitespace-nowrap"
              >
                <Save className="w-3.5 h-3.5" />
                {savingCloud ? 'Menyimpan...' : 'Simpan Cloud'}
              </button>
            )}

            <button
              type="button"
              onClick={() => setCloudDrawerOpen(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-indigo-700 bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 rounded-xl transition-colors cursor-pointer whitespace-nowrap"
            >
              <Cloud className="w-3.5 h-3.5" />
              {user ? `Cloud (${savedSchedules.length})` : 'Masuk & Simpan Cloud'}
            </button>
          </div>
        </div>
      </div>

      {/* Inline Notification Banner */}
      {statusMessage && (
        <div className="no-print max-w-[1440px] w-full mx-auto px-6 pt-4">
          <div
            className={`px-4 py-3 rounded-xl border flex items-center gap-2.5 text-sm font-medium ${
              statusMessage.type === 'success'
                ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                : 'bg-rose-50 border-rose-200 text-rose-900'
            }`}
          >
            {statusMessage.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            ) : (
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
            )}
            <span>{statusMessage.text}</span>
          </div>
        </div>
      )}

      {/* Main Content Area */}
      <main className="flex-1 max-w-[1440px] w-full mx-auto px-6 py-6 print-only-container">
        {loadingInitial || !project ? (
          <div className="no-print bg-white border border-slate-200 rounded-2xl p-12 text-center space-y-3">
            <div className="w-10 h-10 rounded-full border-4 border-indigo-600 border-t-transparent animate-spin mx-auto" />
            <p className="text-sm font-medium text-slate-600">
              Memproses file XML jadwal pelajaran...
            </p>
          </div>
        ) : (
          <>
            {activeTab === 'preview' && (
              <F4PrintPreview
                project={project}
                onUpdateProject={setProject}
                margins={margins}
                onChangeMargins={setMargins}
                reviewOpen={reviewModalOpen}
                onOpenReview={handleOpenReview}
                onCloseReview={() => setReviewModalOpen(false)}
                onPrint={handleOpenReview}
                onBrowserPrint={handleBrowserPrint}
                onDownloadPdf={() => void handleDownloadPdf()}
                onDownloadHtml={handleDownloadHtml}
                exportingPdf={exportingPdf}
                iframePrintNotice={iframePrintNotice}
                sheetRef={sheetRef}
              />
            )}

            {activeTab === 'breaks' && (
              <div className="no-print">
                <BreakTimeEditor
                  timeConfig={project.timeConfig}
                  onChange={(timeConfig) => setProject({ ...project, timeConfig })}
                />
              </div>
            )}

            {activeTab === 'teachers' && (
              <div className="no-print">
                <TeacherSubjectEditor
                  teachers={project.teachers}
                  subjects={project.subjects}
                  lessons={project.lessons}
                  cards={project.cards}
                  onChangeTeachers={(teachers) => setProject({ ...project, teachers })}
                  onChangeSubjects={(subjects) => setProject({ ...project, subjects })}
                />
              </div>
            )}

            {activeTab === 'piket' && (
              <div className="no-print">
                <PiketEditor
                  piketList={project.piketList}
                  teachers={project.teachers}
                  onChange={(piketList) => setProject({ ...project, piketList })}
                />
              </div>
            )}

            {activeTab === 'kop' && (
              <div className="no-print">
                <KopPrincipalEditor
                  kopConfig={project.kopConfig}
                  principalConfig={project.principalConfig}
                  onChangeKop={(kopConfig) => setProject({ ...project, kopConfig })}
                  onChangePrincipal={(principalConfig) =>
                    setProject({ ...project, principalConfig })
                  }
                />
              </div>
            )}
          </>
        )}
      </main>

      {/* Cloud Projects Drawer */}
      <CloudProjectsDrawer
        open={cloudDrawerOpen}
        onClose={() => setCloudDrawerOpen(false)}
        user={user}
        savedSchedules={savedSchedules}
        activeProjectId={project?.id || ''}
        loading={loadingCloud}
        saving={savingCloud}
        onSignIn={() => void handleSignIn()}
        onSignOut={() => void handleSignOut()}
        onSaveCurrent={() => void handleSaveToCloud()}
        onLoadProject={(loaded) => {
          setProject(loaded);
          setActiveTab('preview');
          showStatus('success', `Jadwal "${loaded.title}" berhasil dimuat dari cloud.`);
        }}
        onDeleteProject={(id) => void handleDeleteCloudProject(id)}
      />

    </div>
  );
}
