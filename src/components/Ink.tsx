import type { ReactNode } from 'react';
import { useReveal } from '../reveal';

interface InkProps {
  text: string;
  as?: 'span' | 'h1' | 'h2' | 'h3';
  className?: string;
  /** For a heading the bar at the top jumps to (components/SectionNav.tsx). */
  id?: string;
  'aria-hidden'?: boolean;
}

/**
 * A word printed as three overlapping ink plates: the element is the first plate,
 * ::before and ::after (copies of data-text) the other two (styles/ink.css). The
 * plates slide into register when it scrolls into view.
 */
export function Ink({ text, as: Tag = 'span', className, ...rest }: InkProps) {
  const ref = useReveal();
  return (
    <Tag ref={ref} className={className ? `ink ${className}` : 'ink'} data-text={text} {...rest}>
      {text}
    </Tag>
  );
}

interface FadeProps {
  as?: 'p' | 'dt';
  className?: string;
  children: ReactNode;
}

/** Small plain type that fades up into place when it scrolls into view. */
export function Fade({ as: Tag = 'p', className, children }: FadeProps) {
  const ref = useReveal();
  return (
    <Tag ref={ref} className={className ? `${className} fade` : 'fade'}>
      {children}
    </Tag>
  );
}
