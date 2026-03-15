const http = require("http");
const WebSocket = require("ws");

const PORT = process.env.PORT || 10000;

const server = http.createServer((req, res) => {
  res.writeHead(200);
  res.end("Royal Chess Server Running");
});

const wss = new WebSocket.Server({ server });

const rooms = {};

wss.on("connection", (ws) => {
  ws.on("message", (msg) => {
    const data = JSON.parse(msg);

    if (data.type === "create-room") {
      rooms[data.room] = { host: ws };
    }

    if (data.type === "join-room") {
      if (rooms[data.room]) {
        rooms[data.room].guest = ws;
      }
    }

    if (data.type === "move") {
      const room = rooms[data.room];
      if (!room) return;

      if (ws === room.host && room.guest) {
        room.guest.send(JSON.stringify(data));
      }

      if (ws === room.guest && room.host) {
        room.host.send(JSON.stringify(data));
      }
    }
  });
});

server.listen(PORT, () => {
  console.log("Chess server running on port", PORT);
});
