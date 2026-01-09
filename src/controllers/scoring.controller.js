import mongoose from "mongoose";
import Innings from "../models/Innings.model.js";
import Ball from "../models/Ball.model.js";
import PlayerMatchStats from "../models/PlayerMatchStats.model.js";
import Match from "../models/Match.model.js";
import { getIO } from "../socket.js";
import { nextBall } from "../utils/over.util.js";
import { emitScoreUpdate } from "../utils/emitScoreUpdate.js";

/**
 * ADD BALL
 */
export const addBall = async (req, res) => {
  try {
    const {
      matchId,
      inningsId,
      delivery = {},
      runs = {},
      wicket = null,
    } = req.body;

    const innings = await Innings.findById(inningsId);
    if (!innings) {
      return res.status(404).json({ message: "Innings not found" });
    }

    if (!innings.currentBowler) {
      return res.status(400).json({ message: "Select bowler first" });
    }

    if (!innings.striker || !innings.nonStriker) {
      return res.status(400).json({ message: "Select batsmen first" });
    }

    /* ===============================
       DELIVERY TYPE
    =============================== */
    const extraType = delivery.extraType || null;

    // legal ball only counts for over
    const isLegalBall =
      extraType === null || extraType === "bye" || extraType === "leg-bye";

    /* ===============================
       RUNS (SAFE)
    =============================== */
    const batRuns = Number(runs.bat || 0);
    const runningRuns = Number(runs.running || 0);
    const extraRuns = Number(runs.extra || 0);

    const totalRuns = batRuns + runningRuns + extraRuns;
    if (totalRuns < 0) {
      return res.status(400).json({ message: "Invalid runs" });
    }

    /* ===============================
       BALL / OVER CALC
    =============================== */
    let over = innings.oversPlayed;
    let ball = innings.balls;

    if (isLegalBall) {
      ball += 1;
      if (ball === 6) {
        ball = 0;
        over += 1;
      }
    }

    /* ===============================
       RESOLVE OUT PLAYER
    =============================== */
    let outPlayerId = null;

    if (wicket?.type) {
      if (wicket.type === "run-out") {
        if (wicket.outRole === "striker") {
          outPlayerId = innings.striker;
        } else if (wicket.outRole === "nonStriker") {
          outPlayerId = innings.nonStriker;
        } else {
          return res.status(400).json({ message: "Invalid run-out role" });
        }
      } else {
        // all other wickets → striker
        outPlayerId = innings.striker;
      }
    }

    /* ===============================
       SAVE BALL
    =============================== */
    await Ball.create({
      matchId,
      inningsId,
      over,
      ball,
      delivery: {
        isLegal: isLegalBall,
        extraType,
      },
      runs: {
        bat: batRuns,
        running: runningRuns,
        extra: extraRuns,
        total: totalRuns,
      },
      wicket: wicket
        ? {
            type: wicket.type,
            playerOut: outPlayerId,
            outRole: wicket.outRole || null,
          }
        : null,
      striker: innings.striker,
      nonStriker: innings.nonStriker,
      bowler: innings.currentBowler,
    });

    /* ===============================
       UPDATE INNINGS SCORE
    =============================== */
    innings.score += totalRuns;

    if (wicket?.type) {
      innings.wickets += 1;
    }

    innings.oversPlayed = over;
    innings.balls = ball;

    /* ===============================
       BATSMAN STATS
    =============================== */
    if (isLegalBall) {
      await PlayerMatchStats.updateOne(
        { matchId, playerId: innings.striker },
        {
          $inc: {
            "batting.runs": batRuns,
            "batting.ballsFaced": 1,
          },
        },
        { upsert: true }
      );
    }

    /* ===============================
       BOWLER STATS
    =============================== */
    await PlayerMatchStats.updateOne(
      { matchId, playerId: innings.currentBowler },
      {
        $inc: {
          "bowling.ballsBowled": isLegalBall ? 1 : 0,
          "bowling.runsConceded": totalRuns,
          "bowling.wickets": wicket?.type && wicket.type !== "run-out" ? 1 : 0,
        },
      },
      { upsert: true }
    );

    /* ===============================
       STRIKE ROTATION
    =============================== */
    const rotationRuns = batRuns + runningRuns;
    if (isLegalBall && rotationRuns % 2 === 1) {
      [innings.striker, innings.nonStriker] = [
        innings.nonStriker,
        innings.striker,
      ];
    }

    /* ===============================
       WICKET FINAL HANDLING
       + dismissedByBowler
    =============================== */
    if (wicket?.type && outPlayerId) {
      await PlayerMatchStats.updateOne(
        { matchId, playerId: outPlayerId },
        {
          $set: {
            "batting.isOut": true,
            "batting.dismissalType": wicket.type,
            "batting.dismissedByBowler":
              wicket.type === "run-out" ? null : innings.currentBowler,
          },
        }
      );

      if (outPlayerId.toString() === innings.striker.toString()) {
        innings.striker = null;
      } else if (outPlayerId.toString() === innings.nonStriker.toString()) {
        innings.nonStriker = null;
      }
    }

    /* ===============================
       THIS OVER (BROADCAST LABEL)
    =============================== */
    const getBallLabel = () => {
      if (wicket?.type) return "W";

      if (extraType === "wide") {
        return runningRuns > 0 ? `Wd+${runningRuns}` : "Wd";
      }

      if (extraType === "no-ball") {
        if (batRuns > 0) return `Nb+${batRuns}`;
        if (runningRuns > 0) return `Nb+${runningRuns}`;
        return "Nb";
      }

      if (extraType === "bye") {
        return runningRuns > 0 ? `B+${runningRuns}` : "B";
      }

      if (extraType === "leg-bye") {
        return runningRuns > 0 ? `Lb+${runningRuns}` : "Lb";
      }

      return String(totalRuns);
    };

    if (isLegalBall && ball === 0) {
      // over finished
      [innings.striker, innings.nonStriker] = [
        innings.nonStriker,
        innings.striker,
      ];
      innings.lastOverBowler = innings.currentBowler;
      innings.currentBowler = null;
      innings.thisOver = [];
    } else {
      innings.thisOver.push(getBallLabel());
      if (innings.thisOver.length > 6) innings.thisOver.shift();
    }

    /* ===============================
       INNINGS END CHECK
    =============================== */
    const match = await Match.findById(matchId);
    if (innings.oversPlayed >= match.overs || innings.wickets >= 10) {
      innings.status = "completed";
    }

    await innings.save();
    await emitScoreUpdate(matchId, innings._id);

    return res.json({ success: true });
  } catch (err) {
    console.error("Add ball error:", err);
    return res.status(500).json({ message: "Failed to add ball" });
  }
};

