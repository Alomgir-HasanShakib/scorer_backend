import express from "express";
import auth from "../middleware/auth.middleware.js";
import {
  addPlayer,
  getPlayers,
  updatePlayer,
  removePlayer,
} from "../controllers/player.controller.js";
import upload from "../utils/uploader.js";

const router = express.Router();

router.post("/", auth, upload.single("image"), addPlayer);
router.get("/team/:teamId", auth, getPlayers);
router.put("/:id", auth, upload.single("image"), updatePlayer);
router.delete("/:id", auth, removePlayer);

export default router;
