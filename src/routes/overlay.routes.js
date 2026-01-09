import express from "express";
import { controlOverlay } from "../controllers/overlay.controller.js";

const router = express.Router();

/*
POST /api/overlay/control
*/
router.post("/control", controlOverlay);

export default router;
