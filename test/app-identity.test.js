'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const appIdentity = require('../src/app-identity');

test('app-identity: syncFileIfChanged copies only when missing or content changed', () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'pgw-id-'));
  const src = path.join(tmp, 'src.ico');
  const dest = path.join(tmp, 'sub', 'dest.ico');

  fs.writeFileSync(src, Buffer.from([1, 2, 3, 4]));
  const first = appIdentity.syncFileIfChanged(src, dest);
  assert.equal(first.changed, true);
  assert.equal(first.path, dest);

  const second = appIdentity.syncFileIfChanged(src, dest);
  assert.equal(second.changed, false);

  fs.writeFileSync(src, Buffer.from([1, 2, 3, 5]));
  const third = appIdentity.syncFileIfChanged(src, dest);
  assert.equal(third.changed, true);
  assert.deepEqual(fs.readFileSync(dest), Buffer.from([1, 2, 3, 5]));

  fs.rmSync(tmp, { recursive: true, force: true });
});

test('app-identity: ensureToastRegistryIdentity deletes and replaces stale registry data only on change', () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'pgw-reg-'));
  const ico = path.join(tmp, 'icon.ico');
  const png = path.join(tmp, 'icon.png');
  const userData = path.join(tmp, 'userData');
  fs.writeFileSync(ico, Buffer.from('ico-v1'));
  fs.writeFileSync(png, Buffer.from('png-v1'));

  const regState = {
    DisplayName: 'Old Electron Name',
    IconUri: 'C:\\stale\\electron.ico',
  };
  const calls = [];
  const fakeExec = (cmd, args) => {
    calls.push(args);
    if (args[0] === 'query') {
      const val = regState[args[3]];
      if (!val) throw new Error('not found');
      return `    ${args[3]}    REG_SZ    ${val}\r\n`;
    }
    if (args[0] === 'delete') {
      delete regState.DisplayName;
      delete regState.IconUri;
      return '';
    }
    if (args[0] === 'add') {
      regState[args[3]] = args[7];
      return '';
    }
    return '';
  };

  const first = appIdentity.ensureToastRegistryIdentity({
    userDataDir: userData,
    iconIcoPath: ico,
    iconPngPath: png,
    execFn: fakeExec,
    platform: 'win32',
  });
  assert.equal(first.updated, true);
  assert.ok(calls.some(a => a[0] === 'delete'));
  assert.equal(regState.DisplayName, appIdentity.APP_DISPLAY_NAME);
  assert.equal(regState.IconUri, path.join(userData, 'app-icon.ico'));

  // Second run with nothing changed should not delete or add.
  calls.length = 0;
  const second = appIdentity.ensureToastRegistryIdentity({
    userDataDir: userData,
    iconIcoPath: ico,
    iconPngPath: png,
    execFn: fakeExec,
    platform: 'win32',
  });
  assert.equal(second.updated, false);
  assert.equal(calls.some(a => a[0] === 'delete' || a[0] === 'add'), false);

  fs.rmSync(tmp, { recursive: true, force: true });
});

test('app-identity: syncAutoStartRegistryIfChanged updates only when enabled and path changed', () => {
  let runVal = '';
  const calls = [];
  const fakeExec = (cmd, args) => {
    calls.push(args);
    if (args[0] === 'query') {
      if (!runVal) throw new Error('missing');
      return `    ${args[3]}    REG_SZ    ${runVal}\r\n`;
    }
    if (args[0] === 'delete') {
      runVal = '';
      return '';
    }
    if (args[0] === 'add') {
      runVal = args[7];
      return '';
    }
    return '';
  };

  assert.equal(appIdentity.syncAutoStartRegistryIfChanged({ targetExePath: 'C:\\App\\pgw.exe', execFn: fakeExec, platform: 'win32' }).updated, false);

  runVal = '"C:\\Old\\electron.exe"';
  const updated = appIdentity.syncAutoStartRegistryIfChanged({ targetExePath: 'C:\\App\\pgw.exe', execFn: fakeExec, platform: 'win32' });
  assert.equal(updated.updated, true);
  assert.equal(runVal, '"C:\\App\\pgw.exe"');
  assert.ok(calls.some(a => a[0] === 'delete'));
});