/**
 * UNDO LAST BALL
 * POST /api/scoring/undo
 */
export const undoLastBall = async (req, res) => {
  try {
    const { inningsId } = req.body;

    const innings = await Innings.findById(inningsId);
    if (!innings) return res.status(404).json({ message: "Innings not found" });

    const lastBall = await Ball.findOne({ inningsId }).sort({ createdAt: -1 });
    if (!lastBall) return res.status(400).json({ message: "No ball to undo" });

    const isLegal = lastBall.delivery.isLegal;
    const wasOverEnd = isLegal && innings.balls === 0;

    /* ===============================
       ROLLBACK SCORE
    =============================== */
    innings.score -= lastBall.runs.total;

    /* ===============================
       ROLLBACK WICKET
    =============================== */
    if (lastBall.wicket?.type) {
      innings.wickets -= 1;

      await PlayerMatchStats.updateOne(
        {
          matchId: lastBall.matchId,
          playerId: lastBall.wicket.playerOut,
        },
        { $set: { "batting.isOut": false } }
      );

      // restore batsman position
      if (!innings.striker) {
        innings.striker = lastBall.wicket.playerOut;
      } else if (!innings.nonStriker) {
        innings.nonStriker = lastBall.wicket.playerOut;
      }
    }

    /* ===============================
       ROLLBACK BALL COUNT
    =============================== */
    if (isLegal) {
      if (innings.balls === 0) {
        innings.oversPlayed -= 1;
        innings.balls = 5;
      } else {
        innings.balls -= 1;
      }
    }

    /* ===============================
       ROLLBACK STRIKE ROTATION
    =============================== */
    const rotationRuns = lastBall.runs.bat + lastBall.runs.running;

    if (isLegal && rotationRuns % 2 === 1) {
      [innings.striker, innings.nonStriker] = [
        innings.nonStriker,
        innings.striker,
      ];
    }

    /* ===============================
       ROLLBACK BATSMAN STATS
    =============================== */
    if (isLegal) {
      await PlayerMatchStats.updateOne(
        {
          matchId: lastBall.matchId,
          playerId: lastBall.striker,
        },
        {
          $inc: {
            "batting.runs": -lastBall.runs.bat,
            "batting.ballsFaced": -1,
          },
        }
      );
    }

    /* ===============================
       ROLLBACK BOWLER STATS
    =============================== */
    await PlayerMatchStats.updateOne(
      {
        matchId: lastBall.matchId,
        playerId: lastBall.bowler,
      },
      {
        $inc: {
          "bowling.ballsBowled": isLegal ? -1 : 0,
          "bowling.runsConceded": -lastBall.runs.total,
          "bowling.wickets":
            lastBall.wicket?.type && lastBall.wicket.type !== "run-out"
              ? -1
              : 0,
        },
      }
    );

    /* ===============================
       OVER END UNDO (CRITICAL FIX)
    =============================== */
    if (wasOverEnd) {
      innings.currentBowler = lastBall.bowler;
      innings.lastOverBowler = null;
    }

    /* ===============================
       THIS OVER
    =============================== */
    if (innings.thisOver.length > 0) {
      innings.thisOver.pop();
    }

    /* ===============================
       DELETE BALL
    =============================== */
    await Ball.findByIdAndDelete(lastBall._id);

    await innings.save();
    await emitScoreUpdate(lastBall.matchId, innings._id);

    return res.json({ success: true });
  } catch (err) {
    console.error("Undo ball error:", err);
    return res.status(500).json({ message: "Undo failed" });
  }
};
