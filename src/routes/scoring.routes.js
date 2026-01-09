import express from "express";
import auth from "../middleware/auth.middleware.js";
import { addBall, undoLastBall } from "../controllers/scoring.controller.js";

const router = express.Router();

router.post("/ball", auth, addBall);
router.post("/undo", auth, undoLastBall);

export default router;
