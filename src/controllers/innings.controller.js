import mongoose from "mongoose";
import Innings from "../models/Innings.model.js";
import PlayerModel from "../models/Player.model.js";

import PlayerMatchStats from "../models/PlayerMatchStats.model.js";
import { emitScoreUpdate } from "../utils/emitScoreUpdate.js";

/**
 * CHANGE BOWLER (NO CONSECUTIVE OVERS)
 */
export const changeBowler = async (req, res) => {
  const { inningsId, bowlerId } = req.body;

  const innings = await Innings.findById(inningsId);
  if (!innings) return res.status(404).json({ message: "Innings not found" });

  if (innings.currentBowler)
    return res.status(400).json({ message: "Over not finished yet" });

  if (
    innings.lastOverBowler &&
    innings.lastOverBowler.toString() === bowlerId
  ) {
    return res
      .status(400)
      .json({ message: "Same bowler cannot bowl consecutive overs" });
  }

  innings.currentBowler = bowlerId;
  await innings.save();

  await PlayerMatchStats.updateOne(
    { matchId: innings.matchId, playerId: bowlerId },
    { $setOnInsert: { teamId: innings.bowlingTeam } },
    { upsert: true }
  );
  await emitScoreUpdate(innings.matchId, innings._id);

  res.json({ success: true });
};

/**
 * SELECT NEW BATSMAN (AFTER WICKET)
 */
export const selectNewBatsman = async (req, res) => {
  try {
    const { inningsId, batsmanId, position } = req.body;

    if (!position || !["striker", "nonStriker"].includes(position)) {
      return res.status(400).json({ message: "Invalid batting position" });
    }

    const innings = await Innings.findById(inningsId);
    if (!innings) return res.status(404).json({ message: "Innings not found" });

    // ---------- POSITION CHECK ----------
    if (position === "striker") {
      if (innings.striker)
        return res.status(400).json({ message: "Striker already exists" });

      innings.striker = batsmanId;
    }

    if (position === "nonStriker") {
      if (innings.nonStriker)
        return res.status(400).json({ message: "Non-striker already exists" });

      innings.nonStriker = batsmanId;
    }

    await innings.save();

    // ---------- INIT PLAYER STATS ----------
    await PlayerMatchStats.updateOne(
      { matchId: innings.matchId, playerId: batsmanId },
      { $setOnInsert: { teamId: innings.battingTeam } },
      { upsert: true }
    );

    await emitScoreUpdate(innings.matchId, innings._id);

    return res.json({ success: true });
  } catch (err) {
    console.error("Select batsman error:", err);
    return res.status(500).json({ message: "Failed to select batsman" });
  }
};

export const getInnings = async (req, res) => {
  try {
    const { inningsId } = req.params;

    const innings = await Innings.findById(inningsId)
      .populate("battingTeam", "name ")
      .populate("bowlingTeam", "name ")
      .populate("striker", "name")
      .populate("nonStriker", "name")
      .populate("currentBowler", "name")
      .populate("lastOverBowler", "name");

    if (!innings) {
      return res.status(404).json({
        success: false,
        message: "Innings not found",
      });
    }

    return res.json({
      success: true,
      data: innings,
    });
  } catch (err) {
    console.error("Get innings error:", err);
    return res.status(500).json({
      success: false,
      message: "Failed to fetch innings",
    });
  }
};

export const getAvailableBowlers = async (req, res) => {
  try {
    const { inningsId } = req.params;

    const innings = await Innings.findById(inningsId);
    if (!innings) return res.status(404).json({ message: "Innings not found" });

    const bowlers = await PlayerModel.find({
      teamId: innings.bowlingTeam,
      isActive: true,
    }).sort({ createdAt: 1 });

    const filtered = bowlers.filter((p) => {
      if (
        innings.lastOverBowler &&
        p._id.toString() === innings.lastOverBowler.toString()
      )
        return false;
      return true;
    });

    res.json({
      success: true,
      data: filtered,
    });
  } catch (err) {
    console.error("Available bowlers error:", err);
    res.status(500).json({ message: "Failed to fetch bowlers" });
  }
};

export const getRemainingBatsmen = async (req, res) => {
  try {
    const { inningsId } = req.params;

    const innings = await Innings.findById(inningsId);
    if (!innings) {
      return res.status(404).json({ message: "Innings not found" });
    }

    const battingTeamId = new mongoose.Types.ObjectId(innings.battingTeam);

    /* -----------------------------
       1. All batting team players
    ------------------------------ */
    const players = await PlayerModel.find({
      teamId: battingTeamId,
      $or: [{ isActive: true }, { isActive: { $exists: false } }],
    }).sort({ createdAt: 1 });

    /* -----------------------------
       2. Out players (safe)
    ------------------------------ */
    const outStats = await PlayerMatchStats.find({
      matchId: innings.matchId,
      "batting.isOut": true,
    }).select("playerId");

    const outPlayerIds = new Set(outStats.map((s) => s.playerId.toString()));

    console.log("Batting team:", innings.battingTeam);
    console.log(
      "Players:",
      players.map((p) => ({
        name: p.name,
        teamId: p.teamId,
      }))
    );
    /* -----------------------------
       3. Filter remaining batsmen
    ------------------------------ */
    const remaining = players.filter((p) => {
      const pid = p._id.toString();

      if (outPlayerIds.has(pid)) return false;

      if (innings.striker && pid === innings.striker.toString()) return false;

      if (innings.nonStriker && pid === innings.nonStriker.toString())
        return false;

      return true;
    });

    return res.json({
      success: true,
      data: remaining,
    });
  } catch (err) {
    console.error("Remaining batsmen error:", err);
    return res.status(500).json({
      success: false,
      message: "Failed to fetch batsmen",
    });
  }
};

export const swapBatsmen = async (req, res) => {
  try {
    const { inningsId } = req.body;

    const innings = await Innings.findById(inningsId);
    if (!innings) return res.status(404).json({ message: "Innings not found" });

    if (!innings.striker || !innings.nonStriker)
      return res.status(400).json({ message: "Both batsmen required" });

    // 🔁 SWAP
    [innings.striker, innings.nonStriker] = [
      innings.nonStriker,
      innings.striker,
    ];

    await innings.save();

    // 🔔 live update everywhere
    await emitScoreUpdate(innings.matchId, innings._id);

    return res.json({ success: true });
  } catch (err) {
    console.error("Swap batsmen error:", err);
    return res.status(500).json({ message: "Failed to swap batsmen" });
  }
};

export const forceChangeBowler = async (req, res) => {
  try {
    const { inningsId, bowlerId } = req.body;

    const innings = await Innings.findById(inningsId);
    if (!innings) return res.status(404).json({ message: "Innings not found" });

    innings.currentBowler = bowlerId;

    await innings.save();
    await emitScoreUpdate(innings.matchId, innings._id);

    return res.json({ success: true });
  } catch (err) {
    console.error("Force bowler change error:", err);
    return res.status(500).json({ message: "Failed to change bowler" });
  }
};

export const forceChangeBatsman = async (req, res) => {
  try {
    const { inningsId, batsmanId, position } = req.body;
    // position = "striker" | "nonStriker"

    const innings = await Innings.findById(inningsId);
    if (!innings) return res.status(404).json({ message: "Innings not found" });

    if (position === "striker") {
      innings.striker = batsmanId;
    } else {
      innings.nonStriker = batsmanId;
    }

    await innings.save();
    await emitScoreUpdate(innings.matchId, innings._id);

    return res.json({ success: true });
  } catch (err) {
    console.error("Force batsman change error:", err);
    return res.status(500).json({ message: "Failed to change batsman" });
  }
};
