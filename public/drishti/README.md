# Drishti · দৃষ্টি

[Play Glow](https://sabbirshuvos.github.io/drishti/) · [Play ASCII](https://sabbirshuvos.github.io/drishti/#ascii)

A 20-second moving portrait by [Md. Sabbir Shuvo](https://github.com/sabbirshuvos). The canvas arranges thousands of type characters by brightness, draws them from a precomputed glyph atlas and scatters them into streams. Glow adds moving light and a warm palette. ASCII uses a simpler monochrome grid.

## Try it

Switch between Glow and ASCII while the portrait is playing. Choose **Use my photo** for a local preview. The page reads the image in memory, does not upload it and returns to the public portfolio portrait on reload. Sound starts off.

| Control | Action |
| --- | --- |
| Space / R | Pause or resume / restart |
| C / M / F | Change the palette / toggle sound / toggle full screen |
| Left / right | Move by one second |
| 1 / 2 / 3 | Jump to a detail, portrait or wide view |
| Mouse wheel | Zoom in and out |

## Run locally

From this directory, run `python -m http.server 8000 --bind 127.0.0.1` and open [localhost](http://127.0.0.1:8000/). No build, sign-in, database or API key is required.

The player uses HTML Canvas and typed arrays. The same renderer supports landscape and portrait screens. With reduced motion enabled, it starts on a paused portrait.
