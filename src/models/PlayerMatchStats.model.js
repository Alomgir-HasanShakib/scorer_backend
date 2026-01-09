import mongoose from "mongoose";

const { Schema } = mongoose;

const playerMatchStatsSchema = new Schema(
  {
    /* =============================
       RELATIONS
    ============================== */

    matchId: {
      type: Schema.Types.ObjectId,
      ref: "Match",
      required: true,
      index: true,
    },

    playerId: {
      type: Schema.Types.ObjectId,
      ref: "Player",
      required: true,
      index: true,
    },

    teamId: {
      type: Schema.Types.ObjectId,
      ref: "Team",
      required: true,
      index: true,
    },

    /* =============================
       BATTING STATS
    ============================== */

    batting: {
      runs: {
        type: Number,
        default: 0,
        min: 0,
      },

      ballsFaced: {
        type: Number,
        default: 0,
        min: 0,
      },

      fours: {
        type: Number,
        default: 0,
        min: 0,
      },

      sixes: {
        type: Number,
        default: 0,
        min: 0,
      },

      isOut: {
        type: Boolean,
        default: false,
      },

      dismissalType: {
        type: String,
        enum: [
          "bowled",
          "caught",
          "lbw",
          "run out",
          "stumped",
          "hit wicket",
          "retired",
          null,
        ],
        default: null,
      },

      dismissedByBowler: {
        type: Schema.Types.ObjectId,
        ref: "Player",
        default: null,
      },
    },

    /* =============================
       BOWLING STATS
    ============================== */

    bowling: {
      ballsBowled: {
        type: Number,
        default: 0,
        min: 0,
      },

      runsConceded: {
        type: Number,
        default: 0,
        min: 0,
      },

      wickets: {
        type: Number,
        default: 0,
        min: 0,
      },

      wides: {
        type: Number,
        default: 0,
        min: 0,
      },

      noBalls: {
        type: Number,
        default: 0,
        min: 0,
      },
    },

    /* =============================
       META
    ============================== */

    isPlayingXI: {
      type: Boolean,
      default: true,
    },
  },
  {
    timestamps: true,
  }
);

/* =============================
   UNIQUE CONSTRAINT
   One player → one match → one row
============================== */
playerMatchStatsSchema.index({ matchId: 1, playerId: 1 }, { unique: true });

export default mongoose.model("PlayerMatchStats", playerMatchStatsSchema);
