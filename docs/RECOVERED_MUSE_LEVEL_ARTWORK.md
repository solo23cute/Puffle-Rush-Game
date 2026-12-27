# Recovered Muse Puffle Rush Level Artwork

Source: `your_files.zip` → `puffle-level-designs/puffle-level-design-images.zip` from the Muse conversation handoff.

Inspection found **12 image entries, 11 unique images**. Every image is 1344×756 (16:9). The first two cosmic images are byte-identical and should be deduplicated.

## Recovered art inventory

| Suggested theme key | Source filename | SHA-256 | Intended playable-level direction |
|---|---|---|---|
| `cosmic_rail` | `Gemini_Generated_Image_e00f99bfd4cca812.jpeg` | `bcc2f189782524975e40fa5debd2afaa0f47db083a21c8c2ae349cecd63a7f97` | Neon multi-lane space rails, floating platforms, portals and glowing collectibles. |
| duplicate of `cosmic_rail` | `Gemini_Generated_Image_e00f99bfd4cca812_1.jpeg` | `bcc2f189782524975e40fa5debd2afaa0f47db083a21c8c2ae349cecd63a7f97` | Exact duplicate; do not import twice. |
| `snowy_alpine_rail` | `Gemini_Generated_Image_e00f99bfd4cca812_2.jpeg` | `7dd651bb5fb914d9fe872ed659ee0ad2b3d156bd267e74af7e675784bfddd40e` | Snowy mountain run with icy channels, wooden bridges, fences and winter hazards. |
| `crystal_cave_rail` | `Gemini_Generated_Image_e00f99bfd4cca812_3.jpeg` | `58121a43033aa70b97877ae0101c16437b43d7890417468f961010b7baa8c62f` | Crystal cave course with luminous blue/purple crystal formations and narrow icy paths. |
| `festival_lantern_route` | `image.png` | `e4c46f2356178cdb86e6e48b4bb70d7709de8ba5c28b1a489d33e21f450566fb` | Colorful festival street with lantern arches, stalls, decorations and branching routes. |
| `lantern_palace_route` | `image-5049abe0.png` | `5049abe0dbbaecb1d0bd310a37c48c5599955a14f2d64344de281c70fb1cf76d` | Red-and-gold lantern city, palace walkways, raised bridges and fireworks. |
| `ice_palace_route` | `image-dbc9ec41.png` | `dbc9ec4154008c2f95141995e508c75ac1377d150031a3cfe3d0c796cf0a5536` | Frozen palace and aurora course with icy rails and winter collectibles. |
| `holiday_workshop_route` | `image.jpg` | `41ec7ad89a38d1163f7da2e9a2e81d4fa27f0b38e55a8520068adf0204c924e2` | Warm indoor holiday workshop with conveyor-like tracks, gifts and toy machinery. |
| `snow_village_train_route` | `image-e57b7ac2.jpg` | `e57b7ac232dce180e507da5195d8688f4a0ef7b95deb058e581ee6b4e906e69e` | Snow village and train-track course with presents, switches and icy hazards. |
| `haunted_pumpkin_forest` | `image-5a3ecb7c.png` | `5a3ecb7c388a5350d2c00e5bd63171cecadbd624028e2db354eba99b3b7052c0` | Haunted forest route with pumpkins, spooky trees, gates and shadowed turns. |
| `spooky_fairground` | `image-f1fb4222.png` | `f1fb42229357846dc5286f61404906319e834fd6597ba810777022b2a457b094` | Haunted fairground with ferris wheel, tents, elevated boardwalks and carnival obstacles. |
| `gingerbread_winter_village` | `image-08952ec7.png` | `08952ec72a352bbb519531a8818826aba99a82e6345b013320d4b31cc99e6273` | Gingerbread village with candy-cane rails, snow, cottages and aurora sky. |

## Integration requirements

1. Preserve these source images unchanged as reference artwork and add optimized in-game derivatives only after retaining originals.
2. Add the unique images under the Puffle Rush level-art asset directory; use the theme keys above for stable references.
3. Create real level configurations from each design. Artwork alone is not a playable level: geometry, lane/path topology, collisions, obstacles, collectible placement, movement rules, camera behavior, checkpoints and completion conditions must be implemented.
4. Keep routes and pickups aligned with the playable path, especially at splits, bridges, icy channels and elevated tracks.
5. Add a catalog test that each theme key resolves to an existing image and playable level definition.
6. Run Android build/CI and gameplay checks. Do not claim the new levels are playable until the level definitions and runtime behavior pass validation.

## Recovery status

The nested ZIP has been extracted and visually inspected in the recovery workspace. This commit records the verified inventory and integration requirements; **the 11 unique image binaries have not yet been copied into this repository**. They remain in the Muse handoff archive until a binary asset upload path is available. This distinction prevents the documentation from implying the artwork is already shipped in the game.
