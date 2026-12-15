# Adding your own characters

1. Copy the `.glb` file into this folder (`public/characters/`).
2. Add an entry to `manifest.json` (see `_example`). Only `file` is required; everything else has defaults.
3. Reload the game. Characters with `"role": "zombie"` join the zombie pool automatically.

* `height` - target height in game units (player = 3.28). Scale and ground contact are fixed automatically.
* `weight` - how often this variant appears compared with the built-in zombie (weight 2).
* `clips` - optional names of your animations. If omitted, clips are found by name: idle, walk, run, attack, death.
  Models that have walk/run/attack/death clips use a crossfading animation state machine.
  Models with only one idle clip use the same bone-layered walk/attack animation as the built-in zombie (Mixamo bone names).
* Your existing `hero.glb`, `zombie.glb` and `dog.glb` in `assets/characters/` are never replaced by this system.
