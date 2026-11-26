export function isMatch(
  tokenColor: string | undefined,
  detectedColor: string | undefined,
  tolerance: number,
  distance: (a: string, b: string) => number,
) {
  if (!tokenColor || !detectedColor) return false;
  return distance(tokenColor, detectedColor) <= tolerance;
}

export function findNewMismatches(
  topColors: string[],
  detectedColors: string[],
  previousMismatches: Record<number, boolean>,
  tolerance: number,
  distance: (a: string, b: string) => number,
) {
  const nextMismatches = { ...previousMismatches };
  const newMismatchSlots: number[] = [];

  for (let targetSlot = 0; targetSlot < detectedColors.length; targetSlot += 1) {
    const topColor = topColors[targetSlot];
    const detectedColor = detectedColors[targetSlot];
    if (!topColor || !detectedColor) continue;

    if (isMatch(topColor, detectedColor, tolerance, distance)) {
      delete nextMismatches[targetSlot];
      continue;
    }

    if (!nextMismatches[targetSlot]) {
      newMismatchSlots.push(targetSlot);
    }
    nextMismatches[targetSlot] = true;
  }

  return { nextMismatches, newMismatchSlots };
}
