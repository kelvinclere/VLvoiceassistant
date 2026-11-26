export const getHoleX = (index: number, isScaled: boolean, holeCount: number = 8) => {
    const baseWidth = isScaled ? 315 : 252;
    const width = (baseWidth / 8) * holeCount + 40;
    const spacing = width / (holeCount + 1);
    return spacing * (index + 1);
};
