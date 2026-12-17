(() => {
  'use strict';
  const sets = {
    upper: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ',
    lower: 'abcdefghijklmnopqrstuvwxyz',
    numbers: '0123456789',
    symbols: Array.from({ length: 94 }, (_, i) => String.fromCharCode(33 + i))
      .filter(c => !/[a-z0-9]/i.test(c)).join('')
  };
  const slider = document.querySelector('#length');
  const less = document.querySelector('#less');
  const more = document.querySelector('#more');
  const boxes = [...document.querySelectorAll('.groups input')];
  const result = document.querySelector('#password');
  const copy = document.querySelector('#copy');
  const message = document.querySelector('#message');
  let timer;

  function generate(groups, length) {
    const alphabet = groups.join('');
    // Discard the incomplete final bucket so each character has equal probability.
    const limit = 256 - (256 % alphabet.length);
    const bytes = new Uint8Array(length * 2);
    // Reject entire candidates missing a requested group. This keeps valid strings uniform.
    while (true) {
      let candidate = '';
      while (candidate.length < length) {
        crypto.getRandomValues(bytes);
        for (const byte of bytes) {
          if (byte < limit) candidate += alphabet[byte % alphabet.length];
          if (candidate.length === length) break;
        }
      }
      if (groups.every(group => [...candidate].some(c => group.includes(c)))) return candidate;
    }
  }

  function showStrength(groups, length) {
    // Conservative estimate: count just the strings beginning with one of each
    // selected group in any order, followed by unrestricted characters.
    const bits = (length - groups.length) * Math.log2(groups.join('').length)
      + groups.reduce((sum, group, i) => sum + Math.log2(group.length * (i + 1)), 0);
    const level = bits >= 100 ? 3 : bits >= 75 ? 2 : bits >= 50 ? 1 : 0;
    document.querySelector('#rating').textContent = ['weak', 'fair', 'strong', 'very strong'][level];
    document.querySelectorAll('.meter i').forEach((bar, i) => bar.classList.toggle('lit', i <= level));
  }

  function resetCopy() {
    clearTimeout(timer);
    copy.classList.remove('copied');
    copy.querySelector('span').textContent = 'copy password';
    message.textContent = '';
  }

  function refresh() {
    resetCopy();
    const length = slider.valueAsNumber;
    document.querySelector('#count').value = length;
    less.disabled = length <= Number(slider.min);
    more.disabled = length >= Number(slider.max);
    const groups = boxes.filter(box => box.checked).map(box => sets[box.value]);
    if (!groups.length || !window.crypto?.getRandomValues) {
      result.textContent = '';
      copy.disabled = true;
      message.textContent = groups.length ? 'secure randomness unavailable.' : 'select a character type.';
      return;
    }
    result.classList.toggle('compact', length > 26);
    result.textContent = generate(groups, length);
    result.scrollTop = 0;
    showStrength(groups, length);
    copy.disabled = false;
  }

  less.addEventListener('click', () => { slider.stepDown(); refresh(); });
  more.addEventListener('click', () => { slider.stepUp(); refresh(); });
  slider.addEventListener('input', refresh);
  document.querySelector('#refresh').addEventListener('click', refresh);
  boxes.forEach(box => box.addEventListener('change', () => {
    if (!boxes.some(item => item.checked)) {
      box.checked = true;
      message.textContent = 'keep at least one character type selected.';
      return;
    }
    refresh();
  }));

  copy.addEventListener('click', async () => {
    const value = result.textContent;
    resetCopy();
    try {
      await navigator.clipboard.writeText(value);
      if (result.textContent !== value) return;
      copy.classList.add('copied');
      copy.querySelector('span').textContent = 'password copied';
      timer = setTimeout(resetCopy, 2200);
    } catch {
      if (result.textContent !== value) return;
      const selection = window.getSelection();
      selection.selectAllChildren(result);
      message.textContent = 'clipboard unavailable. copy the selected password manually.';
    }
  });
  refresh();
})();
