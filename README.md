# Jake's Pro Fishin'

A 3D bass fishing game, drawn in colored pencil. It runs in the browser on [Madness Engine](https://github.com/h1ddenpr0cess20/madness-engine).

Jake has a cap, a whistle and a very nice boat, and he moved out to Lake Disclosure for the quiet.

> **This is a parody.** Jake is a cartoon. Everything he says and does is made up, and none of it is a claim about any real person, company or store. The game is not made, endorsed or sponsored by any of them.

## What there is to do

- **Cast** nine kinds of lure, each of which wants to be worked its own way, and fight what bites.
- **Troll**: tow lines behind a slow boat, two straight back and two carried out wide by planer boards. Set the speed, let out line to run deeper, keep the lures off the bottom, and turn to make a fish strike. A sonar shows the bottom, the fish, and how deep your lures are.
- **Fish the Whistleblower Classic**, a seven-minute tournament for your five biggest.
- **Pick a boat**: a bass boat, a deep-vee, a center console, a pontoon, a jon boat, a drift boat, a kayak or a canoe, in the colors, stripes and name you like, with the motors you like.
- **Build a rod**, dress Jake, fill the field journal, and take a photo of a good one.

## Controls

| | Keys and mouse | Controller (Xbox names) |
| --- | --- | --- |
| Drive | W A S D | RT ahead, LT astern, left stick to steer |
| The trolling motor, with the rod in hand | W A S D | Left stick |
| Look around | Drag | Right stick |
| Pick up the rod, or go back to the wheel | F | Y |
| Wind up and cast, set the hook | Hold the mouse button or Space | RT or A |
| Reel | Hold the mouse button or Space | RT (part way is slower) or A |
| Aim, and lean the rod | Mouse | Either stick |
| Twitch the lure | E or right click | X or LT |
| Reel all the way in | R | B |
| Troll, and stop | T | X |
| While trolling: speed, let line out, bring it in | W and S, E, R | RT and LT, RB, LB |
| Whistle | Q | D-pad left |
| Map, journal, tackle, photo | M, J, Tab, P | View, D-pad down, up, right |
| Pause | Esc | Menu |

In the menus: the stick or D-pad to move, A to pick, B to go back, LB and RB for the shop's pages, right stick to scroll. A and X
step forward and back through colors and ready-made names. The prompts on screen use the names on the controller in hand (Xbox,
PlayStation or Switch), and it rumbles for bites, jumps and a line about to break (Settings turns that off).

On a phone or a tablet, there is a stick and buttons.

## Running it

```bash
npm install
```

```bash
npm run dev
```

`npm run build` writes the finished game to `dist/`, and `npm test` checks the rules of the lake, the fight and the trolling. To run it on a copy of the engine next to this folder, use `ENGINE=local npm run dev`.

## Where things are

- `src/jake.js`: how Jake looks and what he says
- `src/catalog.js`: the fish, the lures and the other anglers
- `src/lake.js`: the lake and its places
- `src/solids.js`: what the boat bumps into and the camera stays out of
- `src/bites.js`, `src/fight.js`, `src/trolling.js`: the rules, with nothing drawn
- `src/game.js`: the game itself

## Credits

The lettering is Kaushan Script (SIL Open Font License 1.1) and Permanent Marker (Apache License 2.0).
