# AshVeil 3.6.0 migration status

- Target: `nickkessart-blip/AshVeil`, branch `project/ash-veil-v3.6.0`.
- Base: `archive/workspace-ash-veil-v3.5.0` (96 text files from workspace snapshot v3.5.0 plus migration report).
- Applied: 64 complete text records from Library patch `ASH_VEIL_FULL_FILES_v3.6.0.txt` (481,362 bytes).
- This updates documentation, game bible/design, runtime code, data, tests, and packaging scripts to the v3.6.0 line.
- A complete archive `ASH_VEIL_PLAYABLE_v3.6.0.zip` remains in Library. It was not expanded into GitHub in this operation because binary transfer through the connected GitHub file bridge is unavailable.

## Binary assets still required

The underlying workspace v3.5 snapshot omitted these 20 non-text files:
- `game/assets/audio/ash-drift.ogg`
- `game/assets/models/Textures/colormap.png`
- `game/assets/models/blaster-a.glb`
- `game/assets/models/blaster-e.glb`
- `game/assets/models/blaster-j.glb`
- `game/assets/models/blaster-r.glb`
- `game/assets/models/crate-small.glb`
- `game/assets/models/grenade-a.glb`
- `game/assets/models/scifi-female.glb`
- `game/assets/models/soldier-female.glb`
- `game/assets/models/swat.glb`
- `game/assets/portraits/atlas.webp`
- `game/assets/portraits/bulwark.webp`
- `game/assets/portraits/flatline.webp`
- `game/assets/portraits/kael.webp`
- `game/assets/portraits/kenta.webp`
- `game/assets/portraits/rin.webp`
- `game/assets/portraits/striker.webp`
- `game/assets/portraits/weaver.webp`
- `game/vendor/three.module.js`

Restore the files from the complete v3.6.0 ZIP, then verify every entry against `docs/asset-manifest.json` and run the Node/browser test suite. Do not treat the text patch alone as proof that the assets are present.
