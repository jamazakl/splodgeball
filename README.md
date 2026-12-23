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
- Maps that change during a match: a pouring kettle, rising bath water, sprinklers, and bottles that burst
- Online play for up to four friends through an invite link (early test)
- Touch, keyboard and mouse controls

## Playing with friends

Press **Play with friends** in the lobby to open a room, then send the link. The person who made the link hosts: the match runs in their browser, so they need to keep the tab open. If they leave, the room closes. Bots fill the empty places unless the host picks **No bots** in the room, which needs at least two players.

Browsers connect directly to each other (WebRTC). [PeerJS](https://peerjs.com)'s free public server introduces them, and players' browsers can see each other's IP addresses. Some strict networks block these connections. Hits are judged in each player's own browser, so only play with people you trust not to cheat.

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
- `js/net.js`: rooms and connections for online play
- `join/`: the page invite links point to, so they get their own preview
- `assets/`: logo, icons, map previews, and character, tool and link preview pictures

The logo lettering is based on the Modak typeface.
