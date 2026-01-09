import Innings from "../models/Innings.model.js";
import Match from "../models/Match.model.js";
import Team from "../models/Team.model.js";
import PlayerMatchStats from "../models/PlayerMatchStats.model.js";
import { getIO } from "../socket.js";

/* ================= UTILS ================= */
const ballsToOvers = (balls = 0) => {
  const o = Math.floor(balls / 6);
  const b = balls % 6;
  return { overs: o, balls: b };
};

/* ================= MAIN EMITTER ================= */
export const emitScoreUpdate = async (matchId, inningsId) => {
  const io = getIO();

  /* ================= LOAD CORE DATA ================= */
  const innings = await Innings.findById(inningsId)
    .populate("striker", "name image")
    .populate("nonStriker", "name image")
    .populate("currentBowler", "name image");

  if (!innings) return;

  const match = await Match.findById(matchId);
  if (!match) return;

  const battingTeam = await Team.findById(innings.battingTeam).select(
    "name shortName logo"
  );

  const bowlingTeam = await Team.findById(innings.bowlingTeam).select(
    "name shortName logo"
  );

  /* ================= BALLS & RUN RATE ================= */
  const ballsPlayed = innings.oversPlayed * 6 + innings.balls;
  const totalBalls = match.overs * 6;

  const currentRunRate =
    ballsPlayed > 0 ? ((innings.score / ballsPlayed) * 6).toFixed(2) : "0.00";

  /* ================= TARGET / CHASE LOGIC ================= */
  let target = null;
  let remainingRuns = null;
  let remainingBalls = null;
  let requiredRunRate = null;

  let isChasing = false;
  let targetAchieved = false;

  let decisionReason = null; // ⭐ important for UI / overlay

  if (innings.inningsNo === 2) {
    isChasing = true;

    const firstInnings = await Innings.findOne({
      matchId,
      inningsNo: 1,
      status: "completed",
    });

    if (firstInnings) {
      target = firstInnings.score + 1;

      remainingBalls = Math.max(totalBalls - ballsPlayed, 0);
      remainingRuns = Math.max(target - innings.score, 0);

      requiredRunRate =
        remainingBalls > 0
          ? ((remainingRuns / remainingBalls) * 6).toFixed(2)
          : null;

      if (innings.score >= target) {
        targetAchieved = true;
        decisionReason = "TARGET_ACHIEVED";
      }
    }
  }

  /* ================= MATCH DECISION (ICC RULES) ================= */
  let matchDecided = false;

  // 1️⃣ Target achieved (2nd innings)
  if (isChasing && targetAchieved) {
    matchDecided = true;
  }

  // 2️⃣ All out
  if (innings.wickets >= 10) {
    matchDecided = true;
    decisionReason = decisionReason || "ALL_OUT";
  }

  // 3️⃣ Overs finished
  if (ballsPlayed >= totalBalls) {
    matchDecided = true;
    decisionReason = decisionReason || "OVERS_COMPLETED";
  }

  // 4️⃣ Already completed innings (safety)
  if (innings.status === "completed") {
    matchDecided = true;
    decisionReason = decisionReason || "INNINGS_COMPLETED";
  }

  const canEndMatch = matchDecided && match.status !== "completed";

  /* ================= BATSMAN STATS ================= */
  const batsmanStats = await PlayerMatchStats.find({
    matchId,
    playerId: {
      $in: [innings.striker?._id, innings.nonStriker?._id].filter(Boolean),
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

  /* ================= BOWLER STATS ================= */
  let bowlerPayload = null;

  if (innings.currentBowler) {
    const bowlerStat = await PlayerMatchStats.findOne({
      matchId,
      playerId: innings.currentBowler._id,
    });

    const balls = bowlerStat?.bowling?.ballsBowled || 0;
    const runs = bowlerStat?.bowling?.runsConceded || 0;
    const wickets = bowlerStat?.bowling?.wickets || 0;

    const { overs, balls: remBalls } = ballsToOvers(balls);

    bowlerPayload = {
      id: innings.currentBowler._id,
      name: innings.currentBowler.name,
      image: innings.currentBowler.image || null,
      overs,
      balls: remBalls,
      runsConceded: runs,
      wickets,
      economy: balls ? ((runs / balls) * 6).toFixed(2) : "0.00",
    };
  }

  /* ================= FINAL SOCKET PAYLOAD ================= */
  const payload = {
    matchId,
    inningsId,

    inningsNo: innings.inningsNo,
    inningsStatus: innings.status,
    matchStatus: match.status,

    battingTeam: {
      id: battingTeam._id,
      name: battingTeam.name,
      shortName: battingTeam.shortName,
      logo: battingTeam.logo || null,
      score: innings.score,
      wickets: innings.wickets,
      overs: `${innings.oversPlayed}.${innings.balls}`,
    },

    bowlingTeam: {
      id: bowlingTeam._id,
      name: bowlingTeam.name,
      shortName: bowlingTeam.shortName,
      logo: bowlingTeam.logo || null,
    },

    batsmen: [
      mapBatsman(innings.striker, true),
      mapBatsman(innings.nonStriker, false),
    ].filter(Boolean),

    bowler: bowlerPayload,
    thisOver: innings.thisOver || [],

    /* ===== RATES & TARGET ===== */
    currentRunRate,
    target,
    remainingRuns,
    remainingBalls,
    requiredRunRate,

    /* ===== MATCH DECISION FLAGS ===== */
    isChasing,
    targetAchieved,
    matchDecided,
    canEndMatch,
    decisionReason,

    flags: {
      overCompleted: innings.currentBowler === null,
      wicketFallen: innings.striker === null || innings.nonStriker === null,
    },
  };

  /* ================= EMIT ================= */
  io.to(matchId.toString()).emit("score:update", payload);
};
