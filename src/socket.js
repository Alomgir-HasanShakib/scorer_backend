import { Server } from "socket.io";
import mongoose from "mongoose";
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
      try {
        if (!mongoose.Types.ObjectId.isValid(matchId)) {
          console.log("Invalid matchId:", matchId);
          return;
        }

        socket.join(matchId);
        console.log(`Socket ${socket.id} joined match ${matchId}`);

        const innings = await Innings.findOne({
          matchId,
          status: "live",
        }).sort({ inningsNo: -1 });

        if (!innings) return;

        // ✅ single source of truth (scoreboard)
        await emitScoreUpdate(matchId, innings._id);
      } catch (err) {
        console.error("join:match error", err);
      }
    });

    /* ================= SHOW OVERLAY ================= */
    socket.on("overlay:show", ({ matchId, type, payload }) => {
      if (!mongoose.Types.ObjectId.isValid(matchId)) return;

      io.to(matchId).emit("overlay:show", {
        type, // e.g. NEW_BATSMAN, PLAYING_XI
        payload, // optional data
      });
    });

    /* ================= HIDE OVERLAY ================= */
    socket.on("overlay:hide", ({ matchId }) => {
      if (!mongoose.Types.ObjectId.isValid(matchId)) return;

      io.to(matchId).emit("overlay:hide");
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
