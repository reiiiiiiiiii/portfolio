import { Ink } from '../components/Ink';
import { Print } from '../components/Print';
import { Role } from '../components/Role';
import { education } from '../content';
import './Education.css';

// A picture comes in from the left edge; the degree sits to its right, set like a
// role. The UTD logo says the school.
export function Education() {
  return (
    <section className="school" id="education">
      <Print spot="education" className="school-art" />
      <Ink as="h2" className="head" text="Education" />
      <Role className="degree" {...education} />
    </section>
  );
}
