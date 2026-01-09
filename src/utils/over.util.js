export const nextBall = (overs, balls) => {
  balls += 1;
  if (balls === 6) {
    overs += 1;
    balls = 0;
  }
  return { overs, balls };
};

export const formatOver = (overs, balls) => `${overs}.${balls}`;
