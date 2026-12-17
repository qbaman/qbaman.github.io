(function () {
  'use strict';
  document.body.insertAdjacentHTML('afterbegin', `
    <button class="sound-btn" id="soundBtn" type="button" aria-pressed="true" aria-label="Mute ambient sound">
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M11 5 6 9H3v6h3l5 4z"/>
        <path class="waves" d="M15.5 9.5a4 4 0 0 1 0 5M18 7a7.5 7.5 0 0 1 0 10"/>
        <line class="slash" x1="16" y1="9" x2="21" y2="15"/>
        <line class="slash" x1="21" y1="9" x2="16" y2="15"/>
      </svg>
    </button>
  `);
  var soundBtn = document.getElementById('soundBtn');
  // Tapping the speaker must never count as a reaction or a swipe.
  ['pointerdown', 'touchstart'].forEach(function (type) {
    soundBtn.addEventListener(type, function (event) { event.stopPropagation(); });
  });

  var audio = null;
  function buildAudio() {
    var Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return null;
    var ctx = new Ctx();
    var master = ctx.createGain(); master.gain.value = 0;
    var filter = ctx.createBiquadFilter();
    filter.type = 'lowpass'; filter.frequency.value = 480; filter.Q.value = 0.4;
    filter.connect(master); master.connect(ctx.destination);
    [[110, 0.02], [164.81, 0.013], [220, 0.009], [329.63, 0.004]].forEach(function (pair) {
      var osc = ctx.createOscillator(); osc.type = 'sine'; osc.frequency.value = pair[0];
      var g = ctx.createGain(); g.gain.value = pair[1];
      osc.connect(g); g.connect(filter); osc.start();
    });
    var lfo = ctx.createOscillator(); lfo.frequency.value = 0.06;
    var lfoGain = ctx.createGain(); lfoGain.gain.value = 150;
    lfo.connect(lfoGain); lfoGain.connect(filter.frequency); lfo.start();
    return { ctx: ctx, master: master };
  }
  // Sound is on by default and tries to autoplay. Browsers that block
  // audible autoplay hold it until the first tap, click or key press
  // anywhere on the page; the corner button mutes/unmutes.
  var soundOn = true;
  function updateButton() {
    soundBtn.setAttribute('aria-pressed', String(soundOn));
    soundBtn.setAttribute('aria-label', soundOn ? 'Mute ambient sound' : 'Unmute ambient sound');
  }
  function syncPreference() {
    try { soundOn = localStorage.getItem('qbaman-muted') !== 'true'; } catch (err) {}
    updateButton();
  }
  syncPreference();
  function fadeMaster(to, seconds) {
    var t = audio.ctx.currentTime;
    audio.master.gain.cancelScheduledValues(t);
    audio.master.gain.setValueAtTime(audio.master.gain.value, t);
    audio.master.gain.linearRampToValueAtTime(to, t + seconds);
  }
  function startSound() {
    if (!audio) audio = buildAudio();
    if (!audio) return;
    var resumed = audio.ctx.resume();
    if (resumed && resumed.then) {
      resumed.then(function () {
        if (soundOn && audio.ctx.state === 'running') fadeMaster(1, 1.6);
      });
    } else if (soundOn && audio.ctx.state === 'running') {
      fadeMaster(1, 1.6);
    }
  }
  function stopSound() {
    if (!audio) return;
    if (audio.ctx.state === 'running') fadeMaster(0, 0.5);
    setTimeout(function () {
      if (!soundOn && audio) audio.ctx.suspend();
    }, 600);
  }
  soundBtn.addEventListener('click', function () {
    soundOn = !soundOn;
    try { localStorage.setItem('qbaman-muted', String(!soundOn)); } catch (err) {}
    updateButton();
    if (soundOn) startSound(); else stopSound();
  });
  function unlockSound(e) {
    if (!soundOn) return;
    if (e.target && e.target.closest && e.target.closest('#soundBtn')) return;
    if (!audio || audio.ctx.state !== 'running') startSound();
  }
  document.addEventListener('pointerdown', unlockSound, { passive: true, capture: true });
  document.addEventListener('keydown', unlockSound);
  function refreshSound() {
    syncPreference();
    if (document.hidden || !soundOn) {
      if (audio) audio.ctx.suspend();
    } else {
      startSound();
    }
  }
  document.addEventListener('visibilitychange', refreshSound);
  window.addEventListener('pageshow', function (event) {
    if (event.persisted) refreshSound();
  });
  window.addEventListener('storage', function (event) {
    if (event.key === 'qbaman-muted') refreshSound();
  });
  // Autoplay attempt: skip it where the browser says audible autoplay
  // is disallowed, so there's no console warning — the first
  // interaction starts it instead.
  var autoplayPolicy = null;
  try {
    if (navigator.getAutoplayPolicy) autoplayPolicy = navigator.getAutoplayPolicy('audiocontext');
  } catch (err) { autoplayPolicy = null; }
  if (soundOn && !document.hidden && autoplayPolicy !== 'disallowed') startSound();
})();
