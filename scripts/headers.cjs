const fs = require('node:fs')
const {protectResponse} = require('../security')
module.exports = function headers() {
  const lines = ['/*']
  protectResponse({setHeader(name,value){lines.push('  '+name+': '+value)}})
  const policy = fs.readFileSync('document-policy.txt','utf8').trim().replace(/\s+/g,' ').replace('{scripts}','')
  lines.push('/',"  Content-Security-Policy: frame-ancestors 'none'; "+policy,
    '  Cache-Control: no-cache',
    '/ocr/worker.min.js', "  Content-Security-Policy: script-src 'self' 'wasm-unsafe-eval'; connect-src 'self'",
    '/assets/*','  Cache-Control: public, max-age=31536000, immutable',
    '/index.html','  Cache-Control: no-cache')
  return lines.join('\n')+'\n'
}
