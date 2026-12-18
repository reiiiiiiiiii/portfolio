import { config } from './config';

// The settings (config.ts) that the stylesheets use, handed to them as variables. The
// rest is read where it is used, in src/press. 760px is the width every stylesheet
// changes to its narrow layout at.
const { background, pictures, motion, grain } = config;

// Dots closer together than this only cost time: they merge into a flat tint.
const dots = (px: number) => `${Math.max(2, px)}px`;

const style = document.createElement('style');
style.textContent = `
:root {
  --cell: ${dots(pictures.dotSize.desktop)};
  --grain: ${grain.light};
  --far-strength: ${background.opacity.light}%;
  --far-cell: ${dots(background.dotSize.desktop)};
  --far-size: ${Math.max(20, background.width.desktop)};
  --projects-line: ${motion.projectsLine}s;
}
:root[data-theme='dark'] {
  --grain: ${grain.dark};
  --far-strength: ${background.opacity.dark}%;
}
@media (max-width: 760px) {
  :root {
    --cell: ${dots(pictures.dotSize.phone)};
    --far-cell: ${dots(background.dotSize.phone)};
    --far-size: ${Math.max(20, background.width.phone)};
  }
}`;
document.head.append(style);
