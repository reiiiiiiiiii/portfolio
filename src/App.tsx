import { useEffect } from 'react';
import { Far } from './components/Far';
import { PaperButton } from './components/PaperButton';
import { SectionNav } from './components/SectionNav';
import { syncThemeColor } from './paper';
import { PressProvider } from './press/PressProvider';
// Sections in page order: their stylesheets load in this order (see styles/base.css).
import { Hero } from './sections/Hero';
import { Experience } from './sections/Experience';
import { Organizations } from './sections/Organizations';
import { Education } from './sections/Education';
import { Projects } from './sections/Projects';
import { Skills } from './sections/Skills';
import { Footer } from './sections/Footer';

// One printed sheet. Pictures bleed off the edges and overprint the type.
//   <Ink>   text printed as overlapping colour plates (styles/ink.css)
//   <Print> a window onto a picture from art/, halftoned and printed plate by plate
//           by the press (src/press); where the picture sits in it is set in the
//           section's stylesheet
//   <Far>   one huge pale ribbon a long way behind it all (src/press/far.ts)
// Which picture goes in which <Print> is dealt at random on every visit
// (press/context.ts). Everything the sheet says is in content.ts.
export function App() {
  useEffect(syncThemeColor, []);

  return (
    <PressProvider>
      <Far />
      <PaperButton />
      <SectionNav />
      <Hero />
      <main>
        <Experience />
        <Organizations />
        <Education />
        <Projects />
        <Skills />
      </main>
      <Footer />
    </PressProvider>
  );
}
