import mongoose from "mongoose";
import Player from "../models/Player.model.js";
import cloudinary from "../utils/cloudinary.js";
import { success, error } from "../utils/response.js";

export const addPlayer = async (req, res) => {
  try {
    const { teamId, name, role, jerseyNo } = req.body;

    if (!teamId || !name) return error(res, "teamId and name required", 400);

    if (!mongoose.Types.ObjectId.isValid(teamId))
      return error(res, "Invalid teamId", 400);

    let image = null;

    if (req.file) {
      const upload = await cloudinary.uploader.upload(req.file.path, {
        folder: "players/photos",
      });
      image = upload.secure_url;
    }

    const player = await Player.create({
      teamId,
      name,
      role,
      jerseyNo,
      image,
    });

    return success(res, player, "Player added");
  } catch (err) {
    console.error(err);
    return error(res);
  }
};

export const updatePlayer = async (req, res) => {
  try {
    const player = await Player.findById(req.params.id);
    if (!player) return error(res, "Player not found", 404);

    if (req.file) {
      const upload = await cloudinary.uploader.upload(req.file.path, {
        folder: "players/photos",
      });
      player.image = upload.secure_url;
    }

    if (req.body.name) player.name = req.body.name;
    if (req.body.role) player.role = req.body.role;
    if (req.body.jerseyNo) player.jerseyNo = req.body.jerseyNo;

    await player.save();
    return success(res, player, "Player updated");
  } catch (err) {
    console.error(err);
    return error(res);
  }
};

export const getPlayers = async (req, res) => {
  try {
    const { teamId } = req.params;

    if (!mongoose.Types.ObjectId.isValid(teamId))
      return error(res, "Invalid teamId", 400);

    const players = await Player.find({
      teamId: new mongoose.Types.ObjectId(teamId), // ✅ FIX
    }).sort({ createdAt: 1 });

    return success(res, players);
  } catch (err) {
    console.error(err);
    return error(res);
  }
};

export const removePlayer = async (req, res) => {
  try {
    await Player.findByIdAndDelete(req.params.id);
    return success(res, true, "Player removed");
  } catch (err) {
    console.error(err);
    return error(res);
  }
};
