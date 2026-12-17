# How We Know

**Live site: https://vivekmaranganti.github.io/how-we-know/**

An interactive 3D trip through space, built with three.js. A guide robot, Jubo, takes you
from place to place, and each stop shows the real spacecraft that explored it.

```bash
npm install
npm run dev     # local site
npm test        # physics tests
```

## What's in it
- **Opening: get it into the Sun.** Jubo gives you a probe next to Earth and one job. Drag to
  push it. Aim straight at the Sun and it swings around and misses, because it is already
  moving sideways at 30 km/s with Earth. Cancelling that takes more push than leaving the
  solar system. Then: how did a real spacecraft do it?
- **The Sun, with Parker Solar Probe:** ride alongside the probe as it dives toward the Sun.
  The Sun is drawn at its true apparent size from the probe's position, so it swells as
  Parker closes in. Live readouts of distance, speed and heat-shield temperature come from a
  Kepler orbit model; the solar arrays fold back near the Sun and the shield glows. A
  to-scale orbit map shows the path against Mercury, Venus and Earth.

## The physics
Plain JavaScript in `src/physics/`, tested in `test/`:
- `kepler.js`: Kepler's equation and the vis-viva equation for Parker's orbit. Tests check the
  ~88-day period and NASA's reported ~692,000 km/h top speed.
- `seismic.js`, `orbits.js`, `breakup.js`, `drag.js`, `rocket.js`, `stars.js`, `remnants.js`:
  models behind earlier prototype chapters (see below).

## Earlier prototypes
Still reachable by URL while they're rebuilt in the new format: `#dying` (black hole
light bending), `#debris` (NASA Standard Breakup Model), `#rockets`, `#jwst`, `#giants`,
`#pillars`, `#stars`, `#planets`, `#waves`.

Sources and simplifications: [docs/SOURCES.md](docs/SOURCES.md).
