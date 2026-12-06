import { Ink } from '../components/Ink';
import { Print } from '../components/Print';
import { Role } from '../components/Role';
import { organizations } from '../content';
import { usePlace } from '../press/context';
import './Organizations.css';

// A small picture hangs off one edge; the roles sit on the other side, each under
// its club's logo.
export function Organizations() {
  return (
    <section className="exp" id="organizations" {...usePlace('organizations')}>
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
