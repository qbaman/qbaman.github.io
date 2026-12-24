const fs = require('node:fs');
const crypto = require('node:crypto');
const {execFileSync} = require('node:child_process');

function update(page, text) {
  const rescue = page === 'memories-rescue/index.html';
  const scripts = [...text.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)]
    .filter(([,attrs]) => !/\bsrc\s*=/i.test(attrs))
    .map(([, , code]) => "'sha256-" + crypto.createHash('sha256').update(code.replace(/\r\n?/g,'\n')).digest('base64') + "'");
  const policy = [
    "default-src 'none'", "base-uri 'none'", "form-action 'none'", "object-src 'none'",
    "script-src " + (rescue ? '' : "'self' ") + scripts.join(' '),
    rescue ? "style-src 'unsafe-inline'" : "style-src 'self' 'unsafe-inline'", "img-src 'self' data: blob:", "font-src 'self'",
    "media-src 'self' blob:", "manifest-src 'self'", rescue ? 'worker-src blob:' : "worker-src 'self'",
    rescue ? "connect-src 'none'" : "connect-src 'self'" + (page==='activity/index.html'?' https://api.github.com':'')
  ].map(x=>x.trim()).join('; ');
  const tags = '<meta name="referrer" content="no-referrer">\n<meta http-equiv="Content-Security-Policy" content="'+policy+'">';
  return text.replace(/<meta http-equiv="Content-Security-Policy"[^>]*>\n?/gi,'')
    .replace(/<meta name="referrer"[^>]*>\n?/gi,'')
    .replace(/(<meta charset="utf-8"[^>]*>\n?)/i, '$1'+tags+'\n');
}
function check(write=false) {
  const pages=execFileSync('git',['ls-files','-z','*.html'],{encoding:'utf8'}).split('\0').filter(Boolean);
  if (!pages.length) throw Error('No pages found');
  for(const page of pages){
    const before=fs.readFileSync(page,'utf8'), after=update(page,before);
    if(!after.includes('Content-Security-Policy') || after.indexOf('Content-Security-Policy')>after.indexOf('<script') && after.includes('<script'))throw Error(page+' needs an early policy');
    if(before!==after){
      if(!write)throw Error(page+' needs refreshed script hashes');
      fs.writeFileSync(page,after);
    }
  }
}
module.exports=check;
if(require.main===module)check(process.argv.includes('--write'));
