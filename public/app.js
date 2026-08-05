const messages = document.querySelector('#messages');
const form = document.querySelector('#composer');
const text = document.querySelector('#text');
const name = document.querySelector('#name');
const status = document.querySelector('#status');
const online = document.querySelector('#online');
const dot = document.querySelector('#dot');
const privacyToggle = document.querySelector('#privacy-toggle');
const popout = document.querySelector('#popout');
let socket;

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
  socket.onopen = () => { status.textContent = 'Connected — messages arrive instantly.'; dot.classList.add('active'); socket.send(JSON.stringify({ type: 'identify', author: name.value.trim() || 'Guest' })); };
  socket.onmessage = ({ data }) => {
    const event = JSON.parse(data);
    if (event.type === 'history') event.messages.forEach(render);
    if (event.type === 'message') render(event.message);
    if (event.type === 'presence') online.textContent = `${event.count} online`;
  };
  socket.onclose = () => { status.textContent = 'Reconnecting…'; dot.classList.remove('active'); online.textContent = 'Offline'; setTimeout(connect, 1500); };
}
name.addEventListener('change', () => socket?.readyState === WebSocket.OPEN && socket.send(JSON.stringify({ type: 'identify', author: name.value.trim() || 'Guest' })));
form.addEventListener('submit', (event) => { event.preventDefault(); const body = text.value.trim(); if (!body || socket?.readyState !== WebSocket.OPEN) return; socket.send(JSON.stringify({ type: 'message', text: body })); text.value = ''; text.focus(); });
privacyToggle.addEventListener('click', () => setPrivacy(!document.body.classList.contains('privacy-on')));
popout.addEventListener('click', () => window.open('/?window=1', 'relay-window', 'popup,width=440,height=640'));
document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape') setPrivacy(true);
});
if (new URLSearchParams(location.search).has('window')) document.body.classList.add('window-mode');
connect();
