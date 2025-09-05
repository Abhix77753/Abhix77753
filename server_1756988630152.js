const WebSocket = require("ws");
const wss = new WebSocket.Server({ port: 8080 });

let waiting = null;

wss.on("connection", (ws) => {
  if (waiting == null) {
    waiting = ws;
    ws.partner = null;
    ws.send("Waiting for a partner...");
  } else {
    ws.partner = waiting;
    waiting.partner = ws;
    ws.send("Connected to stranger!");
    waiting.send("Connected to stranger!");
    waiting = null;
  }

  ws.on("message", (msg) => {
    if (ws.partner) ws.partner.send(msg.toString());
  });

  ws.on("close", () => {
    if (ws.partner) ws.partner.send("Stranger disconnected.");
    if (waiting === ws) waiting = null;
  });
});

console.log("Server running on port 8080");