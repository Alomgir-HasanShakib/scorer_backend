import mongoose from "mongoose";

const playerSchema = new mongoose.Schema(
  {
    teamId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Team",
      required: true,
      index: true,
    },

    name: {
      type: String,
      required: true,
      trim: true,
    },

    role: {
      type: String,
      enum: ["batsman", "bowler", "all-rounder", "keeper"],
      default: "batsman",
    },
    image: {
      type: String, // player profile photo
      default: null,
    },

    jerseyNo: {
      type: Number,
      min: 0,
    },

    isActive: {
      type: Boolean,
      default: true,
      index: true,
    },
  },
  { timestamps: true }
);

export default mongoose.model("Player", playerSchema);
