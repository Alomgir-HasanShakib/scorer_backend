import mongoose from "mongoose";
import Tournament from "../models/Tournament.model.js";

/**
 * CREATE TOURNAMENT
 * POST /api/tournaments
 */
export const createTournament = async (req, res) => {
  try {
    const { name, location, oversPerMatch, startDate } = req.body;

    // if (!name || !oversPerMatch || !startDate) {
    //   return res.status(400).json({
    //     success: false,
    //     message: "name, oversPerMatch and startDate are required",
    //   });
    // }

    const tournament = await Tournament.create({
      name,
      location,
      oversPerMatch,
      startDate,
      createdBy: req.user.id,
      status: "upcoming",
    });

    return res.status(201).json({
      success: true,
      message: "Tournament created",
      data: tournament,
    });
  } catch (err) {
    console.error("Create tournament error:", err);
    return res.status(500).json({
      success: false,
      message: "Failed to create tournament",
    });
  }
};

/**
 * GET MY TOURNAMENTS
 * GET /api/tournaments
 */
export const getMyTournaments = async (req, res) => {
  try {
    const tournaments = await Tournament.find({
      createdBy: req.user.id,
    }).sort({ createdAt: -1 });

    return res.json({
      success: true,
      data: tournaments,
    });
  } catch (err) {
    console.error("Get tournaments error:", err);
    return res.status(500).json({
      success: false,
      message: "Failed to fetch tournaments",
    });
  }
};

/**
 * GET SINGLE TOURNAMENT
 * GET /api/tournaments/:id
 */
export const getTournament = async (req, res) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid tournament id",
      });
    }

    const tournament = await Tournament.findById(id);
    if (!tournament) {
      return res.status(404).json({
        success: false,
        message: "Tournament not found",
      });
    }

    return res.json({
      success: true,
      data: tournament,
    });
  } catch (err) {
    console.error("Get tournament error:", err);
    return res.status(500).json({
      success: false,
      message: "Failed to fetch tournament",
    });
  }
};

/**
 * DELETE TOURNAMENT
 * DELETE /api/tournaments/:id
 */
export const deleteTournament = async (req, res) => {
  try {
    const { id } = req.params;

    await Tournament.findByIdAndDelete(id);

    return res.json({
      success: true,
      message: "Tournament deleted",
    });
  } catch (err) {
    console.error("Delete tournament error:", err);
    return res.status(500).json({
      success: false,
      message: "Failed to delete tournament",
    });
  }
};
