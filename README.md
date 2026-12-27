# Krikbuzz Live

Fresh MERN cricket live-match project.

## Requirements
- Node.js 20+
- MongoDB Atlas connection string
- (Optional) Gemini API key for AI answers

## Run locally
1. Copy `server/.env.example` to `server/.env` and fill in values.
2. In one terminal:
   ```bash
   cd server
   npm install
   npm run dev
   ```
3. In another terminal:
   ```bash
   cd client
   npm install
   npm run dev
   ```
4. Open http://localhost:5173

## API contract
- `GET /api/health` -> `{ "status": "ok" }`
- `POST /api/auth/signup` `{email,password,name}`
- `POST /api/auth/login` `{email,password}`
- `GET /api/matches`
- `GET /api/matches/:id/balls?since=<seq>`
- Native WebSocket `/ws?matchId=demo&since=<seq>`; each ball is a JSON message with `type: ball` and increasing `seq`.
- `POST /api/matches/:id/predictions` `{innings,over,bucket}` (Bearer token)
- `GET /api/matches/:id/leaderboard`
- `POST /api/matches/:id/chat` `{text}` (Bearer token)
- `POST /api/matches/:id/ask` `{question}` (Bearer token)
- `POST /api/matches/:id/simulate` admin only

The demo match simulator generates a legal ball every 5 seconds, runs two 20-over innings,
and stops when the match completes. Admin simulation endpoint manually advances one ball.
Set `ADMIN_EMAIL` to the email address that should have admin privileges.

## Deploy
- Backend on Render: Root Directory `server`, Build `npm install`, Start `npm start`.
- Frontend on Vercel: Root Directory `client`, Framework Vite, Build `npm run build`, Output `dist`.
- Set Vercel `VITE_API_URL` to the deployed backend origin, e.g. `https://your-api.onrender.com`.
- Set Render `CLIENT_ORIGIN` to the exact deployed Vercel URL.
- Never commit `.env` files or secrets.
