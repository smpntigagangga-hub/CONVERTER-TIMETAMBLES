import React from 'react';
import { Cloud, FolderOpen, LogIn, LogOut, Save, Trash2, X } from 'lucide-react';
import type { User } from 'firebase/auth';
import type { ScheduleProject } from '../types/schedule';

interface CloudProjectsDrawerProps {
  open: boolean;
  onClose: () => void;
  user: User | null;
  savedSchedules: ScheduleProject[];
  activeProjectId: string;
  loading: boolean;
  saving: boolean;
  onSignIn: () => void;
  onSignOut: () => void;
  onSaveCurrent: () => void;
  onLoadProject: (proj: ScheduleProject) => void;
  onDeleteProject: (id: string) => void;
}

export const CloudProjectsDrawer: React.FC<CloudProjectsDrawerProps> = ({
  open,
  onClose,
  user,
  savedSchedules,
  activeProjectId,
  loading,
  saving,
  onSignIn,
  onSignOut,
  onSaveCurrent,
  onLoadProject,
  onDeleteProject,
}) => {
  if (!open) return null;

  return (
    <div className="no-print fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex justify-end">
      <div className="w-full max-w-md bg-white h-full shadow-2xl border-l border-slate-200 flex flex-col">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-indigo-600 text-white flex items-center justify-center">
              <Cloud className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900 font-display">
                Penyimpanan Cloud
              </h3>
              <p className="text-xs text-slate-500">
                Simpan & kelola jadwal lintas perangkat
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-700 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 flex-1 overflow-y-auto space-y-6">
          {!user ? (
            <div className="p-6 rounded-2xl bg-indigo-50/60 border border-indigo-200 text-center space-y-4">
              <div className="w-12 h-12 rounded-2xl bg-indigo-600 text-white flex items-center justify-center mx-auto">
                <LogIn className="w-5 h-5" />
              </div>
              <div>
                <h4 className="text-base font-bold text-slate-900 font-display">
                  Masuk dengan Akun Google
                </h4>
                <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                  Masuk agar pengaturan kop, logo sekolah, jam istirahat, guru piket, dan hasil
                  edit jadwal tersimpan aman di basis data cloud Anda.
                </p>
              </div>
              <button
                type="button"
                onClick={onSignIn}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold rounded-xl transition-colors cursor-pointer"
              >
                <LogIn className="w-4 h-4" />
                Masuk dengan Google
              </button>
            </div>
          ) : (
            <>
              {/* Account Card */}
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-sm font-bold text-slate-900 truncate">
                    {user.displayName || 'Pengguna'}
                  </div>
                  <div className="text-xs text-slate-500 truncate">{user.email}</div>
                </div>
                <button
                  type="button"
                  onClick={onSignOut}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-100 cursor-pointer shrink-0"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  Keluar
                </button>
              </div>

              {/* Save Current Schedule */}
              <button
                type="button"
                disabled={saving}
                onClick={onSaveCurrent}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-3 bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold rounded-xl transition-colors disabled:opacity-50 cursor-pointer"
              >
                <Save className="w-4 h-4" />
                {saving ? 'Menyimpan ke Cloud...' : 'Simpan Jadwal Aktif ke Cloud'}
              </button>

              {/* Saved Schedules List */}
              <div>
                <div className="flex items-center justify-between mb-3">
                  <h4 className="text-sm font-bold text-slate-900 font-display">
                    Jadwal Tersimpan ({savedSchedules.length})
                  </h4>
                </div>

                {loading ? (
                  <div className="space-y-2.5">
                    {[1, 2, 3].map((i) => (
                      <div
                        key={i}
                        className="h-16 rounded-xl bg-slate-100 animate-pulse"
                      />
                    ))}
                  </div>
                ) : savedSchedules.length === 0 ? (
                  <div className="text-center py-8 px-4 border border-dashed border-slate-200 rounded-xl text-xs text-slate-500">
                    Belum ada jadwal tersimpan di cloud. Klik tombol Simpan di atas untuk menyimpan
                    jadwal yang sedang dibuka.
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    {savedSchedules.map((item) => {
                      const isActive = item.id === activeProjectId;
                      return (
                        <div
                          key={item.id}
                          className={`p-3.5 rounded-xl border transition-colors ${
                            isActive
                              ? 'border-indigo-500 bg-indigo-50/40'
                              : 'border-slate-200 bg-white hover:border-slate-300'
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <div className="text-sm font-bold text-slate-900 truncate">
                                {item.title}
                              </div>
                              <div className="text-xs text-slate-500 mt-0.5 truncate">
                                {item.sourceFileName} · {item.classes.length} kelas ·{' '}
                                {item.teachers.length} guru
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={() => onDeleteProject(item.id)}
                              className="p-1.5 text-slate-400 hover:text-rose-600 cursor-pointer shrink-0"
                              title="Hapus jadwal"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                          <div className="mt-2.5 flex items-center justify-between">
                            <span className="text-[11px] text-slate-400">
                              {item.updatedAt
                                ? new Date(item.updatedAt).toLocaleDateString('id-ID', {
                                    day: 'numeric',
                                    month: 'short',
                                    year: 'numeric',
                                  })
                                : 'Baru'}
                            </span>
                            <button
                              type="button"
                              onClick={() => {
                                onLoadProject(item);
                                onClose();
                              }}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-indigo-700 bg-indigo-100 hover:bg-indigo-200 rounded-lg cursor-pointer"
                            >
                              <FolderOpen className="w-3.5 h-3.5" />
                              Buka Jadwal
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
