#!/usr/bin/env node
'use strict';

// Smoke-tests the Browserless managed-browser connection (CDP over websocket).
//   npm run browserless                    -> opens https://example.com/ remotely
//   npm run browserless -- https://site/   -> opens any other public page
// The token comes from BROWSERLESS_TOKEN (shell environment or the git-ignored
// .env file, see .env.example); it is never printed.
const { chromium } = require('playwright-core');

const ENDPOINT = process.env.BROWSERLESS_ENDPOINT || 'wss://production-sfo.browserless.io';
const target = process.argv[2] || 'https://example.com/';

try {
  process.loadEnvFile('.env'); // optional local .env
} catch {
  // no .env file: rely on the shell environment
}

const token = process.env.BROWSERLESS_TOKEN;
if (!token) {
  console.error('BROWSERLESS_TOKEN is empty. Copy .env.example to .env, paste the token from https://browserless.io/account/ and run again.');
  process.exit(1);
}

(async () => {
  const browser = await chromium.connectOverCDP(`${ENDPOINT}?token=${encodeURIComponent(token)}`);
  try {
    // newContext() does not inherit the Browserless session settings.
    const context = browser.contexts()[0];
    const page = await context.newPage();
    await page.goto(target, { waitUntil: 'domcontentloaded' });
    console.log(`browserless ok -> ${target}`);
    console.log(`title: ${await page.title()}`);
  } finally {
    await browser.close(); // ends the remote session
  }
})().catch(err => {
  console.error(`browserless failed: ${err?.message || err}`);
  process.exit(1);
});