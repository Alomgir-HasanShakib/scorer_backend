import mongoose from "mongoose";

const ballSchema = new mongoose.Schema(
  {
    /* ===============================
       MATCH / INNINGS CONTEXT
    =============================== */
    matchId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Match",
      required: true,
    },

    inningsId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Innings",
      required: true,
    },

    /* ===============================
       OVER & BALL NUMBER
       (example: over 3, ball 2 → 3.2)
    =============================== */
    over: {
      type: Number,
      required: true,
      min: 0,
    },

    ball: {
      type: Number,
      required: true,
      min: 0,
      max: 5,
    },

    /* ===============================
       DELIVERY INFORMATION
    =============================== */
    delivery: {
      isLegal: {
        type: Boolean,
        required: true,
      },

      extraType: {
        type: String,
        enum: ["wide", "no-ball", "bye", "leg-bye", null],
        default: null,
      },
    },

    /* ===============================
       RUN BREAKDOWN
       (very important for real cricket)
    =============================== */
    runs: {
      bat: {
        type: Number,
        default: 0,
        min: 0,
      },

      running: {
        type: Number,
        default: 0,
        min: 0,
      },

      extra: {
        type: Number,
        default: 0,
        min: 0,
      },

      total: {
        type: Number,
        required: true,
        min: 0,
      },
    },

    /* ===============================
       WICKET INFORMATION
    =============================== */
    wicket: {
      type: {
        type: String,
        enum: ["bowled", "caught", "lbw", "run-out"],
      },
      playerOut: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Player",
      },
      outRole: {
        type: String,
        enum: ["striker", "nonStriker"],
      },
    },

    /* ===============================
       PLAYER REFERENCES
    =============================== */
    striker: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Player",
      required: true,
    },

    nonStriker: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Player",
      required: true,
    },

    bowler: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Player",
      required: true,
    },
  },
  {
    timestamps: true,
  }
);

export default mongoose.model("Ball", ballSchema);
