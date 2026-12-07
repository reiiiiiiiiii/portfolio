import { Ink } from '../components/Ink';
import { Perch } from '../components/Perch';
import { Print } from '../components/Print';
import { Role } from '../components/Role';
import { education } from '../content';
import { usePlace } from '../press/context';
import './Education.css';

// A small picture comes in from one edge; the degree sits on the other side, set like a
// role. The UTD logo says the school. Some visits a smaller picture still sits on top
// of the picture, beside the roles above.
export function Education() {
  return (
    <section className="school" id="education" {...usePlace('education')}>
      <Print spot="education" className="school-art" />
      <Perch above="education" />
      <Ink as="h2" className="head" text="Education" />
      <Role className="degree" {...education} />
    </section>
  );
}
