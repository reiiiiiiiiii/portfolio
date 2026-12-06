import { Ink } from '../components/Ink';
import { Print } from '../components/Print';
import { SiteLink } from '../components/SiteLink';
import { links, name } from '../content';
import { RevealAtOnce } from '../reveal';
import './Hero.css';

// The first screen: a big picture, and on its bottom edge the name with the three
// links under it (the same three as the foot of the page). They sit on the edge of
// the screen, so they print as soon as any of them shows.
export function Hero() {
  return (
    <header className="hero" id="top">
      <Print spot="hero" className="hero-art" />
      <RevealAtOnce value>
        <div className="sign">
          <Ink as="h1" className="name" text={name} />
          <nav className="hero-links" aria-label="Links">
            {links.map((link) => (
              <SiteLink key={link.label} {...link} />
            ))}
          </nav>
        </div>
      </RevealAtOnce>
    </header>
  );
}
