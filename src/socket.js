import { Server } from "socket.io";
import Innings from "./models/Innings.model.js";
import { emitScoreUpdate } from "./utils/emitScoreUpdate.js";

let io;

export const initSocket = (httpServer) => {
  io = new Server(httpServer, {
    cors: {
      origin: "*",
      methods: ["GET", "POST"],
    },
  });

  io.on("connection", (socket) => {
    console.log("Socket connected:", socket.id);

    /* ================= JOIN MATCH ================= */
    socket.on("join:match", async (matchId) => {
      if (!matchId) return;

      socket.join(matchId);
      console.log(`Socket ${socket.id} joined match ${matchId}`);

      const innings = await Innings.findOne({
        matchId,
        status: "live",
      }).sort({ inningsNo: -1 });

      if (!innings) return;

      // ✅ single source of truth
      await emitScoreUpdate(matchId, innings._id);
    });

    /* ===== OVERLAY CONTROL ===== */
    socket.on("overlay:control", ({ matchId, overlay }) => {
      if (!matchId) return;

      io.to(matchId).emit("overlay:update", {
        activeOverlay: overlay || null,
      });
    });

    socket.on("disconnect", () => {
      console.log("Socket disconnected:", socket.id);
    });
  });

  return io;
};

export const getIO = () => {
  if (!io) throw new Error("Socket.io not initialized");
  return io;
};
