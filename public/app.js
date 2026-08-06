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
const soundToggle = document.querySelector('#sound-toggle');
const testSound = document.querySelector('#test-sound');
const alertBell = document.querySelector('#alert-bell');
const alertCount = document.querySelector('#alert-count');
const privateAlert = document.querySelector('#private-alert');
const privateAlertText = document.querySelector('#private-alert-text');
const showPrivateMessages = document.querySelector('#show-private-messages');
let socket;
let reconnectTimer;
let audioContext;
let privateAlertCount = 0;

const profileKey = 'relay.profile';
const themeKey = 'relay.theme';
const soundKey = 'relay.sound';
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

function soundEnabled() {
  return localStorage.getItem(soundKey) !== 'off';
}

function setSound(enabled) {
  localStorage.setItem(soundKey, enabled ? 'on' : 'off');
  soundToggle.setAttribute('aria-pressed', String(enabled));
  soundToggle.textContent = enabled ? 'Sound on' : 'Sound off';
}

async function unlockSound() {
  if (!audioContext && globalThis.AudioContext) audioContext = new AudioContext();
  await audioContext?.resume();
}

function playMessageSound(important = false) {
  if (!soundEnabled() || !audioContext || audioContext.state !== 'running') return;
  const now = audioContext.currentTime;
  const oscillator = audioContext.createOscillator();
  const gain = audioContext.createGain();
  oscillator.type = 'sine';
  oscillator.frequency.setValueAtTime(important ? 880 : 660, now);
  if (important) oscillator.frequency.setValueAtTime(1175, now + 0.12);
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(0.08, now + 0.01);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + (important ? 0.32 : 0.16));
  oscillator.connect(gain).connect(audioContext.destination);
  oscillator.start(now);
  oscillator.stop(now + (important ? 0.34 : 0.18));
}

function clearPrivateAlert() {
  privateAlertCount = 0;
  alertCount.textContent = '0';
  alertBell.hidden = true;
  privateAlert.hidden = true;
  document.title = 'Relay';
}

function raisePrivateAlert() {
  privateAlertCount += 1;
  alertCount.textContent = String(privateAlertCount);
  alertBell.hidden = false;
  alertBell.setAttribute('aria-label', `Show ${privateAlertCount} new private message${privateAlertCount === 1 ? '' : 's'}`);
  privateAlertText.textContent = `${privateAlertCount} new masked message${privateAlertCount === 1 ? '' : 's'} — click to reveal`;
  privateAlert.hidden = false;
  document.title = `(${privateAlertCount}) Relay`;
}

function getGifUrl(text) {
  try {
    const url = new URL(text);
    return url.protocol.startsWith('http') && /\.gif$/i.test(url.pathname) ? url.href : null;
  } catch { return null; }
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
  const mine = message.userId ? message.userId === profile.id : message.author === name.value.trim();
  node.className = `message ${mine ? 'mine' : ''}`;
  node.dataset.id = message.id;
  const time = new Date(message.sentAt).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  node.innerHTML = `<div class="message-meta"><strong></strong><time></time></div><p></p>`;
  node.querySelector('strong').textContent = message.author;
  node.querySelector('time').textContent = time;
  const body = node.querySelector('p');
  const gifUrl = getGifUrl(message.text);
  if (gifUrl) {
    body.textContent = 'Shared a GIF';
    const gif = document.createElement('img');
    gif.className = 'gif';
    gif.src = gifUrl;
    gif.alt = `${message.author} shared a GIF`;
    gif.loading = 'lazy';
    gif.referrerPolicy = 'no-referrer';
    node.append(gif);
  } else body.textContent = message.text;
  node.addEventListener('click', () => {
    if (document.body.classList.contains('privacy-on')) node.classList.toggle('revealed');
  });
  messages.append(node);
  messages.scrollTop = messages.scrollHeight;
  return mine;
}
function connect() {
  socket = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws`);
  socket.onopen = () => { status.textContent = 'Connected — messages arrive instantly.'; dot.classList.add('active'); socket.send(JSON.stringify({ type: 'identify', id: profile.id, author: profile.name })); };
  socket.onmessage = ({ data }) => {
    let event;
    try { event = JSON.parse(data); } catch { return; }
    if (event.type === 'history') event.messages.forEach(render);
    if (event.type === 'message') {
      const mine = render(event.message);
      if (!mine) {
        const privateMode = document.body.classList.contains('privacy-on');
        if (privateMode) raisePrivateAlert();
        playMessageSound(privateMode);
      }
    }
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
privacyToggle.addEventListener('click', () => { setPrivacy(!document.body.classList.contains('privacy-on')); if (!document.body.classList.contains('privacy-on')) clearPrivateAlert(); });
popout.addEventListener('click', () => window.open('/?window=1', 'relay-window', 'popup,width=440,height=640'));
themeToggle.addEventListener('click', () => setTheme(document.body.classList.contains('dark-theme') ? 'light' : 'dark'));
soundToggle.addEventListener('click', () => { unlockSound(); setSound(!soundEnabled()); });
alertBell.addEventListener('click', () => { setPrivacy(false); clearPrivateAlert(); });
showPrivateMessages.addEventListener('click', () => { setPrivacy(false); clearPrivateAlert(); });
testSound.addEventListener('click', async () => { await unlockSound(); playMessageSound(true); });
document.addEventListener('pointerdown', () => { void unlockSound(); }, { once: true });
document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape') setPrivacy(true);
});
if (new URLSearchParams(location.search).has('window')) document.body.classList.add('window-mode');
setTheme(localStorage.getItem(themeKey) || (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'));
setSound(soundEnabled());
connect();
