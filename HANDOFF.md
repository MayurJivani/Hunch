# Handoff: swarm/2026-12-25

Maintenance pass on branch `swarm/2026-12-25` (not merged, not deployed).

## What changed

| Area | Commit | Change |
|------|--------|--------|
| Dependencies | `00fa8a0` | All deps on latest (motion 15, three 0.188, vite 8.4, TypeScript 7.1). `ws` held at ^8.23.4 through `overrides` for every socket.io package. Docker base `node:26-slim` (current LTS). `npm audit`: 0 vulnerabilities. |
| Security | `1440c3c` | Wrong room codes are throttled per address. New public hunters are capped per address per 10 minutes. Names refuse control and bidi-override characters. |
| Security | `6fec8d7` | Wrong-code limit raised from 20 to 100 per 10 minutes, so one venue behind one NAT cannot lock itself out. Resume and create were never gated; the test now proves resume still works while throttled. |
| Bugs | `6239585` | Leaving a lobby now frees the seat. The next player becomes host. An empty room is removed. |
| Bugs | `32022b3` | The music fade could set a volume below 0 and throw; it is clamped now. |
| Performance | `fa95c7f` | three, React and GSAP go in a separate vendor chunk, so a deploy only re-downloads the app. The OG card went from 423 KB to 61 KB. |
| UI | `b9e8a71` | On short phones the start sheet went off the top and the audio switches covered its tabs. The sheet now scrolls inside the viewport and sits above the switches. Checked at 390x600, 390x640, 390x844 and 1280x800. |
| Feature | `de26891` | The host can remove a player from the lobby (closed tab, wrong person). Host only, lobby only, never seat 0. The removed player sees a message and their token stops working. |
| Feature | `b6b1abb` | On phones the lobby's Copy button becomes Share and opens the system share sheet. Desktops keep Copy. |
| Content | `a0174b5` | 16 more public-hunt cryptids (8 to 24). A test rejects duplicate names, epithets and reports, names that share a stem, and dashes. |

## What failed and the fix

| Failure | Fix |
|---------|-----|
| The earlier run hit its usage limit with the short-phone sheet CSS uncommitted and the branch never pushed. | Checked the CSS against before/after screenshots, committed it and pushed the branch. |
| The wrong-code throttle (20 per address) repeated the Noggin trap: one NAT'd venue locks out every new join. | Raised to 100. Scanning all 331 776 codes still takes months per address. |
| The raised-limit test got "Slow down a little." from the per-socket message bucket (16 burst, 8/s). | The test spreads the 100 wrong codes over 8 sockets. |
| The new cryptid "The Lantern Eel" was too close to "Old Lanternjaw". | Renamed it Mistribbon. The dedupe test now checks name stems. |

## Left for the owner

- Review and merge `swarm/2026-12-25` into main, then deploy as usual. Nothing was deployed.
- Behind one shared address, joins are still capped by `SOCKETS_PER_IP` (default 24 simultaneous sockets). Raise it for a big event.
- The lobby shows "Host" for seat 0 even when the host is offline. This is cosmetic and was left as is.

## Next-session prompt

> Hunch (`~/Projects/FRC/Hunch`): branch `swarm/2026-12-25` holds the deps, security, bug, perf, UI, feature and content work listed in HANDOFF.md. Run `npm test` and `npm run build`, then review the diff against main (`git log main..swarm/2026-12-25`). Look first at the lobby kick feature (`kick` socket event in `server/rooms.ts`) and the 100-per-10-minute wrong-code limit. If both look right, merge to main. Possible next steps: show the host's offline state in the lobby, and an optional host-transfer button mid-lobby.
