export const STORAGE_KEY = 'student_planner.classes.v1';
export const PROFILE_KEY = 'course_companion.profile.v1';

export function loadClasses(storage = globalThis.localStorage) {
  try {
    const raw = storage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch (e) {
    console.error('Failed to parse storage, resetting.', e);
    storage.removeItem(STORAGE_KEY);
    return [];
  }
}

export function saveClasses(list, storage = globalThis.localStorage) {
  storage.setItem(STORAGE_KEY, JSON.stringify(list));
}

export function loadProfile(storage = globalThis.localStorage) {
  try {
    const raw = storage.getItem(PROFILE_KEY);
    const parsed = raw ? JSON.parse(raw) : {};
    return {
      studentId: (parsed.studentId || '').toString(),
      studentEmail: (parsed.studentEmail || '').toString()
    };
  } catch (e) {
    console.warn('Failed to parse profile; resetting.', e);
    storage.removeItem(PROFILE_KEY);
    return { studentId: '', studentEmail: '' };
  }
}

export function saveProfile(profile, storage = globalThis.localStorage) {
  storage.setItem(PROFILE_KEY, JSON.stringify({
    studentId: (profile.studentId || '').toString(),
    studentEmail: (profile.studentEmail || '').toString()
  }));
}

export function filterClasses(classes, query) {
  const q = query.trim().toLowerCase();
  if (!q) return classes;
  return classes.filter((c) => {
    return [c.name, c.section, c.daysTimes, c.location, c.notes]
      .filter(Boolean)
      .some((v) => v.toLowerCase().includes(q));
  });
}

export function buildExport(classes, now) {
  return {
    version: 1,
    exportedAt: now.toISOString(),
    classes
  };
}

export function parseImport(text, uid) {
  const parsed = JSON.parse(text);
  const arr = parsed && Array.isArray(parsed.classes) ? parsed.classes : (Array.isArray(parsed) ? parsed : null);
  if (!arr?.length || arr.some(c=>!c || typeof c.name !== 'string' || !c.name.trim())) {
    throw new Error('Invalid or empty class list');
  }
  // Basic validation and normalization
  return arr.map((c) => ({
    id: c.id || uid(),
    name: (c.name || '').toString(),
    section: (c.section || '').toString(),
    daysTimes: (c.daysTimes || '').toString(),
    location: (c.location || '').toString(),
    notes: (c.notes || '').toString()
  })).filter(c => c.name.trim());
}
