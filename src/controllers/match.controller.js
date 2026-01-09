import mongoose from "mongoose";
import Match from "../models/Match.model.js";
import Team from "../models/Team.model.js";
import Innings from "../models/Innings.model.js";
import PlayerMatchStats from "../models/PlayerMatchStats.model.js";
import { nanoid } from "nanoid";
import { success, error } from "../utils/response.js";
import { emitScoreUpdate } from "../utils/emitScoreUpdate.js";

export const createMatch = async (req, res) => {
  try {
    const { tournamentId, teamA, teamB, overs } = req.body;

    if (!tournamentId || !teamA || !teamB || !overs)
      return error(res, "Missing required fields", 400);

    if (teamA === teamB) return error(res, "Teams cannot be same", 400);

    const [a, b] = await Promise.all([
      Team.findById(teamA),
      Team.findById(teamB),
    ]);

    if (!a || !b) return error(res, "Team not found", 404);

    const match = await Match.create({
      ...req.body,
      scorerKey: nanoid(10),
    });

    return success(res, match, "Match created");
  } catch (err) {
    console.error(err);
    return error(res);
  }
};

export const getMatchesByTournament = async (req, res) => {
  try {
    const matches = await Match.find({
      tournamentId: req.params.tournamentId,
    })
      .populate("teamA", "name shortName logo")
      .populate("teamB", "name shortName logo");

    return success(res, matches);
  } catch (err) {
    console.error(err);
    return error(res);
  }
};

export const getMatch = async (req, res) => {
  try {
    const match = await Match.findById(req.params.id)
      .populate("teamA", "name shortName logo")
      .populate("teamB", "name shortName logo")
      .sort({ createdAt: -1 });

    if (!match) {
      return res.status(404).json({
        success: false,
        message: "Match not found",
      });
    }

    return res.json({
      success: true,
      data: match,
    });
  } catch (err) {
    console.error(err);
    return res.status(500).json({
      success: false,
      message: "Failed to fetch match",
    });
  }
};

export const startMatch = async (req, res) => {
  try {
    const matchId = req.params.id;
    const { battingTeam, bowlingTeam, striker, nonStriker, bowler } = req.body;

    if (!battingTeam || !bowlingTeam || !striker || !nonStriker || !bowler)
      return res.status(400).json({ message: "All fields required" });

    const match = await Match.findById(matchId);
    if (!match) return res.status(404).json({ message: "Match not found" });
    if (match.status === "live")
      return res.status(400).json({ message: "Match already started" });

    const innings = await Innings.create({
      matchId,
      inningsNo: 1,
      battingTeam,
      bowlingTeam,
      score: 0,
      wickets: 0,
      overs: 0,
      balls: 0,
      striker,
      nonStriker,
      currentBowler: bowler,
      thisOver: [],
    });

    match.status = "live";
    await match.save();

    // init stats for players involved
    await PlayerMatchStats.insertMany(
      [
        { matchId, playerId: striker, teamId: battingTeam },
        { matchId, playerId: nonStriker, teamId: battingTeam },
        { matchId, playerId: bowler, teamId: bowlingTeam },
      ],
      { ordered: false }
    );
    await emitScoreUpdate(matchId, innings._id);

    return res.json({
      success: true,
      data: {
        inningsId: innings._id,
        inningsNo: innings.inningsNo,
      },
    });
  } catch (err) {
    console.error("Start match error:", err);
    res.status(500).json({ message: "Failed to start match" });
  }
};
export const endMatch = async (req, res) => {
  try {
    const match = await Match.findByIdAndUpdate(
      req.params.id,
      { status: "completed" },
      { new: true }
    );
    return success(res, match, "Match ended");
  } catch (err) {
    console.error(err);
    return error(res);
  }
};

export const startSecondInnings = async (req, res) => {
  try {
    const { matchId } = req.params;

    const match = await Match.findById(matchId);
    if (!match) {
      return res.status(404).json({ message: "Match not found" });
    }

    const existing = await Innings.findOne({ matchId, inningsNo: 2 });
    if (existing) {
      return res.status(400).json({
        message: "Second innings already started",
      });
    }

    const firstInnings = await Innings.findOne({
      matchId,
      inningsNo: 1,
      status: "completed",
    });

    if (!firstInnings) {
      return res.status(400).json({
        message: "First innings not completed",
      });
    }

    const second = await Innings.create({
      matchId,
      inningsNo: 2,
      battingTeam: firstInnings.bowlingTeam,
      bowlingTeam: firstInnings.battingTeam,
      score: 0,
      wickets: 0,
      oversPlayed: 0,
      balls: 0,
      striker: null,
      nonStriker: null,
      currentBowler: null,
      thisOver: [],
      status: "live",
    });

    // 🔥 MATCH LEVEL UPDATE (CRITICAL)
    match.currentInnings = 2;
    match.status = "live";
    match.target = firstInnings.score + 1;
    await match.save();

    await emitScoreUpdate(matchId, second._id);

    return res.json({
      success: true,
      data: second,
    });
  } catch (err) {
    console.error("Start second innings error:", err);
    return res.status(500).json({
      message: "Failed to start second innings",
    });
  }
};

