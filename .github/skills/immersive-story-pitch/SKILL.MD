---
name: immersive-story-pitch
description: Build cinematic, richly layered story websites at HEARTBEAT's production standard, with bespoke imagery, living environments, choreographed animation, designed soundscapes, expressive narration, and a playable pitch. Use for immersive narrative experiences in any theme or world, such as ocean, forest, cyberpunk, a developer-tool brand, or an abstract concept; transfer the craft, not the space aesthetic.
---

# Immersive story pitch

You are building a **cinematic interactive film that happens to be a website**,
not a landing page, course page, or documentation site with nicer colours. The
benchmark is HEARTBEAT (https://codess-aus.github.io/GHCP-Heartbeat/). Open the
frames in `references/benchmark/` before you design anything, and build from the
mechanisms in `references/engine-patterns.md`.

Any theme is valid (ocean, forest, cyberpunk, GitHub Copilot, bubbles, an
abstract idea). Transfer the **craft and intensity**, never the space aesthetic.

## Why earlier attempts came out muted

A previous run produced a polite pastel course page with one flat SVG, story
hidden in accordions, a modal pitch and two quiet sine tones. See
`references/benchmark/counterexample-too-muted.webp`. The causes, now forbidden:

| Muted result | Rule that replaces it |
| --- | --- |
| Story grafted onto an existing site shell (header nav, breadcrumbs, cards) | **The story is the page.** Full-bleed scenes; site chrome becomes a transparent HUD |
| One reused vector illustration | **Bespoke raster artwork for every act** (see Imagery) |
| Story inside `<details>`, tabs, modals or carousels | Every act is a scroll scene that is visible by default |
| Light pastel palette chosen for "calm" | **Calm is not muted.** Deep darks, luminous light, saturated accents, real contrast |
| A few fades and hover lifts | A choreographed cold open, a living world layer and signature effects |
| Two sine tones and filtered noise at low gain | A designed sound engine with reverb, a bed, a motif and a finale |
| Most effort spent on pitch state-machine edge cases | Most effort spent on what is seen and heard (see Effort budget) |

## Non-negotiable production spec

Every item is required. If one cannot be delivered, stop and tell the user why
rather than quietly shipping less.

1. **Cold open (6 to 10 seconds).** An entry gate offering "Enter with sound"
   and "Enter silently", then a timed, synchronised sequence: the motif is drawn
   live on canvas, something breaks or turns, and it morphs into the world.
   Captions and sound cues are locked to one cue sheet. "Skip" appears at once.
2. **Full-bleed hero** with bespoke artwork masked into the background, a huge
   title with a signature treatment (glitch, shimmer, ripple, bloom), the motif
   drawn as a glowing animated stroke, and a slow camera drift.
3. **Living world layer.** A fixed full-viewport canvas behind everything:
   600 particles on mobile, 1,500 or more on desktop, at least three depth
   layers with parallax, ambient physics native to the world, and **story state
   driving it** (colour, energy, density, events) as the reader scrolls.
4. **Story meter in the HUD.** A fixed, transparent HUD with named section
   dots, sound toggle, pitch button and one live meter expressing the story's
   tension (HEARTBEAT: R gauge and doomsday clock). It interpolates smoothly
   between scenes. Label illustrative values as illustrative.
5. **8 to 14 acts**, each a scroll scene with its own artwork, staggered
   reveals, and at least one per-scene effect (Ken Burns, sheen, pinned ripple or
   plume, pointer tilt, count-up, drawn path, particle burst).
6. **At least three signature effects** that are unique to this world and
   repeat as motifs (for example caustic light, bioluminescent trails, rain on
   glass, ghost-text typing).
7. **One interactive set piece** that lets the reader change a variable and
   watch the consequence (chart, simulation, slider), with a text alternative.
8. **Sound engine** synthesised with Web Audio (or licensed files), with a
   compressor and a reverb send, and at least six designed voices: opening
   motif, disruption, ambient bed with a pulse, scene-change accent,
   interaction feedback, finale chord. Narration ducks the bed.
9. **Finale callback.** The cold-open motif returns transformed (HEARTBEAT: the
   flatline revives), with a resolved chord and a clear call to action.
10. **Playable pitch.** Full-screen dialog with per-act slide artwork, title,
    script, progress, narration with voice choice, keyboard control, and
    durations matching the requested talk length.

## Imagery: the single biggest difference

HEARTBEAT ships about 30 bespoke WebP images: a hero, 12 slide compositions, art
crops without baked text, and mobile variants. Match that depth.

- **Make one image per act at minimum**, plus a hero and finale, in a single
  coherent art direction: same lens language, lighting, palette, grain.
- **If an image-generation tool is available, use it.** Write a style bible
  first (medium, lighting, camera, palette, mood, what to avoid) and reuse it in
  every prompt so the set feels shot by one cinematographer.
- **If no generator is available**, do not substitute flat vector shapes as
  hero art. Ask the user to supply or approve images, or provide licensed
  photography with attribution. As a last resort, write
  `docs/art-prompts.md` (one prompt per act plus the style bible), build with
  clearly marked placeholders, and **report the missing art as a blocker**.
- Rich procedural art is acceptable only when it reaches the same depth:
  layered canvas or WebGL scenes with lighting, glow, atmosphere and parallax.
- Export WebP, about 1600px wide plus about 800px mobile variants, with
  intrinsic dimensions and meaningful alt text. Keep HTML text out of images.

## Light, colour and type

- Start from darkness or deep saturated colour, then add **light**: glow,
  bloom (`drop-shadow`, `box-shadow`, `mix-blend-mode: screen`), rim light,
  shafts, sparks. Light is what makes the page feel cinematic.
- Use one base, one hero accent, one danger or tension accent and one resolution
  accent. Story state moves the world between them.
- Pair a heavy display face at very large sizes (`clamp(3rem, 9vw, 8rem)`) with
  a readable body face and a monospace for HUD and data labels.
- A light or pastel world is allowed only with equal drama: strong value
  contrast, deep shadows, vivid accents and visible depth.

## Effort budget

- About 70% on what is seen and heard: art, world layer, cold open, effects,
  sound, narrative writing.
- About 20% on story structure, interaction and pitch. Keep the pitch engine
  compact (about 150 lines, see engine patterns).
- About 10% on accessibility, fallbacks and tests, which stay mandatory.

## Narrative and voice

- Write like a film script: a cold open in the first person plural, short
  sentences, a single striking statistic or image per act, and a recurring line
  that returns at the end.
- Arc: stakes, human relevance, surprising insight, why current approaches fail,
  the idea, how it works, evidence, people and tradeoffs, transformed callback,
  specific action. Adapt the count to the content.
- Every pitch script includes stage directions in parentheses for sound and
  pauses. Strip them before speaking.
- Never invent facts, sources or data. Mark simulations as simulations.

## Translate the craft into any world

Any world is valid. The user's theme defines it. The examples below show how to
translate craft into a world. They are not a menu of allowed themes, templates,
or factual claims. For a theme not listed, build an equivalent row before
designing it:

| World | Spatial and material language | Signature motion | Sonic and narrative direction |
| --- | --- | --- | --- |
| Ocean | Surface glare, suspended particles, depth haze, shafts of light | Surface ripples open into a descent; currents gather into a living pattern | Filtered water textures, low resonances, luminous accents; intimate wonder |
| Forest | Near leaves, midground trunks, distant mist, dappled sun | A seed unfolds into branching growth; shared wind travels through layers | Leaf movement, sparse natural details, warm tonal bed; grounded discovery |
| Sky | Cloud volumes, aerial perspective, changing sunlight | Vapour gathers into a form, then clears to a transformed horizon | Air textures, spacious tones, soft swells; expansive possibility |
| Bubbles | Translucent membranes, iridescent edges, overlapping focal planes | Bubbles merge, refract, and release a revealed scene | Rounded plucks, liquid accents, playful silence; curiosity and delight |
| Cyberpunk | Rain-slick surfaces, layered signage, haze, reflections, deep city verticals | Glitches resolve into signal; data streams converge into a skyline | Pulsing synth bass, rain textures, transmission artefacts; noir tension to defiance |
| GitHub Copilot / developer tools | Editor surfaces, terminal light, code as architecture, the Octocat world built from contribution grids | Typed code becomes structure; ghost-text suggestions bloom into a completed scene | Crisp keystroke textures, warm synth pads, satisfying completion tones; collaborative momentum |
| Desert | Heat shimmer, long shadows, dune ridges, a vast sky | Wind redraws the dunes; a mirage resolves into the destination | Wind, sparse resonant tones, distant percussion; patience and endurance |
| Arctic / ice | Translucent blues, refraction, aurora, snow drift | Cracks propagate into pathways; aurora ribbons trace progress | Creaking ice, airy pads, crystalline chimes; fragility and awe |
| Microscopic / cellular | Shallow depth of field, organic membranes, structure at the edge of visibility | Cells divide, connect, and organise into a larger system | Soft pulses, liquid textures, organic swells; hidden worlds revealed |
| Retro arcade | Pixel grids, CRT glow and scanlines, bold primary colours | Levels unlock; sprites assemble into a final boss or victory screen | Chiptune motifs, coin and power-up cues; playful challenge and triumph |
| City at night | Window light, streets, traffic trails, rooftops | Lights switch on across a district as connections form | Distant traffic, layered city ambience, warm piano; human-scale connection |

Change the physics, framing, pacing, voice, and sound together. If replacing
theme nouns and colours leaves essentially the same experience, redesign it.

For branded worlds such as GitHub Copilot, follow the owner's official brand and
logo guidelines, use only authorised assets, and avoid implying endorsement
unless the user is authorised to make that claim.


## Accessibility and performance (still mandatory)

- Respect `prefers-reduced-motion`: skip the cold open to its end state, show
  static art, stop canvas loops. Content must be readable without JavaScript.
- Sound and narration are opt-in, started by a gesture, mutable at any time and
  never required for understanding.
- Pause animation and audio loops in hidden tabs, use time-based animation,
  clamp device pixel ratio, and reduce particle counts on small screens.
- Semantic landmarks, labelled controls, visible focus, keyboard operation,
  focus restore on dialog close, and text alternatives for charts and canvases.
- Verify asset paths under the real deployment base path and run the project's
  build and tests.

## Cinematic gate: do not finish until this passes

Capture screenshots of the cold open, hero, a mid-story scene, the finale and
pitch mode at 1440x900 and on mobile. Place each beside the matching frame in
`references/benchmark/` and score 0 to 2 for each line:

1. The first 5 seconds feel like the opening of a film.
2. Every act has bespoke artwork in one coherent style.
3. The world layer is visibly alive, layered in depth and changes with story.
4. Contrast and light: the page glows; nothing looks washed out or boxed in.
5. Three or more signature effects are visible and native to this world.
6. The HUD meter tells the story at a glance.
7. Sound: six designed voices with reverb, a bed, and a finale chord.
8. The finale calls back the opening motif, transformed.
9. Pitch mode looks like a keynote, with art per slide and good narration.
10. Nothing is hidden in accordions, tabs, cards or modals.

A score below 18 of 20, or any 0, means **iterate before reporting**. Include the
score and the screenshots in the final summary, and state honestly anything you
could not audition (for example audio in a headless browser).
