# Tic-Tac-Toe (Client-Side Web Game)

A simple, responsive Tic-Tac-Toe web game built with **TypeScript + Vite** and hosted on **GitHub Pages** — no backend server required.

- **Live Demo:** https://adinovap20.github.io/tic-tac-toe
- **Source Code:** https://github.com/adinovap20/tic-tac-toe

## Features
- **Vs Computer:** Easy, Medium, and Unbeatable (Minimax with alpha-beta pruning) AI. Play as `X` or `O`.
- **Play with a Friend (Online P2P):** Host a room to get a 6-character room code and shareable `?room=CODE` invite link. Powered by WebRTC DataChannels via [PeerJS](https://peerjs.com/) so browsers connect directly peer-to-peer.
- **Local 2P:** Pass-and-play on the same device.
- **Auto-Deploy to GitHub Pages:** Includes `.github/workflows/deploy.yml`.

## Local Development

```bash
npm install
npm run dev
```

## Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Start local Vite dev server |
| `npm test` | Run Vitest unit tests |
| `npm run typecheck` | Run TypeScript type checking |
| `npm run build` | Type-check and build static files into `dist/` |
| `npm run preview` | Preview the production build locally |

## Deploying to GitHub Pages

1. Push this repository to GitHub on the `main` branch.
2. In your GitHub repo, go to **Settings → Pages**.
3. Under **Build and deployment → Source**, select **GitHub Actions**.
4. Every push to `main` automatically runs tests, builds `dist/`, and publishes the site.

> **Note on Online Multiplayer:** PeerJS uses its free public signaling server only for the initial handshake, then sends game moves directly between browsers over WebRTC. Strict corporate firewalls or symmetric NATs may occasionally block direct peer-to-peer connections.

## License

MIT © [Aditya Panat](LICENSE)
