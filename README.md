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
