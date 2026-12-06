import { Fade, Ink } from '../components/Ink';
import { Print } from '../components/Print';
import { skills } from '../content';
import './Skills.css';

// A picture hangs off the right of the sheet; the rows of skills print to its left,
// each word in plates like the headings.
export function Skills() {
  return (
    <section className="skills" id="skills">
      <Print spot="skills" className="skills-art" />
      <Ink as="h2" className="head" text="Skills" />
      <dl className="rows">
        {skills.map((row) => (
          <div className="row" key={row.group}>
            <Fade as="dt">{row.group}</Fade>
            <dd>
              {row.items.map((skill) => (
                <Ink key={skill} text={skill} />
              ))}
            </dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
