export const T_SUN = 5772; // K

/** Luminosity in Suns from radius (Suns) and surface temperature (K): Stefan–Boltzmann law. */
export const luminosity = (radius, temperature) => radius * radius * (temperature / T_SUN) ** 4;

/** Approximate color of a blackbody at temperature T (K), as [r, g, b] in 0..1. Fit by Tanner Helland. */
export function blackbody(T) {
  const t = T / 100;
  const r = t <= 66 ? 255 : 329.698727446 * (t - 60) ** -0.1332047592;
  const g = t <= 66 ? 99.4708025861 * Math.log(t) - 161.1195681661 : 288.1221695283 * (t - 60) ** -0.0755148492;
  const b = t >= 66 ? 255 : t <= 19 ? 0 : 138.5177312231 * Math.log(t - 10) - 305.0447927307;
  return [r, g, b].map((x) => Math.min(255, Math.max(0, x)) / 255);
}

// Radius in Suns, temperature in K. Values are typical published estimates; Betelgeuse's radius is uncertain.
export const STARS = [
  { name: 'Proxima Centauri', radius: 0.154, temp: 3042, text: 'The closest star to the Sun, 4.2 light-years away. A red dwarf: small, cool and dim, but it will burn for trillions of years. It has a planet in its habitable zone.' },
  { name: 'Sun', radius: 1, temp: 5772, text: 'A middle-aged yellow dwarf, about 4.6 billion years old, roughly halfway through its life.' },
  { name: 'Sirius A', radius: 1.71, temp: 9940, text: 'The brightest star in our night sky, 8.6 light-years away. Its faint companion, Sirius B, is a white dwarf about the size of Earth.' },
  { name: 'Rigel', radius: 79, temp: 12100, text: 'A blue supergiant in Orion, several hundred light-years away. Stars this massive burn through their fuel in millions of years, not billions.' },
  { name: 'Betelgeuse', radius: 700, temp: 3600, text: 'A red supergiant in Orion’s shoulder, roughly 500 to 700 light-years away. Put in the Sun’s place, it would reach past the orbit of Mars. In 2019–2020 it dimmed dramatically after throwing off a cloud of dust. In 1920 it became the first star beyond the Sun to have its size measured, with an interferometer at Mount Wilson.' },
];
