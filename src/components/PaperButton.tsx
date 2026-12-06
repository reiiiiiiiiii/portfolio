import { usePaperSwitch } from '../paper';
import './PaperButton.css';

/**
 * The light / dark paper button, pinned to the top left corner. It shows the paper it
 * switches to: a moon on light paper, a sun on dark paper (styles in PaperButton.css).
 * The orb under Experience still switches the paper too.
 */
export function PaperButton() {
  const switchPaper = usePaperSwitch();
  return (
    <button className="paper-button" type="button" aria-label="Switch between light and dark paper" onClick={switchPaper}>
      <svg className="moon" viewBox="0 0 24 24" aria-hidden="true">
        <path d="M20.5 14.6A8.5 8.5 0 0 1 9.4 3.5a8.5 8.5 0 1 0 11.1 11.1Z" />
      </svg>
      <svg className="sun" viewBox="0 0 24 24" aria-hidden="true">
        <circle cx="12" cy="12" r="4.6" />
        <path d="M12 1.8v2.6M12 19.6v2.6M1.8 12h2.6M19.6 12h2.6M4.8 4.8l1.8 1.8M17.4 17.4l1.8 1.8M4.8 19.2l1.8-1.8M17.4 6.6l1.8-1.8" />
      </svg>
    </button>
  );
}
