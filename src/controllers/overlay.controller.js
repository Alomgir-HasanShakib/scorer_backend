import { getIO } from "../socket.js";

/*
BODY:
{
  matchId: string,
  overlay: "NEW_BOWLER" | "NEW_BATSMAN" | "BATTING_CARD" | "RESULT" | null
}
*/
export const controlOverlay = async (req, res) => {
  try {
    const { matchId, overlay } = req.body;

    if (!matchId) {
      return res.status(400).json({
        success: false,
        message: "matchId required",
      });
    }

    const io = getIO();

    io.to(matchId).emit("overlay:update", {
      activeOverlay: overlay || null,
    });

    return res.json({
      success: true,
      activeOverlay: overlay || null,
    });
  } catch (err) {
    console.error("Overlay control error:", err);
    return res.status(500).json({
      success: false,
      message: "Overlay control failed",
    });
  }
};
