import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import path from 'path';
import http from 'http';
import { Server, matchMaker } from 'colyseus';
import { WebSocketTransport } from '@colyseus/ws-transport';
import { monitor } from '@colyseus/monitor';
import { GameRoom } from './rooms/GameRoom';

// ============================================================
// Fart Raft Game – Colyseus Server Entry Point
// ============================================================

const PORT = parseInt(process.env.PORT || '2567', 10);

// --- Express app ---
const app = express();
app.use(cors());
app.use(express.json());

// --- HTTP server ---
const httpServer = http.createServer(app);

// --- Colyseus server ---
const gameServer = new Server({
  transport: new WebSocketTransport({ server: httpServer }),
});

// --- Define rooms ---
gameServer.define('game_room', GameRoom);

// --- API routes ---

/** Health check */
app.get('/api/health', (_req, res) => {
  res.json({
    status: 'ok',
    uptime: process.uptime(),
    timestamp: new Date().toISOString(),
  });
});

/** List available rooms (for join-by-code) */
app.get('/api/rooms', async (_req, res) => {
  try {
    const rooms = await matchMaker.query({ name: 'game_room' });
    const available = rooms.map((room: any) => ({
      roomId: room.roomId,
      roomCode: room.metadata?.roomCode || '',
      clients: room.clients,
      maxClients: room.maxClients,
      locked: room.locked,
    }));
    res.json({ rooms: available });
  } catch (err) {
    console.error('[API] Error listing rooms:', err);
    res.status(500).json({ error: 'Failed to list rooms' });
  }
});

// --- Colyseus monitor (dev only) ---
if (process.env.NODE_ENV !== 'production') {
  app.use('/colyseus', monitor());
}

// --- Serve static client files in production ---
if (process.env.NODE_ENV === 'production') {
  const clientDist = path.resolve(__dirname, '../../client/dist');
  app.use(express.static(clientDist));

  // SPA fallback
  app.get('*', (_req, res) => {
    res.sendFile(path.join(clientDist, 'index.html'));
  });
}

// --- Start server ---
httpServer.listen(PORT, () => {
  console.log(`\n🚀 Fart Raft Server listening on http://localhost:${PORT}`);
  console.log(`   WebSocket: ws://localhost:${PORT}`);
  if (process.env.NODE_ENV !== 'production') {
    console.log(`   Monitor:   http://localhost:${PORT}/colyseus\n`);
  }
});
