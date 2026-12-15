# Supernovae and remnants

## Publication procedure

1. Identify the event and its remnant separately. Record when light reached Earth. Check the object, explosion mechanism, approximate distance and model epoch against the observatory and model records below. Never infer a compact object solely from the shape of its nebula.
2. Identify which component a file represents and what the telescope actually observed. Keep measurements, reconstructions, simulations and display colors distinct. Keep the source links, credits and limitations in the object record.
3. Check [NASA 3D Resources](https://science.nasa.gov/3d-resources/) and [Chandra image usage](https://chandra.harvard.edu/photo/image_use.html). Retain all contributing instrument credits. Keep the published observation available in its original framing.
4. Rebuild the geometry and preview with the commands below. Stop on a changed source checksum until the replacement has been reviewed. Record the coordinate conventions, sampling and omissions.
5. Test nonempty projected detail at three angles, preview and full asset counts, search aliases, navigation, full images and failure recovery. Inspect at desktop, portrait and landscape sizes. Check for seams, clipping, captions covering targets and a useful fallback with WebGL unavailable.
6. Run the unit and browser checks, review the generated files, commit and push. Verify the Pages workflow, public bytes and a full visit through a model and its observation.

## Evidence and geometry

| Destination | Geometry and limits | Telescope view |
| --- | --- | --- |
| [Cassiopeia A](https://science.nasa.gov/3d-resources/cassiopeia-a-supernova/) | NASA/CXC/MIT/T. DeLaney et al. [Multiwavelength reconstruction](https://chandra.harvard.edu/photo/2009/casa2/) using Doppler information. The extended streams are part of the archive geometry. The reconstruction predates Webb. | [Chandra, Webb, Hubble and Spitzer](https://chandra.harvard.edu/photo/2024/casa/) |
| [SN 1987A](https://science.nasa.gov/3d-resources/sn-1987a/) | S. Orlando’s model of the inner circumstellar ring and shocked debris as of 2017. Displayed at roughly 43° inclination. The central ejecta and outer rings are outside this file. See [ring geometry](https://ntrs.nasa.gov/citations/19950044713) and [Webb’s later view](https://science.nasa.gov/asset/webb/supernova-1987a-nircam-image/). | [Chandra, Hubble and ALMA](https://chandra.harvard.edu/photo/2017/sn1987a/) |
| [Crab Nebula](https://science.nasa.gov/3d-resources/crab-nebula/) | Chandra-informed representation of the wind nebula around the pulsar. The disk and jets occupy only part of the field in the five-observatory image. | [Crab composite](https://chandra.harvard.edu/photo/2017/crab/) |
| [Tycho](https://science.nasa.gov/3d-resources/tycho-supernova-remnant/) | Chandra-constrained Type Ia simulation. Each hemisphere has an ejecta layer and a forward shock. Both share the same transform. Match the section rims, remove flat print caps, rotate the second half 180° around y, preserve relative scale. The registration and viewing direction are approximate. | [Chandra and DSS](https://chandra.harvard.edu/photo/2011/tycho/) |
| [Veil Nebula](https://esahubble.org/images/potw2113a/) | Existing illustrative strands based on a patch of the Cygnus Loop. No measured 3D depth is implied. | ESA/Hubble and NASA, Z. Levay |

## Rebuild from the repository root

Use Node 24+ and a scratch directory outside the site. Save the seven URLs from [the input manifest](remnant-files.json) under the exact corresponding filenames. Save the Chandra files listed below in the same directory.

- [casa24.jpg](https://chandra.harvard.edu/photo/2024/casa/casa.jpg)
- [crab.jpg](https://chandra.harvard.edu/photo/2017/crab/crab_lg.jpg)
- [sn.jpg](https://chandra.harvard.edu/photo/2017/sn1987a/sn1987a_lg.jpg)
- [tycho.jpg](https://chandra.harvard.edu/photo/2011/tycho/tycho_lg.jpg)

```sh
npm install --prefix "$INPUT" draco3d@1.5.7 sharp@0.34.5
node scripts/remnant-samples.mjs "$INPUT"
node scripts/remnant-photos.mjs "$INPUT"
node scripts/update-policy.mjs
node --test tests/*.test.mjs
```

The conversion samples triangles by area with a fixed seed. XYZ are quantized to 11, 11 and 10 bits. Display axes are chosen for legibility and do not encode celestial north. A preview contains 1/16 of the samples. The full scene loads only when selected. Haze and color are illustrative emission functions fixed to the model. No procedural texture is a measured abundance map. The full composite opens separately with instrument credits.
