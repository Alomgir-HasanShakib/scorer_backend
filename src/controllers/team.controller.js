import Team from "../models/Team.model.js";
import cloudinary from "../utils/cloudinary.js";
import { success, error } from "../utils/response.js";

export const createTeam = async (req, res) => {
  try {
    const { tournamentId, name, shortName } = req.body;

    if (!tournamentId || !name || !shortName)
      return error(res, "tournamentId, name, shortName required", 400);

    let logo = null;

    if (req.file) {
      const upload = await cloudinary.uploader.upload(req.file.path, {
        folder: "teams/logos",
      });
      logo = upload.secure_url;
    }

    const team = await Team.create({
      tournamentId,
      name,
      shortName,
      logo,
    });

    return success(res, team, "Team created");
  } catch (err) {
    console.error(err);
    return error(res);
  }
};

export const updateTeam = async (req, res) => {
  try {
    const team = await Team.findById(req.params.id);
    if (!team) return error(res, "Team not found", 404);

    if (req.file) {
      const upload = await cloudinary.uploader.upload(req.file.path, {
        folder: "teams/logos",
      });
      team.logo = upload.secure_url;
    }

    if (req.body.name) team.name = req.body.name;
    if (req.body.shortName) team.shortName = req.body.shortName;

    await team.save();
    return success(res, team, "Team updated");
  } catch (err) {
    console.error(err);
    return error(res);
  }
};
export const getTeamsByGroup = async (req, res) => {
  try {
    const teams = await Team.find({ groupId: req.params.groupId });
    return success(res, teams);
  } catch (err) {
    console.error(err);
    return error(res);
  }
};

export const getTeamsByTournament = async (req, res) => {
  try {
    const teams = await Team.find({
      tournamentId: req.params.tournamentId,
    });
    return success(res, teams);
  } catch (err) {
    console.error(err);
    return error(res);
  }
};

export const deleteTeam = async (req, res) => {
  try {
    await Team.findByIdAndDelete(req.params.id);
    return success(res, true, "Team deleted");
  } catch (err) {
    console.error(err);
    return error(res);
  }
};
