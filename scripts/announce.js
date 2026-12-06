#!/usr/bin/env node
'use strict';

// Publishes one manual announcement to every running widget.
//   npm run announce -- "متن اعلان"
//   npm run announce -- --pulse "متن اعلان با پالس تمام‌صفحه"
const { TOPIC } = require('../src/broadcast');

const args = process.argv.slice(2);
const pulse = args.includes('--pulse');
const text = args.filter(arg => arg !== '--pulse').join(' ').trim();

if (!text) {
  console.error('usage: npm run announce -- [--pulse] "متن اعلان"');
  process.exit(1);
}

fetch(`https://ntfy.sh/${TOPIC}`, {
  method: 'POST',
  headers: { 'Content-Type': 'text/plain; charset=utf-8' },
  body: JSON.stringify({ body: text, pulse }),
})
  .then(res => res.json())
  .then(json => console.log(`sent ${json.id} (pulse=${pulse})`))
  .catch(err => {
    console.error(err?.message || err);
    process.exit(1);
  });
