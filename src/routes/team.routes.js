import express from "express";
import auth from "../middleware/auth.middleware.js";
import {
  createTeam,
  getTeamsByGroup,
  updateTeam,
  deleteTeam,
  getTeamsByTournament,
} from "../controllers/team.controller.js";
import upload from "../utils/uploader.js";

const router = express.Router();

router.post("/", auth, upload.single("logo"), createTeam);
router.get("/group/:groupId", auth, getTeamsByGroup);
router.get("/tournament/:tournamentId", auth, getTeamsByTournament);

router.put("/:id", auth, upload.single("logo"), updateTeam);
router.delete("/:id", auth, deleteTeam);

export default router;
