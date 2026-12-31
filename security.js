'use strict';
const {createHash} = require('node:crypto');
const fs = require('node:fs');
const policy = fs.readFileSync(require.resolve('./document-policy.txt'), 'utf8').trim().replace(/\s+/g, ' ');
let lastPage, lastPolicy;

// Compute hashes after the public Community configuration is injected.
// Browsers normalize line endings before checking inline scripts.
function documentPolicy(page) {
  if (page === lastPage) return lastPolicy;
  const hashes = Array.from(page.matchAll(/<script>([\s\S]*?)<\/script>/g), ([, source]) => {
    const digest = createHash('sha256').update(source.replace(/\r\n?/g, '\n')).digest('base64');
    return "'sha256-" + digest + "'";
  });
  if (!hashes.length) throw new Error('Expected inline BandClick scripts');
  lastPage = page;
  lastPolicy = "frame-ancestors 'none'; " + policy.replace('{scripts}', hashes.join(' '));
  return lastPolicy;
}

function protectResponse(res) {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'no-referrer');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Permissions-Policy', 'camera=(self), microphone=(self), geolocation=(), payment=(), usb=()');
}

module.exports = {documentPolicy, protectResponse};
