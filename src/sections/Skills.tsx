import { Fade, Ink } from '../components/Ink';
import { Print } from '../components/Print';
import { skills } from '../content';
import { usePlace } from '../press/context';
import './Skills.css';

// A picture hangs off one side of the sheet; the rows of skills print on the other,
// each word in plates like the headings.
export function Skills() {
  return (
    <section className="skills" id="skills" {...usePlace('skills')}>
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
