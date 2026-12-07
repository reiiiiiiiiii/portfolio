import { Fade, Ink } from '../components/Ink';
import { Perch } from '../components/Perch';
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
    <section className="projects">
      <h2 className="marquee" id="projects" aria-label="Projects">
        <span className="track" aria-hidden="true">
          {Array.from({ length: RUN }, (_, i) => (
            <Ink key={i} text="Projects" />
          ))}
        </span>
      </h2>
      {/* A small picture that sits on top of the second project's (Projects.css). */}
      <Perch above="project-2" />
      {projects.map((project, i) => (
        <Project key={project.name} {...project} {...PLACES[i]} />
      ))}
    </section>
  );
}

// A picture off one edge and, touching it, the name and what it is built with. A
// project with a link is the link, opened in a new tab.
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
    <a className={`project ${className}`} href={href} target="_blank" rel="noreferrer" {...place}>
      {body}
    </a>
  ) : (
    <article className={`project ${className}`} {...place}>
      {body}
    </article>
  );
}
