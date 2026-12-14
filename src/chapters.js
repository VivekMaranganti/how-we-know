import { buildEarth } from './scenes/earth.js';
import { buildWaves } from './scenes/waves.js';

export const CHAPTERS = [
  { id: 'earth', name: 'Earth', title: 'Inside the Earth', build: buildEarth, camera: [1.7, 1.1, 2.9],
    what: 'A thin crust, a rocky mantle, a liquid metal outer core and a solid metal inner core.',
    how: 'The deepest borehole goes about 12 km, under 0.2% of the way down. The rest comes from earthquake waves, plus gravity, meteorites and high-pressure experiments.',
    unknown: 'What the two giant slow regions at the bottom of the mantle are made of, and where they came from.' },
  { id: 'waves', name: 'Seismic waves', title: 'X-raying a planet with earthquakes', build: buildWaves, camera: [0, 0, 3],
    what: 'Every large quake sends waves through the whole planet, and stations worldwide time their arrival.',
    how: 'Arrival times show how fast the waves traveled at each depth. Sudden changes in speed mark boundaries.',
    unknown: 'Fine structure deep down. Quakes and stations are unevenly placed, so parts of the interior are barely sampled.' },
];
