# Bengaluru Metro (unofficial)

A fast metro map for Bengaluru: a zoomable map, routes, fares, and first and last trains. It works offline and has no backend.

Not run by or linked to BMRCL.

## Run it

```bash
npm install
npm run dev      # local server
npm test         # route, timetable and search tests
npm run build    # production build in dist/
```

Needs Node 18 or later.

## Put it on Vercel

1. Push this folder to a GitHub repo and import it in Vercel. It detects Vite, so the default settings work.
2. Under Settings > Domains, add `metro.shreshthverma.com` and create the DNS record Vercel shows you.

The site must be at the root of a domain, because the offline files use root paths.

## Update the data

```bash
npm run data -- --fetch   # needs Python 3; downloads the latest feed
npm test
```

The feed leaves out some final trains, so `data/last_trains.json` holds BMRCL's own last departures from each end of a line. Check it against the [BMRCL timetables](https://www.bmrc.co.in/metro-timings/) whenever you update the feed.

If a station or line has opened, the script stops and says which line changed. Add the new stations to `data/layout.json`, which holds the map corners, short names and label positions. For a new line, also add its id to `scripts/build_data.py`, `LineId` in `src/lib/network.ts` and its colours in `src/index.css`.

Once the network has loops (when Pink reaches MG Road), fastest and fewest changes can differ. `findRoute(from, to, 'fewest')` already handles that, and the test that they match will fail to remind you to offer both.

## What is an estimate

- Times at in-between stations are estimated by the data source and can be off by a couple of minutes.
- Each change adds 4 minutes (`CHANGE_SECONDS` in `src/lib/route.ts`).
- Fares follow the number of stops. Card prices are 5% off at peak and 10% off at other times.
- The holiday list comes from the data source and may be missing some public holidays.

## Where things are

| Path | What |
|---|---|
| `src/lib/route.ts` | Route finding, first and last trains |
| `src/lib/search.ts` | Station search with typos and nicknames |
| `src/lib/near.ts` | Nearest stations by GPS. The location never leaves the phone |
| `src/lib/here.ts` | Places your real position on the map, which is not to scale |
| `src/lib/steps.ts` | Makes the phone's back button close one thing at a time |
| `src/components/AddToHome.tsx`, `src/lib/install.ts` | How to put the app on a home screen, and Chrome's one-tap install |
| `src/components/Sources.tsx` | Where the data comes from, with links |
| `src/components/useMapView.ts` | Pan, pinch, wheel and double tap |
| `src/components/MetroMap.tsx` | Drawing the map, choosing labels, and the map's buttons. Full screen on phones is `useFull` in `src/App.tsx` |
| `scripts/build_data.py` | Builds `src/data/network.json` |

## Data licence

`data/bmrcl.zip` is from [Vonter/bmrcl-gtfs](https://github.com/Vonter/bmrcl-gtfs), built from BMRCL timetables and © OpenStreetMap contributors. It and `src/data/network.json` are under the [Open Database License 1.0](https://opendatacommons.org/licenses/odbl/1-0/). Keep the credit in the app, and share changes to the data under the same licence.
