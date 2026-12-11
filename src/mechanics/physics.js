/**
 * Core angle-driven wind-speed physics model for G1600 - Isotope Anemometer.
 * Formula: windSpeed = baseWind * angleEfficiency * thermalMultiplier
 */

export const MIN_ANGLE_EFFICIENCY = 0.25;
export const MAX_ANGLE_EFFICIENCY = 1.0;

/**
 * Normalizes an angle in degrees to [0, 360).
 * @param {number} deg
 * @returns {number}
 */
export function normalizeAngleDeg(deg) {
  const mod = deg % 360;
  return mod < 0 ? mod + 360 : mod;
}

/**
 * Computes trigonometric angle efficiency in [0.25, 1.00].
 * Efficiency peaks at 1.0 when rotorAngle matches airflowAngle (delta = 0 deg)
 * and reaches 0.25 when directly opposed (delta = 180 deg).
 * @param {number} rotorAngleDeg
 * @param {number} airflowAngleDeg
 * @returns {number}
 */
export function computeAngleEfficiency(rotorAngleDeg, airflowAngleDeg = 0) {
  const deltaRad = ((rotorAngleDeg - airflowAngleDeg) * Math.PI) / 180;
  const cosineTerm = 0.5 * (1 + Math.cos(deltaRad));
  return MIN_ANGLE_EFFICIENCY + (MAX_ANGLE_EFFICIENCY - MIN_ANGLE_EFFICIENCY) * cosineTerm;
}

/**
 * Computes simulated wind speed in m/s.
 * @param {number} baseWind
 * @param {number} rotorAngleDeg
 * @param {number} airflowAngleDeg
 * @param {number} thermalMultiplier
 * @returns {number}
 */
export function computeWindSpeed(baseWind, rotorAngleDeg, airflowAngleDeg = 0, thermalMultiplier = 1) {
  const efficiency = computeAngleEfficiency(rotorAngleDeg, airflowAngleDeg);
  return baseWind * efficiency * thermalMultiplier;
}

/**
 * Computes the achievable [minWind, maxWind] range for a tower at a given thermal multiplier.
 * @param {number} baseWind
 * @param {number} thermalMultiplier
 * @returns {{ minWind: number, maxWind: number }}
 */
export function getWindRange(baseWind, thermalMultiplier = 1) {
  return {
    minWind: baseWind * MIN_ANGLE_EFFICIENCY * thermalMultiplier,
    maxWind: baseWind * MAX_ANGLE_EFFICIENCY * thermalMultiplier,
  };
}

/**
 * Checks whether a target wind speed is mathematically achievable at a given thermal multiplier,
 * and solves one valid rotor angle in [0, 360) when achievable.
 * @param {number} baseWind
 * @param {number} airflowAngleDeg
 * @param {number} targetWind
 * @param {number} thermalMultiplier
 * @returns {{ achievable: boolean, angleDeg: number|null, minWind: number, maxWind: number }}
 */
export function solveAngleForTarget(baseWind, airflowAngleDeg, targetWind, thermalMultiplier = 1) {
  const { minWind, maxWind } = getWindRange(baseWind, thermalMultiplier);
  const eps = 1e-6;
  if (targetWind < minWind - eps || targetWind > maxWind + eps) {
    return { achievable: false, angleDeg: null, minWind, maxWind };
  }

  const requiredEff = Math.max(
    MIN_ANGLE_EFFICIENCY,
    Math.min(MAX_ANGLE_EFFICIENCY, targetWind / (baseWind * thermalMultiplier))
  );
  const cosineTerm = (requiredEff - MIN_ANGLE_EFFICIENCY) / (MAX_ANGLE_EFFICIENCY - MIN_ANGLE_EFFICIENCY);
  const cosVal = Math.max(-1, Math.min(1, 2 * cosineTerm - 1));
  const deltaDeg = (Math.acos(cosVal) * 180) / Math.PI;
  return {
    achievable: true,
    angleDeg: normalizeAngleDeg(airflowAngleDeg + deltaDeg),
    minWind,
    maxWind,
  };
}
