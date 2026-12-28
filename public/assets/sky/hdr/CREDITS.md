# HDR skyboxes

1k equirectangular HDRIs from [Poly Haven](https://polyhaven.com), released
under [CC0](https://polyhaven.com/license) (public domain). Credit isn't
required, but here it is:

| File | HDRI | Author |
|---|---|---|
| `neon_photostudio_1k.hdr` | [Neon Photostudio](https://polyhaven.com/a/neon_photostudio) | Sergej Majboroda |
| `studio_small_09_1k.hdr` | [Studio Small 09](https://polyhaven.com/a/studio_small_09) | Sergej Majboroda |
| `venice_sunset_1k.hdr` | [Venice Sunset](https://polyhaven.com/a/venice_sunset) | Greg Zaal |
| `kloppenheim_06_puresky_1k.hdr` | [Kloppenheim 06 (Pure Sky)](https://polyhaven.com/a/kloppenheim_06_puresky) | Greg Zaal, Jarod Guest |
| `belfast_sunset_puresky_1k.hdr` | [Belfast Sunset (Pure Sky)](https://polyhaven.com/a/belfast_sunset_puresky) | Greg Zaal, Dimitrios Savva, Jarod Guest |
| `industrial_sunset_puresky_1k.hdr` | [Industrial Sunset (Pure Sky)](https://polyhaven.com/a/industrial_sunset_puresky) | Jarod Guest, Sergej Majboroda |
| `kloofendal_48d_partly_cloudy_puresky_1k.hdr` | [Kloofendal 48d Partly Cloudy (Pure Sky)](https://polyhaven.com/a/kloofendal_48d_partly_cloudy_puresky) | Greg Zaal, Jarod Guest |
| `kloofendal_misty_morning_puresky_1k.hdr` | [Kloofendal Misty Morning (Pure Sky)](https://polyhaven.com/a/kloofendal_misty_morning_puresky) | Greg Zaal |
| `kloppenheim_02_puresky_1k.hdr` | [Kloppenheim 02 (Pure Sky)](https://polyhaven.com/a/kloppenheim_02_puresky) | Greg Zaal, Jarod Guest |
| `kloppenheim_07_puresky_1k.hdr` | [Kloppenheim 07 (Pure Sky)](https://polyhaven.com/a/kloppenheim_07_puresky) | Greg Zaal, Jarod Guest |
| `overcast_soil_puresky_1k.hdr` | [Overcast Soil (Pure Sky)](https://polyhaven.com/a/overcast_soil_puresky) | Jarod Guest, Sergej Majboroda |
| `qwantani_dusk_2_puresky_1k.hdr` | [Qwantani Dusk 2 (Pure Sky)](https://polyhaven.com/a/qwantani_dusk_2_puresky) | Greg Zaal, Jarod Guest |
| `qwantani_night_puresky_1k.hdr` | [Qwantani Night (Pure Sky)](https://polyhaven.com/a/qwantani_night_puresky) | Greg Zaal, Jarod Guest |
| `rooftop_night_1k.hdr` | [Rooftop Night](https://polyhaven.com/a/rooftop_night) | Greg Zaal |
| `satara_night_no_lamps_1k.hdr` | [Satara Night (No Lamps)](https://polyhaven.com/a/satara_night_no_lamps) | Greg Zaal |
| `shanghai_bund_1k.hdr` | [Shanghai Bund](https://polyhaven.com/a/shanghai_bund) | Greg Zaal |
| `syferfontein_0d_clear_puresky_1k.hdr` | [Syferfontein 0d Clear (Pure Sky)](https://polyhaven.com/a/syferfontein_0d_clear_puresky) | Greg Zaal, Jarod Guest |
| `wasteland_clouds_puresky_1k.hdr` | [Wasteland Clouds (Pure Sky)](https://polyhaven.com/a/wasteland_clouds_puresky) | Jarod Guest, Sergej Majboroda |

## Generated space skies

`nova64_space_{violet,ember,deep}_2k.hdr` are procedural (no photo source): 3D
noise nebulae, dust lanes and HDR stars from
[`scripts/gen-space-hdr.mjs`](../../../../scripts/gen-space-hdr.mjs), released
under the repository's license. Rerun the script to regenerate them.

Load one with `nova64.light.createHDRSkybox('/assets/sky/hdr/venice_sunset_1k.hdr')`.
It becomes the visible sky and the reflection/refraction map for PBR materials.
