import express from "express";

import {
  getInnings,
  changeBowler,
  selectNewBatsman,
  getAvailableBowlers,
  getRemainingBatsmen,
  swapBatsmen,
  forceChangeBatsman,
  forceChangeBowler,
} from "../controllers/innings.controller.js";
import authMiddleware from "../middleware/auth.middleware.js";

const router = express.Router();

/**
 * GET INNINGS STATE
 */
router.get("/:inningsId", authMiddleware, getInnings);
router.get("/:inningsId/remaining-batsmen", authMiddleware, getRemainingBatsmen);

router.get("/:inningsId/bowlers", authMiddleware, getAvailableBowlers);

/**
 * CHANGE BOWLER (after over end)
 */
router.post("/change-bowler", authMiddleware, changeBowler);

/**
 * SELECT NEW BATSMAN (after wicket)
 */
router.post("/new-batsman", authMiddleware, selectNewBatsman);
router.post("/swap-batsmen",authMiddleware, swapBatsmen);
router.post("/change-bowler-force", authMiddleware,forceChangeBowler);

router.post("/change-batsman-force",authMiddleware, forceChangeBatsman);



export default router;
