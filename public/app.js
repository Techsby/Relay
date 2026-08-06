const messages = document.querySelector('#messages');
const form = document.querySelector('#composer');
const text = document.querySelector('#text');
const name = document.querySelector('#name');
const status = document.querySelector('#status');
const online = document.querySelector('#online');
const dot = document.querySelector('#dot');
const privacyToggle = document.querySelector('#privacy-toggle');
const popout = document.querySelector('#popout');
const themeToggle = document.querySelector('#theme-toggle');
let socket;
let reconnectTimer;

const profileKey = 'relay.profile';
const themeKey = 'relay.theme';
let existingProfile;
try { existingProfile = JSON.parse(localStorage.getItem(profileKey) || 'null'); } catch { existingProfile = null; }
function createUserId() {
  if (globalThis.crypto?.randomUUID) return globalThis.crypto.randomUUID();
  return `relay-${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;
}
const profile = existingProfile || { id: createUserId(), name: 'Guest' };
name.value = profile.name;

function saveProfile() {
  profile.name = name.value.trim().slice(0, 32) || 'Guest';
  name.value = profile.name;
  localStorage.setItem(profileKey, JSON.stringify(profile));
}

function setTheme(theme) {
  const isDark = theme === 'dark';
  document.body.classList.toggle('dark-theme', isDark);
  themeToggle.setAttribute('aria-pressed', String(isDark));
  themeToggle.textContent = isDark ? 'Light mode' : 'Dark mode';
  localStorage.setItem(themeKey, isDark ? 'dark' : 'light');
}

function setPrivacy(enabled) {
  document.body.classList.toggle('privacy-on', enabled);
  privacyToggle.setAttribute('aria-pressed', String(enabled));
  privacyToggle.textContent = enabled ? 'Show messages' : 'Mask messages';
  status.textContent = enabled ? 'Messages are masked. Click one to reveal it.' : 'Messages are visible.';
}

function render(message) {
  if (document.querySelector(`[data-id="${message.id}"]`)) return;
  const node = document.createElement('article');
  node.className = `message ${message.author === name.value.trim() ? 'mine' : ''}`;
  node.dataset.id = message.id;
  const time = new Date(message.sentAt).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  node.innerHTML = `<div class="message-meta"><strong></strong><time></time></div><p></p>`;
  node.querySelector('strong').textContent = message.author;
  node.querySelector('time').textContent = time;
  node.querySelector('p').textContent = message.text;
  node.addEventListener('click', () => {
    if (document.body.classList.contains('privacy-on')) node.classList.toggle('revealed');
  });
  messages.append(node);
  messages.scrollTop = messages.scrollHeight;
}
function connect() {
  socket = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws`);
  socket.onopen = () => { status.textContent = 'Connected — messages arrive instantly.'; dot.classList.add('active'); socket.send(JSON.stringify({ type: 'identify', id: profile.id, author: profile.name })); };
  socket.onmessage = ({ data }) => {
    let event;
    try { event = JSON.parse(data); } catch { return; }
    if (event.type === 'history') event.messages.forEach(render);
    if (event.type === 'message') render(event.message);
    if (event.type === 'presence') online.textContent = `${event.count} online`;
    if (event.type === 'error') status.textContent = event.message;
  };
  socket.onclose = () => { status.textContent = 'Reconnecting…'; dot.classList.remove('active'); online.textContent = 'Offline'; clearTimeout(reconnectTimer); reconnectTimer = setTimeout(connect, 1500); };
}
name.addEventListener('change', () => {
  saveProfile();
  if (socket?.readyState === WebSocket.OPEN) socket.send(JSON.stringify({ type: 'identify', id: profile.id, author: profile.name }));
});
form.addEventListener('submit', (event) => { event.preventDefault(); const body = text.value.trim(); if (!body || socket?.readyState !== WebSocket.OPEN) return; socket.send(JSON.stringify({ type: 'message', text: body })); text.value = ''; text.focus(); });
privacyToggle.addEventListener('click', () => setPrivacy(!document.body.classList.contains('privacy-on')));
popout.addEventListener('click', () => window.open('/?window=1', 'relay-window', 'popup,width=440,height=640'));
themeToggle.addEventListener('click', () => setTheme(document.body.classList.contains('dark-theme') ? 'light' : 'dark'));
document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape') setPrivacy(true);
});
if (new URLSearchParams(location.search).has('window')) document.body.classList.add('window-mode');
setTheme(localStorage.getItem(themeKey) || (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'));
connect();
