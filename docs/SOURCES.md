# Sources and simplifications

## Sources by chapter

**The Sun and Parker Solar Probe**
- Closest approach about 6.1 million km above the surface at about 692,000 km/h: NASA and JHU APL, December 2024.
- Heat shield estimated at about 870 to 930 °C at closest approach: NASA, June 2025.
- Probe proportions approximate, from NASA/APL fact sheets and cleanroom photos: 2.3 m shield (11.4 cm thick, white ceramic face, carbon-composite body) on a carbon-tube truss; hexagonal body in insulation blankets; two water-cooled solar array wings; four radiators; Solar Probe Cup past the shield edge; four ~2 m FIELDS antennas; WISPR camera; high-gain dish; ~3.5 m magnetometer boom. Instrument placement is approximate. Orbit modelled as a fixed ellipse (no Venus flybys).
- Seven Venus gravity assists, the first on Oct 3, 2018, which cut Parker's speed by about 10%, and the last on Nov 6, 2024. Source: NASA, "Parker Solar Probe Changed the Game Before it Even Launched"; APL news release, Nov 8, 2024.

## Opening challenge ("get it into the Sun")
- Two-body Sun gravity only, velocity-Verlet integrator, units AU/day (`src/physics/sundive.js`, tested in `test/sundive.test.js`).
- Earth's orbital speed is about 29.8 km/s. Escaping the solar system from Earth's orbit takes about 12.3 km/s extra ((√2 − 1)·v), while reaching Parker's depth (~0.046 AU) takes about 24 km/s (v − √(2GMq/(1+q))).
- Simplifications: the probe starts on Earth's orbit without Earth's own gravity; planets don't pull on it; the Sun is drawn as big as Parker's closest distance so a hit is "as deep as Parker went".
- Shield temperature away from closest approach is scaled as 1/sqrt(distance), an equilibrium approximation.

**Earth and seismic waves**
- Surface, night-lights, ocean and cloud textures: from the three.js examples (github.com/mrdoob/three.js, examples/textures/planets), derived from NASA imagery.
- Dziewonski and Anderson (1981), Preliminary Reference Earth Model (PREM): seismic velocities.
- Large low-velocity provinces: Nature Communications Earth & Environment (2025), doi:10.1038/s43247-025-02700-8.

**Sun**
- Photon escape: about 170,000 years (Mitalas and Sills, 1992), as quoted by NASA.
- Coronal heating and Parker Solar Probe: Physics Today, April 2023, "Unveiling the mystery of solar-coronal heating".

**Dying stars**
- Sukhbold et al. (2016); Ertl et al. (2016), https://arxiv.org/abs/1503.07522: which massive stars explode.
- Remnant outcomes are not a simple function of mass: https://arxiv.org/abs/1712.00021

**Giant planets**
- Militzer et al. (2022), Juno gravity implies a dilute core out to ~63% of Jupiter’s radius, doi:10.3847/PSJ/ac7ec8.
- Wind depth ~3,000 km and molecular-to-metallic transition near ~100 GPa: https://arxiv.org/abs/2401.12166
- Diamond rain lab result: Kraus et al. (2017), Nature Astronomy; SLAC press release, 21 August 2017.

**Pillars of Creation**
- NASA/ESA/CSA Webb release, 19 October 2022: 6,500 light-years away, field about 8 light-years across.

**Stars**
- Stefan–Boltzmann law; blackbody color fit by Tanner Helland. Radii and temperatures are typical published values.

**Webb telescope**
- NASA mission facts. The model is built from primitives, not engineering drawings.

**Space debris**
- Johnson et al. (2001), "NASA’s new breakup model of EVOLVE 4.0", Advances in Space Research 28(9).
- Iridium 33 (560 kg) and Cosmos 2251 (950 kg) collision, 10 February 2009; ~2,200 fragments cataloged by 2012: https://arxiv.org/abs/2407.18197
- Exponential atmosphere: Vallado, table 8-4.
- J2 secular rates: Vallado, Fundamentals of Astrodynamics and Applications.
- Object counts: ESA Space Environment Statistics, October 2026.

**Rockets**
- Saturn V stage masses and specific impulse: Wikipedia “Saturn V” infobox. S-IVB gross mass approximate.

## Simplifications
- Seismic rays: PREM reduced to straight segments in thin layers. No reflections or diffraction.
- Star fates: single, non-rotating, roughly solar composition. Binaries change the picture a lot.
- Black hole: non-spinning. Light bending is integrated numerically; Doppler and redshift effects are omitted.
- Cutaways: crust thickness, the mantle blobs, planet colors and planet interiors are schematic. Jupiter’s layer depths are approximate and model-dependent.
- Sun oscillation and photon random walk are exaggerated cartoons.
- Breakup model: the small-fragment area-to-mass rule is used for all sizes, fragment sizes are capped at 1 m, and mass is not conserved. Orbits ignore the Moon and the Sun. Drag uses Vallado’s exponential atmosphere at average solar activity, a drag coefficient of 2.2, and acts only at perigee.
- Saturn V staging uses one averaged specific impulse for the first stage and ignores gravity and drag losses inside each stage’s burn.
- Pillars of Creation shapes are artistic.

## Ideas for later
- Real textures and models from https://science.nasa.gov/3d-resources/
- A solar-cycle switch for the atmosphere, which changes decay rates several-fold.
- A spinning (Kerr) black hole with Doppler beaming.

## Learn-more links (Parker parts menu)
Links only; no text or media copied. NASA mission and instrument pages, NASA's Parker 3D model page,
NASA Scientific Visualization Studio gallery, NASA CDAWeb data readme, Johns Hopkins APL paper model,
Johns Hopkins Hub (solar array cooling), UC Berkeley SSL (FIELDS). Full list in `src/scenes/parker.js`.
