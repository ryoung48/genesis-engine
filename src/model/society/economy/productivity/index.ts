import type { ProductivityAnchor } from "@/model/society/economy/productivity/types"

// GDP per head (1990 Geary-Khamis $) of each TL anchor era's leading economy,
// Maddison 2007/2010; TL 1 is the geometric mean of TL 0 and 2, and TL 3 holds
// TL 2's level (premodern plateau). Normalised to 1 at TL 2-3, where FMG's
// economy constants are calibrated.
const ANCHORS: readonly ProductivityAnchor[] = [
	[0, 400],
	[1, 477],
	[2, 570],
	[3, 570],
	[4, 1_100],
	[5, 3_190],
	[6, 5_301],
	[7, 16_689],
]

const BASE = 570

function of(techLevel: number): number {
	const first = ANCHORS[0]
	const last = ANCHORS[ANCHORS.length - 1]
	if (techLevel <= first[0]) return first[1] / BASE
	if (techLevel >= last[0]) return last[1] / BASE
	for (let i = 1; i < ANCHORS.length; i++) {
		const [tl, gdp] = ANCHORS[i]
		if (techLevel > tl) continue
		const [prevTl, prevGdp] = ANCHORS[i - 1]
		const t = (techLevel - prevTl) / (tl - prevTl)
		return (
			Math.exp(Math.log(prevGdp) + t * (Math.log(gdp) - Math.log(prevGdp))) /
			BASE
		)
	}
	return last[1] / BASE
}

export const PRODUCTIVITY = { of }
