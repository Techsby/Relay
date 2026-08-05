const path = require('path');
const express = require('express');
const { WebSocketServer, WebSocket } = require('ws');

const app = express();
const port = Number(process.env.PORT || 3000);
const messages = [];
const clients = new Map();
let nextId = 1;

app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

app.get('/health', (_req, res) => res.json({ status: 'ok', clients: clients.size, messages: messages.length }));
app.get('/api/messages', (_req, res) => res.json(messages));

function broadcast(event) {
  const body = JSON.stringify(event);
  for (const socket of clients.keys()) {
    if (socket.readyState === WebSocket.OPEN) socket.send(body);
  }
}

function addMessage(author, text) {
  const message = { id: nextId++, author, text, sentAt: new Date().toISOString() };
  messages.push(message);
  if (messages.length > 100) messages.shift();
  broadcast({ type: 'message', message });
  return message;
}

app.post('/api/messages', (req, res) => {
  const author = String(req.body?.author || 'Guest').trim().slice(0, 32);
  const text = String(req.body?.text || '').trim().slice(0, 1000);
  if (!text) return res.status(400).json({ error: 'Message text is required.' });
  res.status(201).json(addMessage(author || 'Guest', text));
});

const server = app.listen(port, () => console.log(`Relay Messenger listening on ${port}`));
// Surface startup failures cleanly instead of leaving an unhandled event error.
server.on('error', (error) => {
  console.error(`Relay Messenger could not listen on port ${port}: ${error.message}`);
  process.exitCode = 1;
});
const wss = new WebSocketServer({ server, path: '/ws' });

wss.on('connection', (socket) => {
  clients.set(socket, 'Guest');
  socket.send(JSON.stringify({ type: 'history', messages }));
  broadcast({ type: 'presence', count: clients.size });

  socket.on('message', (raw) => {
    try {
      const data = JSON.parse(raw.toString());
      if (data.type === 'identify') {
        clients.set(socket, String(data.author || 'Guest').trim().slice(0, 32) || 'Guest');
      }
      if (data.type === 'message') {
        const author = clients.get(socket) || 'Guest';
        const text = String(data.text || '').trim().slice(0, 1000);
        if (text) addMessage(author, text);
      }
    } catch { socket.send(JSON.stringify({ type: 'error', message: 'Invalid message payload.' })); }
  });
  socket.on('close', () => { clients.delete(socket); broadcast({ type: 'presence', count: clients.size }); });
});
