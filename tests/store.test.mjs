import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import {
  STORAGE_KEY, PROFILE_KEY, loadClasses, saveClasses, loadProfile, saveProfile,
  filterClasses, buildExport, parseImport
} from '../src/store.js';

const fixture = JSON.parse(await readFile(new URL('./fixtures/stored-v1.json', import.meta.url), 'utf8'));
const classes = JSON.parse(fixture[STORAGE_KEY]);
const profile = JSON.parse(fixture[PROFILE_KEY]);

function fakeStorage(initial = fixture) {
  const data = new Map(Object.entries(initial));
  return {
    getItem: key => data.get(key) ?? null,
    setItem: (key, value) => data.set(key, value),
    removeItem: key => data.delete(key),
    snapshot: () => Object.fromEntries(data)
  };
}

test('reads both v1 records in stored order', () => {
  const storage = fakeStorage();
  assert.equal(STORAGE_KEY, 'student_planner.classes.v1');
  assert.equal(PROFILE_KEY, 'course_companion.profile.v1');
  assert.deepEqual(loadClasses(storage), classes);
  assert.deepEqual(loadProfile(storage), profile);
});

test('saves exact v1 JSON and leaves preferences alone', () => {
  const storage = fakeStorage({ language: 'es', 'ui.accentsEnabled.v1': 'false' });
  saveClasses(classes, storage);
  saveProfile(profile, storage);
  assert.deepEqual(storage.snapshot(), fixture);
});

test('corrupt JSON yields empty records', t => {
  const storage = fakeStorage({ [STORAGE_KEY]: '{', [PROFILE_KEY]: '[' });
  t.mock.method(console, 'error', () => {});
  t.mock.method(console, 'warn', () => {});
  assert.deepEqual(loadClasses(storage), []);
  assert.deepEqual(loadProfile(storage), { studentId: '', studentEmail: '' });
});

test('search trims and ignores case across all class fields', () => {
  for (const query of [' ART ', '02', 'tue', 'hall', 'ink']) {
    assert.deepEqual(filterClasses(classes, query), [classes[0]]);
  }
  assert.deepEqual(filterClasses(classes, 'unknown'), []);
  assert.deepEqual(filterClasses(classes, ' '), classes);
});

test('export and import preserve identity, fields and order', () => {
  const now = new Date('2026-01-02T03:04:05Z');
  const backup = buildExport(classes, now);
  assert.deepEqual(backup, { version: 1, exportedAt: now.toISOString(), classes });
  assert.deepEqual(parseImport(JSON.stringify(backup), assert.fail), classes);
});

test('bare arrays import and missing IDs are generated', () => {
  assert.deepEqual(parseImport(JSON.stringify(classes), assert.fail), classes);
  assert.deepEqual(parseImport('[{"name":"Art"}]', () => 'new'), [
    { id: 'new', name: 'Art', section: '', daysTimes: '', location: '', notes: '' }
  ]);
});

test('rejects malformed, empty and partially invalid imports', () => {
  assert.throws(() => parseImport('{', assert.fail), SyntaxError);
  for (const text of ['{}', '[]', '[null]', '[{"name":1}]', '{"classes":0}', '[{"name":"Art"},{"name":" "}]']) {
    assert.throws(() => parseImport(text, () => 'new'), /Invalid or empty class list/);
  }
});
