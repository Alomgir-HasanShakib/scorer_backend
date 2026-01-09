import express from "express";
import auth from "../middleware/auth.middleware.js";
import {
  createTournament,
  getMyTournaments,
  getTournament,
  deleteTournament,
} from "../controllers/tournament.controller.js";

const router = express.Router();

router.post("/", auth, createTournament);
router.get("/", auth, getMyTournaments);
router.get("/:id", auth, getTournament);
router.delete("/:id", auth, deleteTournament);

export default router;