/* ======================================================
   GET CURRENT SCORE (SINGLE SOURCE OF TRUTH)
   SAME PAYLOAD AS SOCKET / OBS OVERLAY
====================================================== */
export const getCurrentScore = async (req, res) => {
  try {
    const { matchId } = req.params;

    /* ======================================================
       1️⃣ FIND LATEST INNINGS (LIVE OR COMPLETED)
    ====================================================== */
    const innings = await Innings.findOne({ matchId }).sort({
      inningsNo: -1,
    });

    const match = await Match.findById(matchId);
    if (!match) {
      return res.status(404).json({ success: false });
    }

    /* ======================================================
       2️⃣ NO INNINGS AT ALL (MATCH NOT STARTED)
    ====================================================== */
    if (!innings) {
      return res.json({
        success: true,
        data: {
          matchId,
          matchStatus: match.status,

          inningsId: null,
          inningsNo: null,
          inningsStatus: null,

          battingTeam: null,
          bowlingTeam: null,
          batsmen: [],
          bowler: null,
          thisOver: [],

          currentRunRate: "0.00",

          target: null,
          remainingRuns: null,
          remainingBalls: null,
          requiredRunRate: null,

          isChasing: false,
          targetAchieved: false,
          matchDecided: false,
          canEndMatch: false,
        },
      });
    }

    /* ======================================================
       3️⃣ POPULATE CORE DATA
    ====================================================== */
    const populatedInnings = await Innings.findById(innings._id)
      .populate("striker", "name image")
      .populate("nonStriker", "name image")
      .populate("currentBowler", "name image");

    const battingTeam = await Team.findById(
      populatedInnings.battingTeam
    ).select("name shortName logo");

    const bowlingTeam = await Team.findById(
      populatedInnings.bowlingTeam
    ).select("name shortName logo");

    /* ======================================================
       4️⃣ BALLS & RUN RATE
    ====================================================== */
    const ballsPlayed =
      populatedInnings.oversPlayed * 6 + populatedInnings.balls;

    const currentRunRate =
      ballsPlayed > 0
        ? ((populatedInnings.score / ballsPlayed) * 6).toFixed(2)
        : "0.00";

    /* ======================================================
       5️⃣ TARGET / CHASE LOGIC
    ====================================================== */
    let target = null;
    let remainingRuns = null;
    let remainingBalls = null;
    let requiredRunRate = null;

    let isChasing = false;
    let targetAchieved = false;

    if (populatedInnings.inningsNo === 2) {
      isChasing = true;

      const firstInnings = await Innings.findOne({
        matchId,
        inningsNo: 1,
        status: "completed",
      });

      if (firstInnings) {
        target = firstInnings.score + 1;

        const totalBalls = match.overs * 6;
        remainingBalls = Math.max(totalBalls - ballsPlayed, 0);
        remainingRuns = Math.max(target - populatedInnings.score, 0);

        requiredRunRate =
          remainingBalls > 0
            ? ((remainingRuns / remainingBalls) * 6).toFixed(2)
            : "0.00";

        targetAchieved = populatedInnings.score >= target;
      }
    }

    /* ======================================================
       6️⃣ MATCH DECISION (ICC SAFE)
    ====================================================== */
    const inningsNaturallyCompleted =
      populatedInnings.wickets >= 10 || ballsPlayed >= match.overs * 6;

    const matchDecided =
      (isChasing && targetAchieved) || inningsNaturallyCompleted;

    const canEndMatch = matchDecided && match.status !== "completed";

    /* ======================================================
       7️⃣ BATSMAN STATS
    ====================================================== */
    const batsmanStats = await PlayerMatchStats.find({
      matchId,
      playerId: {
        $in: [
          populatedInnings.striker?._id,
          populatedInnings.nonStriker?._id,
        ].filter(Boolean),
      },
    });

    const mapBatsman = (player, onStrike) => {
      if (!player) return null;

      const stat = batsmanStats.find(
        (s) => s.playerId.toString() === player._id.toString()
      );

      const runs = stat?.batting?.runs || 0;
      const balls = stat?.batting?.ballsFaced || 0;
      const fours = stat?.batting?.fours || 0;
      const sixes = stat?.batting?.sixes || 0;

      return {
        id: player._id,
        name: player.name,
        image: player.image || null,
        runs,
        balls,
        fours,
        sixes,
        strikeRate: balls ? ((runs / balls) * 100).toFixed(1) : "0.0",
        onStrike,
      };
    };

    /* ======================================================
       8️⃣ FINAL PAYLOAD (🔥 SINGLE SOURCE OF TRUTH)
    ====================================================== */
    const payload = {
      matchId,
      matchStatus: match.status,

      inningsId: populatedInnings._id,
      inningsNo: populatedInnings.inningsNo,
      inningsStatus: populatedInnings.status,

      battingTeam: {
        id: battingTeam._id,
        name: battingTeam.name,
        shortName: battingTeam.shortName,
        logo: battingTeam.logo || null,
        score: populatedInnings.score,
        wickets: populatedInnings.wickets,
        overs: `${populatedInnings.oversPlayed}.${populatedInnings.balls}`,
      },

      bowlingTeam: {
        id: bowlingTeam._id,
        name: bowlingTeam.name,
        shortName: bowlingTeam.shortName,
        logo: bowlingTeam.logo || null,
      },

      batsmen: [
        mapBatsman(populatedInnings.striker, true),
        mapBatsman(populatedInnings.nonStriker, false),
      ].filter(Boolean),

      bowler: populatedInnings.currentBowler
        ? {
            id: populatedInnings.currentBowler._id,
            name: populatedInnings.currentBowler.name,
            image: populatedInnings.currentBowler.image || null,
          }
        : null,

      thisOver: populatedInnings.thisOver || [],

      currentRunRate,

      target,
      remainingRuns,
      remainingBalls,
      requiredRunRate,

      isChasing,
      targetAchieved,
      matchDecided,
      canEndMatch,
    };

    return res.json({
      success: true,
      data: payload,
    });
  } catch (err) {
    console.error("Get current score error:", err);
    return res.status(500).json({
      success: false,
      message: "Failed to fetch current score",
    });
  }
};

