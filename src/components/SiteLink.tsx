import type { LinkItem } from '../content';
import { Ink } from './Ink';
import { Logo } from './Logo';

/** One of the three links (hero and footer): its mark, then the printed word. */
export function SiteLink({ label, href, mark }: LinkItem) {
  return (
    <a className="link" href={href}>
      <Logo name={mark} />
      <Ink text={label} />
    </a>
  );
}
