import type { LinkItem } from '../content';
import { Ink } from './Ink';
import { Logo } from './Logo';

interface SiteLinkProps extends LinkItem {
  /** The mark in its owner's colours instead of the three inks (styles/logo.css). */
  colour?: boolean;
}

/**
 * One of the three links (hero and footer): its mark, then the printed word. A web page
 * opens in a new tab; the mail link stays, as it opens the mail program, not a page.
 */
export function SiteLink({ label, href, mark, colour }: SiteLinkProps) {
  const page = href.startsWith('http');
  return (
    <a className="link" href={href} target={page ? '_blank' : undefined} rel={page ? 'noreferrer' : undefined}>
      <Logo name={mark} colour={colour} />
      <Ink text={label} />
    </a>
  );
}
