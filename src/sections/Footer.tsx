import { Print } from '../components/Print';
import { SiteLink } from '../components/SiteLink';
import { links } from '../content';
import { usePlace } from '../press/context';
import './Footer.css';

// The three links across the foot of the sheet, printed over a huge picture: the only
// picture that lies under the type.
export function Footer() {
  return (
    <footer className="links" id="links" {...usePlace('links')}>
      <Print spot="links" className="links-art" />
      {links.map((link) => (
        <SiteLink key={link.label} {...link} />
      ))}
    </footer>
  );
}
