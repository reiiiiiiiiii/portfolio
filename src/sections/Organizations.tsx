import { Ink } from '../components/Ink';
import { Print } from '../components/Print';
import { Role } from '../components/Role';
import { organizations } from '../content';
import './Organizations.css';

// A picture hangs off the right edge; the roles sit to its left, each under its
// club's logo.
export function Organizations() {
  return (
    <section className="exp" id="organizations">
      <Print spot="organizations" className="exp-art" />
      <Ink as="h2" className="wide" text="Organizations" />
      <div className="roles">
        {organizations.map((role) => (
          <Role key={role.logo} {...role} />
        ))}
      </div>
    </section>
  );
}
