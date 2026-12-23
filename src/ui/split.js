import { gsap } from 'gsap';

// Splits a heading into masked letters. Screen readers get the plain sentence.
export function split(el) {
  const text = el.textContent.trim();
  el.setAttribute('aria-label', text);
  el.textContent = '';
  const letters = [];
  const words = text.split(/\s+/);
  words.forEach((word, i) => {
    const w = document.createElement('span');
    w.className = 'w';
    w.setAttribute('aria-hidden', 'true');
    for (const ch of word) {
      const m = document.createElement('span');
      m.className = 'm';
      const l = document.createElement('i');
      l.textContent = ch;
      m.append(l);
      w.append(m);
      letters.push(l);
    }
    el.append(w);
    if (i < words.length - 1) el.append(' ');
  });
  return letters;
}

export function lettersIn(letters, dir = 1, reduced = false, delay = 0) {
  gsap.killTweensOf(letters);
  if (reduced) return gsap.set(letters, { yPercent: 0 });
  return gsap.fromTo(
    letters,
    { yPercent: 118 * dir },
    { yPercent: 0, duration: 0.95, ease: 'expo.out', delay, stagger: { amount: 0.26 } },
  );
}

export function lettersOut(letters, dir = 1, reduced = false) {
  gsap.killTweensOf(letters);
  if (reduced) return gsap.set(letters, { yPercent: 118 });
  return gsap.to(letters, { yPercent: -118 * dir, duration: 0.5, ease: 'power3.in', stagger: { amount: 0.12 } });
}
