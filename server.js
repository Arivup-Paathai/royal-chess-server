const http = require("http");
const WebSocket = require("ws");

const PORT = process.env.PORT || 10000;

const server = http.createServer((req, res) => {
  res.writeHead(200);
  res.end("Royal Chess Server Running");
});

const wss = new WebSocket.Server({ server });

const rooms = {};

function send(ws, payload) {
  if (!ws || ws.readyState !== WebSocket.OPEN) return;
  ws.send(JSON.stringify(payload));
}

wss.on("connection", (ws) => {
  let joinedRoomCode = null;
  let joinedRole = null;

  ws.on("message", (msg) => {
    let data;

    try {
      data = JSON.parse(msg);
    } catch {
      send(ws, { type: "error", message: "Invalid message format" });
      return;
    }

    if (data.type === "create-room") {
      const roomCode = String(data.room || "").toUpperCase().trim();
      const hostName = String(data.hostName || "Host").trim();

      if (!roomCode) {
        send(ws, { type: "error", message: "Invalid room code" });
        return;
      }

      if (rooms[roomCode]) {
        send(ws, { type: "error", message: "Room already exists" });
        return;
      }

      rooms[roomCode] = {
        host: ws,
        guest: null,
        hostName,
        guestName: "",
      };

      joinedRoomCode = roomCode;
      joinedRole = "host";

      send(ws, {
        type: "room-created",
        room: roomCode,
      });

      return;
    }

    if (data.type === "join-room") {
      const roomCode = String(data.room || "").toUpperCase().trim();
      const guestName = String(data.guestName || "Guest").trim();

      if (!roomCode) {
        send(ws, { type: "error", message: "Invalid room code" });
        return;
      }

      const room = rooms[roomCode];

      if (!room) {
        send(ws, { type: "error", message: "Room not found" });
        return;
      }

      if (room.guest) {
        send(ws, { type: "error", message: "Room is full" });
        return;
      }

      room.guest = ws;
      room.guestName = guestName;

      joinedRoomCode = roomCode;
      joinedRole = "guest";

      send(ws, {
        type: "room-joined",
        room: roomCode,
        hostName: room.hostName || "Host",
      });

      send(room.host, {
        type: "player-joined",
        room: roomCode,
        guestName: room.guestName || "Guest",
      });

      send(room.host, {
        type: "room-ready",
        room: roomCode,
        guestName: room.guestName || "Guest",
      });

      return;
    }

    if (data.type === "move") {
      const roomCode = String(data.room || "").toUpperCase().trim();
      const room = rooms[roomCode];
      if (!room) return;

      if (ws === room.host && room.guest) {
        send(room.guest, {
          type: "move",
          room: roomCode,
          move: data.move,
        });
      } else if (ws === room.guest && room.host) {
        send(room.host, {
          type: "move",
          room: roomCode,
          move: data.move,
        });
      }

      return;
    }
  });

  ws.on("close", () => {
    if (!joinedRoomCode || !joinedRole) return;

    const room = rooms[joinedRoomCode];
    if (!room) return;

    if (joinedRole === "host") {
      if (room.guest) {
        send(room.guest, {
          type: "opponent-left",
          room: joinedRoomCode,
        });
      }
      delete rooms[joinedRoomCode];
      return;
    }

    if (joinedRole === "guest") {
      if (room.host) {
        send(room.host, {
          type: "opponent-left",
          room: joinedRoomCode,
        });
      }
      room.guest = null;
      room.guestName = "";
    }
  });
});

server.listen(PORT, () => {
  console.log("Chess server running on port", PORT);
});
