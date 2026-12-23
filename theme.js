// Set the palette synchronously in the head, before any page content paints.
(() => {
  const key = 'qbaman-theme'
  const root = document.documentElement
  const system = matchMedia('(prefers-color-scheme: light)')
  let choice
  function apply() {
    const light = choice === 'light' || (choice !== 'dark' && system.matches)
    root.dataset.theme = light ? 'light' : 'dark'
    root.style.colorScheme = root.dataset.theme
    document.querySelector('meta[name="theme-color"]').content = light ? '#ffffff' : '#000000'
    const button = document.getElementById('themeBtn')
    if (button) {
      button.title = light ? 'Switch to dark mode' : 'Switch to light mode'
      button.setAttribute('aria-label', button.title)
    }
  }
  function sync() {
    try { choice = localStorage.getItem(key) } catch {}
    apply()
  }
  sync()
  system.addEventListener('change', apply)
  addEventListener('pageshow', sync)
  addEventListener('storage', event => {
    if (event.key === key || event.key === null) sync()
  })
  document.addEventListener('DOMContentLoaded', () => {
    const button = document.getElementById('themeBtn')
    if (!button) return
    apply()
    for (const type of ['pointerdown','touchstart']) {
      button.addEventListener(type, event => event.stopPropagation())
    }
    button.addEventListener('click', () => {
      choice = root.dataset.theme === 'dark' ? 'light' : 'dark'
      try { localStorage.setItem(key, choice) } catch {}
      apply()
    })
  })
})()

// Installable site shell, without requiring a network connection for cached games.
if ('serviceWorker' in navigator && (location.protocol==='https:' || location.hostname==='localhost')) {
  addEventListener('load',()=>navigator.serviceWorker.register('/sw.js').catch(()=>{}));
}
if (!document.querySelector('link[rel="manifest"]')) {
  const manifest=document.createElement('link');manifest.rel='manifest';manifest.href='/manifest.webmanifest';document.head.append(manifest);
  const icon=document.createElement('link');icon.rel='apple-touch-icon';icon.href='/assets/icons/icon-192.png';document.head.append(icon);
}
let installPrompt;
addEventListener('beforeinstallprompt',e=>{e.preventDefault();installPrompt=e;const b=document.getElementById('installSite');if(b)b.hidden=false});
addEventListener('DOMContentLoaded',()=>{const b=document.getElementById('installSite');if(!b)return;b.addEventListener('click',async()=>{if(installPrompt){await installPrompt.prompt();installPrompt=null;b.hidden=true}})});
