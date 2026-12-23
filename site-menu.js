(function () {
  // cursor glow, desktop only in practice (no hover on touch)
  var glow = document.getElementById('glow');
  var reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (!reduced) {
    var raf = null, x = 0, y = 0;
    document.addEventListener('pointermove', function (e) {
      if (e.pointerType === 'touch') return;
      x = e.clientX; y = e.clientY;
      document.body.classList.add('pointer');
      if (!raf) {
        raf = requestAnimationFrame(function () {
          glow.style.left = x + 'px';
          glow.style.top = y + 'px';
          raf = null;
        });
      }
    }, { passive: true });
  }

  // site menu overlay
  var menuBtn = document.getElementById('menuBtn');
  var menuOverlay = document.getElementById('menuOverlay');
  var menuBackdrop = document.getElementById('menuBackdrop');
  var menuPanel = document.getElementById('menuPanel');
  var more = menuPanel.querySelector('.more-pages');
  var summary = more.querySelector('summary');
  [['/tools/','tools'],['/activity/','activity'],['/arcade/','arcade profile']].forEach(function(item){var link=document.createElement('a');link.href=item[0];link.textContent=item[1];more.appendChild(link);});
  more.addEventListener('toggle', function () {
    if (more.open) more.scrollIntoView({ block: 'nearest' });
  });
  var menuOpen = false;
  var menuCloseTimer = null;

  function setMenu(open, returnFocus) {
    menuOpen = open;
    menuBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
    menuBtn.setAttribute('aria-label', open ? 'close menu' : 'menu');
    document.body.classList.toggle('menu-open', open);
    if (menuCloseTimer) {
      clearTimeout(menuCloseTimer);
      menuCloseTimer = null;
    }
    if (open) {
      more.open = false;
      menuOverlay.hidden = false;
      requestAnimationFrame(function () {
        requestAnimationFrame(function () {
          menuOverlay.classList.add('open');
        });
      });
      menuPanel.querySelector('a').focus({ preventScroll: true });
    } else {
      menuOverlay.classList.remove('open');
      menuCloseTimer = setTimeout(function () {
        menuOverlay.hidden = true;
        menuCloseTimer = null;
      }, reduced ? 0 : 550);
      if (returnFocus) menuBtn.focus();
    }
  }

  menuBtn.addEventListener('click', function () {
    setMenu(!menuOpen, false);
  });
  menuBackdrop.addEventListener('click', function () {
    setMenu(false, true);
  });
  // tapping the panel away from a link or button also closes it
  menuPanel.addEventListener('click', function (e) {
    if (!e.target.closest('a, button, summary, .menu-soon')) setMenu(false, true);
  });
  document.addEventListener('keydown', function (e) {
    if (!menuOpen) return;
    if (e.key === 'Escape') {
      e.preventDefault();
      if (more.open) {
        more.open = false;
        summary.focus();
      } else setMenu(false, true);
    } else if (e.key === 'Tab') {
      var focusables = [menuBtn].concat(
        Array.prototype.slice.call(menuPanel.querySelectorAll('a[href],summary'))
      ).filter(function (el) { return el.getClientRects().length; });
      var first = focusables[0];
      var last = focusables[focusables.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    }
  });
})();
