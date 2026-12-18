import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  type Timestamp,
} from 'firebase/firestore';
import type { User } from 'firebase/auth';
import { auth, db } from './firebase';
import type { ScheduleProject } from '../types/schedule';

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

function sanitizeId(raw: string): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 100);
  return cleaned || `sched-${Date.now()}`;
}

function sanitizeProjectPayload(uid: string, project: ScheduleProject) {
  return {
    ownerId: uid,
    title: (project.title.trim() || 'Jadwal Pelajaran').slice(0, 120),
    sourceFileName: (project.sourceFileName || 'jadwal.xml').slice(0, 160),
    kopConfig: {
      line1: (project.kopConfig.line1 || '').slice(0, 140),
      line2: (project.kopConfig.line2 || '').slice(0, 140),
      line3: (project.kopConfig.line3 || '').slice(0, 160),
      line4: (project.kopConfig.line4 || '').slice(0, 200),
      titleText: (project.kopConfig.titleText || '').slice(0, 160),
      subtitleText: (project.kopConfig.subtitleText || '').slice(0, 160),
      logoDataUrl: (project.kopConfig.logoDataUrl || '').slice(0, 150000),
      kabupatenLogoDataUrl: (project.kopConfig.kabupatenLogoDataUrl || '').slice(0, 150000),
      showLogo: Boolean(project.kopConfig.showLogo),
      paperOrientation:
        project.kopConfig.paperOrientation === 'portrait' ? 'portrait' : 'landscape',
      pageMode: project.kopConfig.pageMode === 'split' ? 'split' : 'single',
    },
    principalConfig: {
      city: (project.principalConfig.city || '').slice(0, 80),
      dateText: (project.principalConfig.dateText || '').slice(0, 80),
      roleLabel: (project.principalConfig.roleLabel || '').slice(0, 80),
      name: (project.principalConfig.name || '').slice(0, 120),
      nip: (project.principalConfig.nip || '').slice(0, 60),
    },
    timeConfig: {
      useDifferentFridaySchedule: Boolean(project.timeConfig.useDifferentFridaySchedule),
      regularPeriods: project.timeConfig.regularPeriods.slice(0, 20),
      fridayPeriods: project.timeConfig.fridayPeriods.slice(0, 20),
      regularBreaks: project.timeConfig.regularBreaks.slice(0, 10),
      fridayBreaks: project.timeConfig.fridayBreaks.slice(0, 10),
      dailyActivities: (project.timeConfig.dailyActivities || []).slice(0, 30),
      cellDisplayMode: project.timeConfig.cellDisplayMode,
      colorBy: project.timeConfig.colorBy,
    },
    subjects: project.subjects.slice(0, 80),
    teachers: project.teachers.slice(0, 150),
    classes: project.classes.slice(0, 60),
    lessons: project.lessons.slice(0, 500),
    cards: project.cards.slice(0, 1500),
    piketList: project.piketList.slice(0, 14),
  };
}

export async function syncUserProfile(user: User): Promise<void> {
  const path = `users/${user.uid}`;
  const ref = doc(db, 'users', user.uid);
  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      await setDoc(ref, {
        uid: user.uid,
        email: (user.email || 'user@example.com').slice(0, 200),
        displayName: (user.displayName || user.email || 'Pengguna').slice(0, 120),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        email: (user.email || 'user@example.com').slice(0, 200),
        displayName: (user.displayName || user.email || 'Pengguna').slice(0, 120),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function loadUserSchedules(uid: string): Promise<ScheduleProject[]> {
  const path = 'schedules';
  try {
    const q = query(collection(db, path), where('ownerId', '==', uid), limit(30));
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data() as Record<string, unknown>;
      const updatedTs = data.updatedAt as Timestamp | undefined;
      const createdTs = data.createdAt as Timestamp | undefined;
      return {
        ...(data as Omit<ScheduleProject, 'id' | 'createdAt' | 'updatedAt'>),
        id: d.id,
        createdAt: createdTs?.toDate ? createdTs.toDate().toISOString() : undefined,
        updatedAt: updatedTs?.toDate ? updatedTs.toDate().toISOString() : undefined,
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function saveScheduleToCloud(
  uid: string,
  project: ScheduleProject
): Promise<ScheduleProject> {
  const docId = sanitizeId(project.id);
  const path = `schedules/${docId}`;
  const ref = doc(db, 'schedules', docId);
  const payload = sanitizeProjectPayload(uid, project);

  try {
    const existingSnap = await getDoc(ref);
    if (!existingSnap.exists()) {
      await setDoc(ref, {
        ...payload,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        ...payload,
        updatedAt: serverTimestamp(),
      });
    }
    return {
      ...project,
      id: docId,
      ownerId: uid,
      updatedAt: new Date().toISOString(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteScheduleFromCloud(scheduleId: string): Promise<void> {
  const path = `schedules/${scheduleId}`;
  try {
    await deleteDoc(doc(db, 'schedules', scheduleId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
