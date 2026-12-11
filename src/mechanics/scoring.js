/**
 * Calculates level completion score, bonuses, and 1-to-3 star ratings.
 */
export function calculateLevelResults({ levelConfig, remainingTime, energy, maxEnergy, accuracyRatio }) {
  const basePoints = 1000 + levelConfig.id * 200;
  const timeBonus = Math.max(0, Math.round(remainingTime * 12));
  const energyBonus = Math.max(0, energy) * 250;
  const accuracyBonus = Math.round(Math.max(0, Math.min(1, accuracyRatio)) * 450);

  const totalScore = basePoints + timeBonus + energyBonus + accuracyBonus;
  const thresholds = levelConfig.starThresholds || { two: 1800, three: 2400 };

  let stars = 1;
  if (totalScore >= thresholds.three && energy === maxEnergy) {
    stars = 3;
  } else if (totalScore >= thresholds.three) {
    stars = 3;
  } else if (totalScore >= thresholds.two) {
    stars = 2;
  }

  return {
    basePoints,
    timeBonus,
    energyBonus,
    accuracyBonus,
    totalScore,
    stars,
  };
}
