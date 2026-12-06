'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const schema = require('../src/settings-schema');

const settingsHtml = fs.readFileSync(path.join(__dirname, '..', 'src', 'settings.html'), 'utf8');

test('settings-schema: every declared uiId exists in settings.html', () => {
  const ctrls = schema.controls();
  for (const [uiId, key] of Object.entries(ctrls)) {
    const hasId = settingsHtml.includes(`id="${uiId}"`) || settingsHtml.includes(`data-seg="${uiId}"`);
    assert.ok(hasId, `UI control "${uiId}" for schema key "${key}" missing in settings.html`);
  }
});

test('settings-schema: defaults, sanitizePatch, and payloadFor work correctly', () => {
  const def = schema.defaults();
  assert.equal(def.autoUpdate, true);
  assert.equal(def.glassOpacity, 28);

  const patched = schema.sanitizePatch({
    widgetWidth: 9999,
    azanMethod: 'invalid-method',
    autoUpdate: false,
    googleClientSecret: '   ',
    unknownKey: 'drop-me',
  }, def);

  assert.equal(patched.widgetWidth, 460);
  assert.equal(patched.azanMethod, undefined);
  assert.equal(patched.autoUpdate, false);
  assert.equal(patched.googleClientSecret, undefined);
  assert.equal(patched.unknownKey, undefined);

  const payload = schema.payloadFor(def);
  assert.equal(payload.glassBlur, undefined);
  assert.equal(payload.googleClientSecretEnc, undefined);
  assert.equal(payload.autoUpdate, undefined);
});

test('settings-schema: migrateSettings upgrades legacy schema < 13', () => {
  const migrated = schema.migrateSettings({
    schemaVersion: 10,
    widgetWidth: 256,
    glassBackdropMode: 'matte',
    glassTone: 'dark',
    offsetSobh: 3,
  });
  assert.equal(migrated.schemaVersion, schema.SCHEMA_VERSION);
  assert.equal(migrated.glassBlur, undefined);
  assert.equal(migrated.glassBackdropMode, undefined);
  assert.equal(migrated.widgetWidth, schema.SCHEMA.widgetWidth.default);
  assert.equal(migrated.glassTone, undefined);
  assert.equal(migrated.azanOffsets.sobh, 3);
  assert.equal(migrated.widgetWidth, 288);
});

test('settings-schema: migrateSettings trims the schema 16 default width', () => {
  const migrated = schema.migrateSettings({ schemaVersion: 16, widgetWidth: 320 });
  assert.equal(migrated.widgetWidth, schema.SCHEMA.widgetWidth.default);
  // A width the user chose by hand is kept.
  assert.equal(schema.migrateSettings({ schemaVersion: 16, widgetWidth: 390 }).widgetWidth, 390);
});
