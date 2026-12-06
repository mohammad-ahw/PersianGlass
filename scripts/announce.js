#!/usr/bin/env node
'use strict';

// Publishes one manual announcement to every running widget.
//   npm run announce -- "متن اعلان"
//   npm run announce -- --pulse "متن اعلان با پالس تمام‌صفحه"
//   npm run announce -- --flight          (اعلان پرواز: پالس شیری + انیمیشن هواپیما)
const { TOPIC, publishAnnouncement } = require('../src/broadcast');

const args = process.argv.slice(2);
const flight = args.includes('--flight');
const pulse = args.includes('--pulse');
const text = args.filter(arg => arg !== '--pulse' && arg !== '--flight').join(' ').trim();

if (!text && !flight) {
  console.error('usage: npm run announce -- [--pulse|--flight] "متن اعلان"');
  process.exit(1);
}

publishAnnouncement(flight
  ? { flight: true, color: '#f6f9ff', title: text || 'هواپیما آماده‌ی پرواز است!', body: text }
  : { body: text, pulse })
  .then(json => console.log(`sent ${json.id} (pulse=${pulse}, flight=${flight}) on ${TOPIC}`))
  .catch(err => {
    console.error(err?.message || err);
    process.exit(1);
  });
