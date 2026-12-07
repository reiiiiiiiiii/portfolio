import { useEffect, useState } from 'react';
import { sections } from '../content';
import './SectionNav.css';

// A section is the current one once its heading has come this far up the screen.
const LINE = 0.4;

/**
 * The bar at the top of the screen, beside the paper button: one word per section, each
 * a plain link to that section's heading (the page scrolls there by itself,
 * styles/base.css). The last one passed is marked, so a section the bar does not name
 * counts with the one before it.
 */
export function SectionNav() {
  const [current, setCurrent] = useState<string | null>(null);

  useEffect(() => {
    const find = () => {
      const line = innerHeight * LINE;
      let now: string | null = null;
      for (const { id } of sections) {
        const top = document.getElementById(id)?.getBoundingClientRect().top;
        if (top !== undefined && top <= line) now = id;
      }
      setCurrent(now);
    };
    find();
    addEventListener('scroll', find, { passive: true });
    addEventListener('resize', find);
    return () => {
      removeEventListener('scroll', find);
      removeEventListener('resize', find);
    };
  }, []);

  return (
    <nav className="section-nav" aria-label="Sections">
      {sections.map(({ id, label }) => (
        <a key={id} href={`#${id}`} aria-current={id === current ? 'location' : undefined}>
          {label}
        </a>
      ))}
    </nav>
  );
}
