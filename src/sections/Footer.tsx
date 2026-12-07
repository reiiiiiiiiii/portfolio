import { Print } from '../components/Print';
import { SiteLink } from '../components/SiteLink';
import { links } from '../content';
import { usePlace } from '../press/context';
import './Footer.css';

// The foot of the sheet: a huge picture comes up from one bottom corner, the three
// links stand in a column in the other, clear of it, their marks in their owners'
// colours.
export function Footer() {
  return (
    <footer className="links" id="links" {...usePlace('links')}>
      <Print spot="links" className="links-art" />
      {links.map((link) => (
        <SiteLink key={link.label} {...link} colour />
      ))}
    </footer>
  );
}
