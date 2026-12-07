import { Ink } from '../components/Ink';
import { Print } from '../components/Print';
import { SiteLink } from '../components/SiteLink';
import { links, name } from '../content';
import { usePlace } from '../press/context';
import { RevealAtOnce } from '../reveal';
import './Hero.css';

// The first screen: a big picture, and on its bottom edge the name with the three
// links under it (the same three as the foot of the page). They sit on the edge of
// the screen, so they print as soon as any of them shows. The picture takes one
// side of the screen and the name the other (dealt every visit, press/context.ts).
export function Hero() {
  return (
    <header className="hero" id="top" {...usePlace('hero')}>
      <Print spot="hero" className="hero-art" />
      <RevealAtOnce value>
        <div className="sign">
          <Ink as="h1" className="name" text={name} />
          <nav className="hero-links" aria-label="Links">
            {links.map((link) => (
              <SiteLink key={link.label} {...link} colour />
            ))}
          </nav>
        </div>
      </RevealAtOnce>
    </header>
  );
}
