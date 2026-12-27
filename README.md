# Dead On

Phone-friendly ballistics helper: range in, clicks out, plus a printable card. No build step, accounts or network calls.

- `index.html` – the app. `ballistics.js` – the trajectory solver. `sw.js` – lets it open with no signal once hosted.
- Run locally: `python3 -m http.server 8000`, then open http://localhost:8000
- Check the math: `node test.js` (compares against Hornady's published 7mm PRC tables)

Not modeled: uphill/downhill angle (use your rangefinder's angle-compensated distance), spin drift, humidity.
Setup can also take the speed and drop table off an ammo box; `fitBox` works out the ballistic coefficient from it.
Ammo presets use box velocity from a 24" barrel. Confirm drops at the range before hunting with them.

Fonts in `fonts/` are under the SIL Open Font License (see `fonts/LICENSES.txt`). Artwork is original.
