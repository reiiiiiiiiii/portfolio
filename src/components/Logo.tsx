import type { Brand, Mark } from '../content';
import { useReveal } from '../reveal';

const BRANDS: ReadonlySet<string> = new Set<Brand>(['aws', 'dfr', 'acm', 'utd']);

interface LogoProps {
  name: Brand | Mark;
  /** A mark in its owner's colours, like a brand (brands always are). */
  colour?: boolean;
}

/**
 * A logo printed like a word (styles/logo.css). Marks (mail, GitHub, LinkedIn) print
 * in the three inks unless asked for in colour; brands (AWS, the clubs, the school) in
 * their own colours. The inner <i> is the first plate. Each logo's file and size are
 * set in the stylesheet.
 */
export function Logo({ name, colour }: LogoProps) {
  const ref = useReveal();
  const brand = colour || BRANDS.has(name) ? ' brand' : '';
  return (
    <span ref={ref} className={`ink logo${brand} ${name}`} aria-hidden="true">
      <i />
    </span>
  );
}
