// Riso-print page. Pictures are printed by press.js; here we shuffle which picture
// goes in which spot, load fonts, switch text on (.on) when it scrolls into view so
// its ink plates slide into register, and change the paper between light and dark
// (the button over the orb).
import '@fontsource-variable/inter';
import '@fontsource/instrument-serif';
import './style.css';
import { pictureNames, startPress } from './press.js';

const root = document.documentElement;

// Without this class nothing is hidden, so the page still reads if the script fails.
root.classList.add('js');

// Text prints once it is a little way into the screen. The hero's name and links sit
// on the bottom edge of the first screen, so they print as soon as any of them shows.
const watch = (margin) =>
  new IntersectionObserver(
    (entries) => {
      for (const e of entries) e.target.classList.toggle('on', e.isIntersecting);
    },
    { rootMargin: margin },
  );
const seen = watch('0px 0px -12% 0px');
const seenAtOnce = watch('0px');
document.querySelectorAll('.ink, .fade').forEach((el) => (el.closest('.hero') ? seenAtOnce : seen).observe(el));

// ---------- Deal the pictures ----------
// Every visit the pictures in art/ are shuffled and dealt to the spots on the sheet,
// so no shape always sits in the same place. There are more pictures than spots:
// the ones left over sit this visit out. A spot's placement (style.css) stays with
// the spot; a picture's own correction (--art-zoom etc.) goes with the picture.
const spots = [...document.querySelectorAll('.print[data-art]')];
const deck = pictureNames();
for (let i = deck.length - 1; i > 0; i--) {
  const j = Math.floor(Math.random() * (i + 1));
  [deck[i], deck[j]] = [deck[j], deck[i]];
}
spots.forEach((el, i) => (el.dataset.art = deck[i % deck.length]));

const press = startPress();

// ---------- Light / dark paper ----------
// Everything un-prints (.reprint in style.css, press.cover = 0), the paper and inks
// are swapped while the sheet is bare, then everything prints again.
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const themeColor = document.querySelector('meta[name="theme-color"]');
let changing = false;

function setPaper(name) {
  root.dataset.theme = name;
  try {
    localStorage.setItem('spread-paper', name);
  } catch {
    // private mode: the choice just isn't remembered
  }
  themeColor.content = getComputedStyle(root).getPropertyValue('--paper').trim();
  press.retheme();
}

function switchPaper() {
  if (changing) return;
  const next = root.dataset.theme === 'dark' ? 'light' : 'dark';
  if (still) return setPaper(next);

  changing = true;
  root.classList.add('reprint');
  press.cover = 0;
  setTimeout(() => {
    setPaper(next);
    root.classList.remove('reprint');
    press.cover = 1;
    changing = false;
  }, 420);
}

document.querySelectorAll('.switch').forEach((button) => button.addEventListener('click', switchPaper));

themeColor.content = getComputedStyle(root).getPropertyValue('--paper').trim();
