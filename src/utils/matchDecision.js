export const evaluateMatchDecision = ({
  innings,
  match,
  firstInnings,
  ballsPlayed,
}) => {
  const totalBalls = match.overs * 6;

  const isSecondInnings = innings.inningsNo === 2;

  let target = null;
  let targetAchieved = false;
  let inningsShouldEnd = false;
  let reason = null;

  if (isSecondInnings && firstInnings) {
    target = firstInnings.score + 1;

    if (innings.score >= target) {
      targetAchieved = true;
      inningsShouldEnd = true;
      reason = "TARGET_ACHIEVED";
    }
  }

  if (innings.wickets >= 10) {
    inningsShouldEnd = true;
    reason = reason || "ALL_OUT";
  }

  if (ballsPlayed >= totalBalls) {
    inningsShouldEnd = true;
    reason = reason || "OVERS_COMPLETED";
  }

  return {
    target,
    targetAchieved,
    inningsShouldEnd,
    reason,
  };
};
