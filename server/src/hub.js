const { WebSocketServer, WebSocket } = require('ws');
let wss;
const clients = new Map();

function init(server) {
  wss = new WebSocketServer({ noServer: true });
  server.on('upgrade', (request, socket, head) => {
    let url;
    try { url = new URL(request.url, 'http://localhost'); }
    catch { socket.destroy(); return; }
    if (url.pathname !== '/ws') { socket.destroy(); return; }
    wss.handleUpgrade(request, socket, head, ws => wss.emit('connection', ws, request));
  });

  wss.on('connection', async (ws, request) => {
    const url = new URL(request.url, 'http://localhost');
    const matchId = url.searchParams.get('matchId') || 'demo';
    const since = Math.max(0, Number(url.searchParams.get('since')) || 0);
    if (!clients.has(matchId)) clients.set(matchId, new Set());
    clients.get(matchId).add(ws);
    ws.matchId = matchId;

    try {
      const { Ball } = require('./models');
      const history = await Ball.find({ matchId, seq: { $gt: since } }).sort({ seq: 1 }).lean();
      for (const ball of history) {
        if (ws.readyState === WebSocket.OPEN) {
          ws.send(JSON.stringify({ ...ball, type: 'ball' }));
        }
      }
    } catch (err) {
      if (ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify({ type: 'error', message: 'Could not load ball history' }));
    }

    ws.on('close', () => {
      const set = clients.get(matchId);
      if (set) {
        set.delete(ws);
        if (!set.size) clients.delete(matchId);
      }
    });
  });
}

function broadcast(matchId, event) {
  const set = clients.get(matchId);
  if (!set) return;
  const payload = JSON.stringify(event);
  for (const ws of set) {
    if (ws.readyState === WebSocket.OPEN) ws.send(payload);
  }
}

module.exports = { init, broadcast };
