import mongoose from "mongoose";
import Group from "../models/Group.model.js";
import { success, error } from "../utils/response.js";

export const createGroup = async (req, res) => {
  try {
    const { tournamentId, name } = req.body;

    if (!tournamentId || !name)
      return error(res, "tournamentId and name required", 400);

    if (!mongoose.Types.ObjectId.isValid(tournamentId))
      return error(res, "Invalid tournamentId", 400);

    const group = await Group.create({ tournamentId, name });
    return success(res, group, "Group created");
  } catch (err) {
    console.error(err);
    return error(res);
  }
};

export const getGroups = async (req, res) => {
  try {
    const { tournamentId } = req.params;

    if (!mongoose.Types.ObjectId.isValid(tournamentId))
      return error(res, "Invalid tournamentId", 400);

    const groups = await Group.find({ tournamentId });
    return success(res, groups);
  } catch (err) {
    console.error(err);
    return error(res);
  }
};

export const deleteGroup = async (req, res) => {
  try {
    await Group.findByIdAndDelete(req.params.id);
    return success(res, true, "Group deleted");
  } catch (err) {
    console.error(err);
    return error(res);
  }
};
