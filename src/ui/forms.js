import { gsap } from 'gsap';
import { FINISHES } from '../scene/finishes.js';

const NOTES = {
  graphite: 'Dark metal. Shows every highlight along the tank.',
  chalk: 'Cool off-white, easy to see at dusk.',
  copper: 'The motor ring colour, taken over the whole shell.',
  pine: 'Deep green that reads black until light hits it.',
};

// Finish swatches and the form's select are two views of the same choice.
export function setupFinish(onChange) {
  const row = document.getElementById('swatches');
  const note = document.getElementById('finish-note');
  const select = document.getElementById('f-finish');

  for (const [key, f] of Object.entries(FINISHES)) {
    const label = document.createElement('label');
    label.className = 'swatch';
    label.innerHTML = `<input type="radio" name="finish-swatch" value="${key}"><span style="--c:${f.chip}">${f.name}</span>`;
    row.append(label);
    select.append(new Option(f.name, key));
  }
  const choose = (key, instant) => {
    row.querySelector(`input[value="${key}"]`).checked = true;
    select.value = key;
    note.textContent = NOTES[key];
    onChange(key, instant);
  };
  row.addEventListener('change', (e) => choose(e.target.value));
  select.addEventListener('change', () => choose(select.value));
  choose('graphite', true);
}

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function setupForm(reduced) {
  const form = document.getElementById('form');
  const done = document.getElementById('done');
  const title = document.getElementById('done-title');
  const text = document.getElementById('done-text');
  const name = form.elements.namedItem('name');
  const email = form.elements.namedItem('email');
  const finish = form.elements.namedItem('finish');

  const rules = [
    [name, () => name.value.trim().length > 0],
    [email, () => EMAIL.test(email.value.trim())],
  ];
  const check = ([input, valid]) => {
    const ok = valid();
    input.setAttribute('aria-invalid', String(!ok));
    document.getElementById(input.getAttribute('aria-describedby')).hidden = ok;
    return ok;
  };
  rules.forEach((rule) => {
    // only correct people after a first attempt, then follow along as they fix it
    rule[0].addEventListener('input', () => rule[0].hasAttribute('aria-invalid') && check(rule));
  });

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const bad = rules.filter((r) => !check(r));
    if (bad.length) {
      bad[0][0].focus();
      return;
    }
    text.textContent = `${name.value.trim()}, your ${FINISHES[finish.value].name} TACET One is noted. This is a concept site, so nothing was sent or stored.`;
    title.textContent = `${FINISHES[finish.value].name} it is.`;
    form.hidden = true;
    done.hidden = false;
    done.focus({ preventScroll: true });
    if (!reduced) gsap.from(done.children, { y: 22, autoAlpha: 0, duration: 0.8, ease: 'expo.out', stagger: 0.07 });
  });
  document.getElementById('again').addEventListener('click', () => {
    done.hidden = true;
    form.hidden = false;
    name.focus({ preventScroll: true });
  });
}
