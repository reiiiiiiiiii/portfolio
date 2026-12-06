import { Fade, Ink } from '../components/Ink';
import { Print } from '../components/Print';
import { projects, type ProjectItem } from '../content';
import { usePlace } from '../press/context';
import './Projects.css';

// Placement for each project, in order (Projects.css): a third project needs a spot
// here, in press/context.ts and in the stylesheet.
const PLACES = [
  { className: 'p-first', spot: 'project-1' },
  { className: 'p-second', spot: 'project-2' },
] as const;
type Place = (typeof PLACES)[number];

// The word runs across the sheet without stopping; the copies are for looks only.
const RUN = 8;

export function Projects() {
  return (
    <section className="projects" id="projects">
      <h2 className="marquee" aria-label="Projects">
        <span className="track" aria-hidden="true">
          {Array.from({ length: RUN }, (_, i) => (
            <Ink key={i} text="Projects" />
          ))}
        </span>
      </h2>
      {/* A small extra picture on the edge the first project leaves bare (Projects.css). */}
      <Print spot="aside" className="aside" />
      {projects.map((project, i) => (
        <Project key={project.name} {...project} {...PLACES[i]} />
      ))}
    </section>
  );
}

// A picture off one edge and, touching it, the name and what it is built with. A
// project with a link is the link.
function Project({ name, stack, href, className, spot }: ProjectItem & Place) {
  const place = usePlace(spot);
  const body = (
    <>
      <Print spot={spot} />
      <div className="copy">
        <Ink as="h3" text={name} />
        <Fade className="stack">{stack}</Fade>
      </div>
    </>
  );
  return href ? (
    <a className={`project ${className}`} href={href} {...place}>
      {body}
    </a>
  ) : (
    <article className={`project ${className}`} {...place}>
      {body}
    </article>
  );
}
