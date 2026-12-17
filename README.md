# How We Know

**Live site: https://vivekmaranganti.github.io/how-we-know/**

An interactive 3D guide to space. Every chapter answers three questions: what's
there, how we figured it out, and what we still don't know.

```bash
npm install
npm run dev     # local site
npm test        # physics tests
```

## Chapters
- **Earth**: cutaway and the two giant blobs at the base of the mantle.
- **Seismic waves**: rays traced through a PREM-like Earth. The shadow zone falls out of the math.
- **Sun**: cutaway, sunspots, helioseismology and the photon random walk.
- **Planets**: all eight, with interiors and a to-scale comparison.
- **Stars**: a true-scale ladder from Proxima Centauri to Betelgeuse, and a Stefan–Boltzmann star builder.
- **Dying stars**: what birth mass leads to, electron capture, supernova, neutron star and a light-bending black hole.
- **Giant planets**: dive into Jupiter's metallic hydrogen; diamond rain in Neptune.
- **Star nurseries**: the Pillars of Creation in visible and infrared light.
- **Webb telescope**: unfold it step by step, or take it apart.
- **Space debris**: the 2009 Iridium–Cosmos collision with the NASA Standard Breakup Model and J2 orbit drift.
- **Rockets**: Saturn V staging and the rocket equation.

Sources and simplifications are in [docs/SOURCES.md](docs/SOURCES.md).

## Layout
- `src/physics/`: plain JavaScript models with tests in `test/`.
- `src/scenes/`: one three.js scene per chapter, loaded on demand.