export const getBattingCard = async (req, res) => {
  const { matchId } = req.params;

  const innings = await Innings.findOne({
    matchId,
    status: { $in: ["live", "completed"] },
  });

  if (!innings) {
    return res.json({ success: true, data: null });
  }

  const team = await Team.findById(innings.battingTeam).populate(
    "players",
    "name"
  );

  const stats = await PlayerMatchStats.find({ matchId });

  const statMap = {};
  stats.forEach((s) => {
    statMap[s.playerId.toString()] = s;
  });

  const batsmen = team.players.map((p) => {
    const s = statMap[p._id.toString()];

    return {
      id: p._id,
      name: p.name,
      runs: s?.batting?.runs || 0,
      balls: s?.batting?.ballsFaced || 0,
      fours: s?.batting?.fours || 0,
      sixes: s?.batting?.sixes || 0,
      dismissal: s?.batting?.isOut
        ? s.batting.dismissalType
        : s
        ? "not out"
        : "yet to bat",
    };
  });

  return res.json({
    success: true,
    data: {
      teamName: team.name,
      batsmen,
      extras: innings.extras || 0,
      overs: `${innings.oversPlayed}.${innings.balls}`,
      total: `${innings.score}-${innings.wickets}`,
    },
  });
};

export const getBowlingCard = async (req, res) => {
  try {
    const { matchId } = req.params;

    const stats = await PlayerMatchStats.find({ matchId }).populate(
      "playerId",
      "name image"
    );

    const bowlers = stats
      .filter((s) => s.bowling && s.bowling.ballsBowled > 0)
      .map((s) => {
        const balls = s.bowling.ballsBowled || 0;
        const overs = Math.floor(balls / 6);
        const ballsPart = balls % 6;

        return {
          playerId: s.playerId._id,
          name: s.playerId.name,
          image: s.playerId.image || null,
          overs: `${overs}.${ballsPart}`,
          maidens: s.bowling.maidens || 0,
          runs: s.bowling.runsConceded || 0,
          wickets: s.bowling.wickets || 0,
          economy:
            balls > 0
              ? ((s.bowling.runsConceded / balls) * 6).toFixed(2)
              : "0.00",
        };
      });

    return res.json({
      success: true,
      data: bowlers,
    });
  } catch (err) {
    console.error("Bowling card error:", err);
    res.status(500).json({
      success: false,
      message: "Failed to fetch bowling card",
    });
  }
};
