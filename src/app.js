import express from "express";
import cors from "cors";

import authRoutes from "./routes/auth.routes.js";
import tournamentRoutes from "./routes/tournament.routes.js";
import groupRoutes from "./routes/group.routes.js";
import teamRoutes from "./routes/team.routes.js";
import playerRoutes from "./routes/player.routes.js";
import matchRoutes from "./routes/match.routes.js";
import scoringRoutes from "./routes/scoring.routes.js";
import inningsRoutes from "./routes/innings.routes.js";
import overlayRoutes from "./routes/overlay.routes.js";

const app = express();

app.use(
  cors({
    origin: true, // 🔥 allow ALL origins dynamically
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization", "X-Requested-With"],
    credentials: false,
  })
);
app.use(express.json());

app.use("/api/auth", authRoutes);
app.use("/api/tournaments", tournamentRoutes);
app.use("/api/groups", groupRoutes);
app.use("/api/teams", teamRoutes);
app.use("/api/players", playerRoutes);
app.use("/api/matches", matchRoutes);
app.use("/api/scoring", scoringRoutes);
app.use("/api/innings", inningsRoutes);
app.get("/health", (req, res) => {
  res.send("OK");
});

app.use("/api/overlay", overlayRoutes);

export default app;
