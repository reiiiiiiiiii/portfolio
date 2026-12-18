// ------------------------------------------------------------------
//  Settings. Change a number, save, and the page reloads with it
//  (while `npm run dev` is running).
//
//  Not here: the words are in content.ts, and the paper and ink
//  colours are at the top of styles/base.css.
// ------------------------------------------------------------------

export const config = {
  // The long pale ribbon behind everything.
  background: {
    show: true,
    // How strong it is, in percent: 0 = gone, 100 = full ink. Words lie on top of it,
    // so above 30 or so they get harder to read.
    opacity: { light: 10, dark: 15 },
    // Space between its dots, in px. Smaller than the pictures' dots = looks further away.
    dotSize: { desktop: 5.5, phone: 3.2 },
    // How wide its curls swing, in percent of the screen's width.
    width: { desktop: 85, phone: 125 },
    // How stretched out each curl is: higher = longer, calmer curls and fewer of them.
    curlLength: 1.5,
    // How much it moves when you scroll: 0 = stands still, 1 = moves with the page.
    scrollSpeed: 0.3,
    // How strong the inside of a curl is next to the outside: 1 = the same, 0 = invisible.
    inside: 0.75,
    // How far it floats about by itself, in px.
    drift: 9,
  },

  // The big printed pictures.
  pictures: {
    // Space between the printed dots, in px: higher = chunkier, lower = more detail.
    dotSize: { desktop: 6, phone: 4.5 },
    // Size of every picture: 1 = as laid out, 1.1 = 10% bigger. Much above 1 and they
    // start to cover words.
    size: 1,
    // How far apart the three ink colours are printed: 0 = exactly on top of each
    // other, 1 = as designed, 2 = twice as far.
    inkOffset: 1,
    // How much further they spread under the mouse: 0 = not at all.
    hoverSpread: 1,
    // How far the colours of a one-colour picture stray from that colour, in degrees:
    // 0 = not at all, 180 = all the way round the rainbow.
    hueRange: 70,
  },

  // Movement while nobody touches anything.
  motion: {
    // Speed of all of it, background too: 0 = frozen, 1 = as designed, 2 = twice as fast.
    speed: 1,
    // How far pictures swing from side to side.
    swing: 1.1,
    // How far pictures float about, in percent of their size.
    float: 0.8,
    // How much pictures slowly swell and shrink, in percent of their size.
    swell: 1.2,
    // How far the ink colours wander by themselves, on pictures and words.
    inkWander: 1.4,
    // Seconds the running "Projects" line takes to come round: higher = slower.
    projectsLine: 70,
  },

  // Paper grain over the whole page: 0 = none, 1 = heavy.
  grain: { light: 0.5, dark: 0.2 },

  // 'random' = pictures and sides are shuffled on every visit. Any whole number = always
  // the same shuffle, so you can compare settings; another number is another shuffle.
  // Set it back to 'random' when you are done.
  layout: 'random' as 'random' | number,
};
