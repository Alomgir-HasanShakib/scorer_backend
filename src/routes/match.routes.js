import express from "express";
import auth from "../middleware/auth.middleware.js";
import {
  createMatch,
  getMatchesByTournament,
  getMatch,
  startMatch,
  endMatch,
  startSecondInnings,
  getCurrentScore,
  getBattingCard,
  getBowlingCard,
} from "../controllers/match.controller.js";
import { getMatchSummary } from "../controllers/matchSummary.controller.js";

const router = express.Router();

router.post("/", auth, createMatch);
router.post("/:matchId/second-innings", auth, startSecondInnings);

router.get("/:id/summary", getMatchSummary);

router.get("/:matchId/current-score", auth, getCurrentScore);
router.get("/:matchId/batting-card", auth, getBattingCard);
router.get("/:matchId/bowling-card", auth, getBowlingCard);
router.get("/tournament/:tournamentId", auth, getMatchesByTournament);
router.get("/:id", getMatch); // public
router.patch("/:id/start", auth, startMatch);
router.patch("/:id/end", auth, endMatch);

export default router;
