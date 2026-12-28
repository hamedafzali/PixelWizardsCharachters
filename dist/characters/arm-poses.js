export const raised = (rho, x, y, s = 1.15) => ({
    'lyr-nearArm': [...[166, 138, 170, 140].map((a) => ({ rot: rho - a, x, y, sx: s, sy: s })), { rot: 0 }],
});
export const level = (rho, x = 4, y = -4, s = 1.2) => ({
    'lyr-nearArm': [...[89, 92, 90].map((a) => ({ rot: rho - a, x, y, sx: s, sy: s })), { rot: 0 }],
});
export const mirrored = (far) => ({
    'lyr-farArm': far,
    'lyr-nearArm': far.map((p) => ({ ...p, rot: -(p.rot ?? 0), x: -(p.x ?? 0) })),
});
export const crossed = {
    'lyr-farArm': [{ rot: 52 }, { rot: 48 }, { rot: -76, y: 2, x: 4 }, { rot: -82, y: 2, x: 4 }, { rot: -79, y: 2, x: 4 }, { rot: -82, y: 2, x: 4 }, { rot: 0 }],
    'lyr-nearArm': [{ rot: -52 }, { rot: -48 }, { rot: 76, y: -8, x: -4 }, { rot: 82, y: -8, x: -4 }, { rot: 79, y: -8, x: -4 }, { rot: 82, y: -8, x: -4 }, { rot: 0 }],
};
