import mongoose from "mongoose";

const teamSchema = new mongoose.Schema(
  {
    tournamentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Tournament",
      required: true,
      index: true,
    },

    groupId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Group",
      index: true,
    },

    name: {
      type: String,
      required: true,
      trim: true,
    },
    logo: {
      type: String, // image URL
      default: null,
    },

    shortName: {
      type: String,
      uppercase: true,
      maxlength: 5,
    },
  },
  { timestamps: true }
);

export default mongoose.model("Team", teamSchema);
