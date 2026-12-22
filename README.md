# Splodgeball

A fast first-person slime arena game for phone and desktop browsers. Pick a jelly, hop fast, fling slime, make a mess.

## Play

There is no build step, but the game has to come from a web server: browsers block its script if you open `index.html` straight from disk. To run it locally:

```sh
python3 -m http.server
```

Then open http://localhost:8000. It needs an internet connection to load Three.js and the Baloo 2 font.

## Publish on GitHub Pages

In the repository settings, open Pages, choose "Deploy from a branch", then pick `main` and `/ (root)`. All paths are relative, so it works from a project page such as `/splodgeball/`.

## What's in it

- Six characters, four slime tools and three maps
- Free-for-all, Teams and Hold the jam, against computer-controlled rivals
- Touch, keyboard and mouse controls

## Desktop controls

| Key | Action |
| --- | --- |
| W A S D | Move |
| Mouse | Look, left to slime, right to zoom |
| Space | Hop (hold to keep hopping) |
| Shift or C | Slide |
| 1 to 4, wheel | Swap tools |
| R | Refill |
| Esc | Pause |

## Files

- `index.html`: page markup
- `css/style.css`: styles
- `js/game.js`: the game
- `assets/`: logo, icons, map previews, and character and tool pictures

The logo lettering is based on the Modak typeface.
