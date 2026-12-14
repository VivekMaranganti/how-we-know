// What a single, non-rotating star of roughly solar composition leaves behind.
// Boundaries are approximate. See docs/SOURCES.md.
export function fate(mass) {
  if (mass < 0.5) return { kind: 'white dwarf', note: 'Burns so slowly that none has died yet. The universe is too young.' };
  if (mass < 8) return { kind: 'white dwarf', note: 'Sheds its outer layers gently. The core is held up by electron degeneracy pressure.' };
  if (mass < 10) return { kind: 'uncertain', note: 'White dwarf or neutron star. Small differences decide it.' };
  if (mass < 18) return { kind: 'neutron star', note: 'The iron core collapses and the rebound, driven by neutrinos, blows the star apart.' };
  return { kind: 'uncertain', note: 'Neutron star or black hole. Models show "islands" where heavier stars explode and lighter ones don\'t.' };
}

export const schwarzschildKm = (solarMasses) => 2.953 * solarMasses;
