import type { Brand, Mark } from '../content';
import { useReveal } from '../reveal';

const BRANDS: ReadonlySet<string> = new Set<Brand>(['aws', 'dfr', 'acm', 'utd']);

/**
 * A logo printed like a word (styles/logo.css). Marks (mail, GitHub, LinkedIn) print
 * in the three inks; brands (AWS, the clubs, the school) in their own colours. The
 * inner <i> is the first plate. Each logo's file and size are set in the stylesheet.
 */
export function Logo({ name }: { name: Brand | Mark }) {
  const ref = useReveal();
  const brand = BRANDS.has(name) ? ' brand' : '';
  return (
    <span ref={ref} className={`ink logo${brand} ${name}`} aria-hidden="true">
      <i />
    </span>
  );
}
