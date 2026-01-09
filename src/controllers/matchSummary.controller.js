import Match from "../models/Match.model.js";
import Innings from "../models/Innings.model.js";
import Team from "../models/Team.model.js";
import PlayerMatchStats from "../models/PlayerMatchStats.model.js";

/* ======================================================
   GET MATCH SUMMARY (FOR OVERLAY)
====================================================== */
export const getMatchSummary = async (req, res) => {
  try {
    const { id: matchId } = req.params;

    /* ================= MATCH ================= */
    const match = await Match.findById(matchId);
    if (!match) {
      return res.status(404).json({ message: "Match not found" });
    }

    /* ================= INNINGS ================= */
    const innings = await Innings.find({ matchId }).sort({ inningsNo: 1 });

    if (innings.length === 0) {
      return res.status(400).json({ message: "No innings found" });
    }

    const firstInnings = innings.find((i) => i.inningsNo === 1);
    const secondInnings = innings.find((i) => i.inningsNo === 2);

    /* ================= TEAMS ================= */
    const teamA = await Team.findById(firstInnings.battingTeam).select(
      "name shortName logo"
    );
    const teamB = secondInnings
      ? await Team.findById(secondInnings.battingTeam).select(
          "name shortName logo"
        )
      : await Team.findById(firstInnings.bowlingTeam).select(
          "name shortName logo"
        );

    /* ================= SCORE FORMATTER ================= */
    const formatInnings = (inn) => ({
      team: inn ? inn.battingTeam.toString() : null,
      score: inn?.score || 0,
      wickets: inn?.wickets || 0,
      overs: `${inn?.oversPlayed || 0}.${inn?.balls || 0}`,
    });

    /* ================= RESULT LOGIC ================= */
    let resultText = "Match Completed";

    if (secondInnings) {
      if (secondInnings.score >= firstInnings.score + 1) {
        const wkLeft = 10 - secondInnings.wickets;
        resultText = `${teamB.name} won by ${wkLeft} wicket${
          wkLeft > 1 ? "s" : ""
        }`;
      } else {
        const runMargin = firstInnings.score - secondInnings.score;
        resultText = `${teamA.name} won by ${runMargin} run${
          runMargin > 1 ? "s" : ""
        }`;
      }
    }

    /* ================= PLAYER OF MATCH ================= */
    const pomStat = await PlayerMatchStats.find({ matchId })
      .sort({
        "batting.runs": -1,
        "bowling.wickets": -1,
      })
      .limit(1)
      .populate("playerId", "name");

    const playerOfMatch = pomStat.length > 0 ? pomStat[0].playerId?.name : null;

    /* ================= RESPONSE ================= */
    return res.json({
      success: true,
      data: {
        matchId,
        tournamentName: match.tournamentName || null,

        teamA: {
          id: teamA._id,
          name: teamA.name,
          logo: teamA.logo || null,
          score: firstInnings.score,
          wickets: firstInnings.wickets,
          overs: `${firstInnings.oversPlayed}.${firstInnings.balls}`,
        },

        teamB: {
          id: teamB._id,
          name: teamB.name,
          logo: teamB.logo || null,
          score: secondInnings?.score || 0,
          wickets: secondInnings?.wickets || 0,
          overs: secondInnings
            ? `${secondInnings.oversPlayed}.${secondInnings.balls}`
            : "0.0",
        },

        firstInnings: {
          team: teamA.name,
          ...formatInnings(firstInnings),
        },

        secondInnings: secondInnings
          ? {
              team: teamB.name,
              ...formatInnings(secondInnings),
            }
          : null,

        result: resultText,
        playerOfMatch,
      },
    });
  } catch (err) {
    console.error("Match summary error:", err);
    return res.status(500).json({
      message: "Failed to load match summary",
    });
  }
};
