import { buildEarth } from './scenes/earth.js';
import { buildWaves } from './scenes/waves.js';
import { buildSun } from './scenes/sun.js';
import { buildPlanets } from './scenes/planets.js';
import { buildDying } from './scenes/dying.js';
import { buildJwst } from './scenes/jwst.js';

export const CHAPTERS = [
  { id: 'earth', name: 'Earth', title: 'Inside the Earth', build: buildEarth, camera: [1.7, 1.1, 2.9],
    what: 'A thin crust, a rocky mantle, a liquid metal outer core and a solid metal inner core.',
    how: 'The deepest borehole goes about 12 km, under 0.2% of the way down. The rest comes from earthquake waves, plus gravity, meteorites and high-pressure experiments.',
    unknown: 'What the two giant slow regions at the bottom of the mantle are made of, and where they came from.' },
  { id: 'waves', name: 'Seismic waves', title: 'X-raying a planet with earthquakes', build: buildWaves, camera: [0, 0, 3],
    what: 'Every large quake sends waves through the whole planet, and stations worldwide time their arrival.',
    how: 'Arrival times show how fast the waves traveled at each depth. Sudden changes in speed mark boundaries.',
    unknown: 'Fine structure deep down. Quakes and stations are unevenly placed, so parts of the interior are barely sampled.' },
  { id: 'sun', name: 'Sun', title: 'Inside the Sun', build: buildSun, camera: [1.7, 1.1, 2.9],
    what: 'A fusion core, a zone where energy moves as light, a churning outer zone and a thin visible surface.',
    how: 'Helioseismology (reading the Sun’s vibrations), neutrinos straight from the core, and spectra of its light.',
    unknown: 'Why the corona, the thin outer atmosphere, is over a million degrees when the surface below is about 5,500 °C. Magnetic waves and many tiny flares are the leading suspects.' },
  { id: 'planets', name: 'Planets', title: 'The eight planets', build: buildPlanets,
    what: 'Four small rocky worlds, two gas giants and two ice giants. Colors and interiors here are illustrative.',
    how: 'Spacecraft measure gravity and magnetic fields up close. Mars also has seismic data from InSight.',
    unknown: 'Each planet has its own open question. Pick one.' },
  { id: 'dying', name: 'Dying stars', title: 'How stars die', build: buildDying,
    what: 'A star’s birth mass mostly decides whether it leaves a white dwarf, a neutron star or a black hole.',
    how: 'Supernovae caught in the act, pulsar timing, gravitational waves and computer models of stellar interiors.',
    unknown: 'Exactly which massive stars explode and which collapse quietly into black holes.' },
  { id: 'jwst', name: 'Webb telescope', title: 'James Webb Space Telescope', build: buildJwst, camera: [3.4, 1.7, 4.8],
    what: 'A 6.5 m infrared telescope with a sunshield the size of a tennis court, launched in December 2021.',
    how: 'Infrared passes through dust, and light from very distant galaxies arrives stretched into infrared.',
    unknown: 'Why some very early galaxies look brighter and more developed than expected.' },
];
