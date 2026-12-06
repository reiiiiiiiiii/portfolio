import { Ink } from '../components/Ink';
import { Print } from '../components/Print';
import { Role } from '../components/Role';
import { experience } from '../content';
import { usePaperSwitch } from '../paper';
import { usePlace } from '../press/context';
import './Experience.css';

// The internship, set like a role under Organizations. The picture here is the light
// switch too: the button is pinned to its middle (data-spot).
export function Experience() {
  const switchPaper = usePaperSwitch();
  return (
    <section className="intern" id="experience" {...usePlace('orb')}>
      <Ink as="h2" className="wide" text="Experience" />
      <Print spot="orb" className="orb">
        <button
          className="switch"
          type="button"
          data-spot="0.5 0.5"
          aria-label="Switch between light and dark paper"
          onClick={switchPaper}
        />
      </Print>
      <Role className="copy" {...experience} />
    </section>
  );
}
