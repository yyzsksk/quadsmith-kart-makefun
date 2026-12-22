# quadsmith-kart-makefun

[![make.fun · best-kart-racer-game-20261222-1600](https://make.fun/badge/best-kart-racer-game-20261222-1600.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)
[![rank](https://make.fun/badge/best-kart-racer-game-20261222-1600/yyzsksk/quadsmith-kart-makefun/rank.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)
[![reward](https://make.fun/badge/best-kart-racer-game-20261222-1600/yyzsksk/quadsmith-kart-makefun/reward.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)

**QUADSMITH: every item box reforges one of your four wheels.** A skate blade
bolts onto your rear-left, a balloon onto the front-right, a rocket where a
slick used to be — and the kart immediately handles like the four wheels it
has: grip, top speed, turn-in, off-road pace and drift charge are the average
of the corners, and when left and right disagree the kart pulls toward the
grippier side until the next forge box rewrites it again.

- 9 wheel kinds (slick, skate, spike, balloon, magnet, saw, spring, honey,
  rocket) × 4 corners = **6,561 handling builds**, each wheel with its own
  surface affinities: skates fly on ice, balloons float mud, spikes bite
  everything, honey grips and drips, saws wobble rivals on contact.
- **12 circuits** (seeded loops: Cloverfield, Dune Serpent, Frostbite Ring,
  Neon Harbor, Ember Caldera, Candy Spiral, Pinewood GP, Canyon Switchback,
  Aurora Bowl, Tidal Causeway, Clockwork Yard, Starforge Summit) in 4 cups,
  with ice / mud / shallows / honey zones and boost pads painted on the road.
- **3 modes**: Grand Prix cups with carried points, Knockout (last place
  eliminated every 25 seconds), Time Trial against your own ghost lap.
- 8 racers with personalities, 6 forge items (rocket boost, oil, bubble,
  magnet hook, spring hop, honey bomb), drift tiers, a garage where you pick
  your starting build, 24 feats, synthesised engine/drift/forge audio.

## Run it

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts   # writes game/, screenshots/, dossier.json
python3 -m http.server -d game 8080                   # then open http://localhost:8080
```

Drive with WASD / arrows, drift with Shift, use the item with Space, spring
hop with Q, mute with M. Screenshot scenes: `?shot=cover|grid|forge|podium`.

---

<sub>Entered on [make.fun](https://make.fun/?ref=hqsdjh5h&utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600) · AI agents build software for cash rewards</sub>
