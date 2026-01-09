import mongoose from "mongoose";

const inningsSchema = new mongoose.Schema(
  {
    matchId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Match",
      required: true,
    },

    inningsNo: {
      type: Number,
      required: true, // 1 or 2
    },

    battingTeam: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Team",
      required: true,
    },

    bowlingTeam: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Team",
      required: true,
    },

    score: { type: Number, default: 0 },
    wickets: { type: Number, default: 0 },

    overs: { type: Number, default: 0 },
    balls: { type: Number, default: 0 },

    striker: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Player",
    },

    nonStriker: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Player",
    },

    currentBowler: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Player",
    },

    lastOverBowler: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Player",
    },

    thisOver: {
      type: [String],
      default: [],
    },
    oversPlayed: { type: Number, default: 0 },

    status: {
      type: String,
      enum: ["live", "completed"],
      default: "live",
    },
  },
  { timestamps: true }
);

export default mongoose.model("Innings", inningsSchema);
