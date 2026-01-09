import express from "express";
import auth from "../middleware/auth.middleware.js";
import {
  createGroup,
  getGroups,
  deleteGroup,
} from "../controllers/group.controller.js";

const router = express.Router();

router.post("/", auth, createGroup);
router.get("/:tournamentId", auth, getGroups);
router.delete("/:id", auth, deleteGroup);

export default router;
