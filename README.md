# Relay Messenger

A small real-time chat app built with Express and WebSockets. Messages are kept in memory while the server is running.

## Run locally

```sh
npm install
npm start
```

Open [http://localhost:3000](http://localhost:3000). Set `PORT` to use a different port, for example `PORT=3001 npm start`.

## Run with Docker

```sh
docker compose up --build
```

The service is available at [http://localhost:3000](http://localhost:3000).

## Windows: Podman or Rancher Desktop

The included `compose.yaml` is compatible with Docker Compose, Podman Compose, and Rancher Desktop.

### Podman Desktop / Podman Compose

In PowerShell, from this folder:

```powershell
podman compose up --build -d
```

Open `http://localhost:3000` on the Windows machine. To let colleagues on the same office network connect, run `ipconfig`, then share `http://<IPv4-address>:3000`. The office firewall/network must allow inbound TCP port 3000.

### Rancher Desktop

Enable its container runtime, then run the same Compose command in PowerShell (or use Rancher Desktop's Compose UI):

```powershell
docker compose up --build -d
```

To stop the service later, run `podman compose down` or `docker compose down`, matching the runtime you started it with.

> This is a LAN chat service: use it only on a trusted network. For company-wide or internet access, deploy behind your organization's approved HTTPS gateway and authentication.

## Compact and private use

Use **Open window** to launch a compact chat popup. **Mask messages** hides message text until a message is clicked; pressing `Esc` enables masking immediately.

Each browser remembers its display name and identity. Multiple Relay tabs for the same browser count as one person online.

Paste a direct HTTPS link ending in `.gif` to embed it in the chat. Relay plays a short message chime after the browser has received an initial click; use **Sound on/off** to control it and **Test sound** to confirm your browser permits audio. While messages are masked, new incoming messages trigger an emphasized chime, header bell count, and a prominent **Private alert** banner that reveals the chat when clicked.
