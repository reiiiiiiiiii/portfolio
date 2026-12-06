import type { RoleItem } from '../content';
import { Fade, Ink } from './Ink';
import { Logo } from './Logo';

/**
 * A role, set the same way in Experience, Organizations and Education: the logo (it
 * says the company, club or school), the printed title, then dates and places.
 * A title of several lines is read out as one.
 */
export function Role({ logo, title, when, className }: RoleItem & { className?: string }) {
  return (
    <article className={className ? `role ${className}` : 'role'}>
      <Logo name={logo} />
      {typeof title === 'string' ? (
        <Ink as="h3" text={title} />
      ) : (
        <h3 aria-label={title.join(' ')}>
          {title.map((line) => (
            <Ink key={line} text={line} aria-hidden />
          ))}
        </h3>
      )}
      {when.map((line) => (
        <Fade key={line} className="when">
          {line}
        </Fade>
      ))}
    </article>
  );
}
