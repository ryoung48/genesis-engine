import { EPISODIC_CONFIG } from "@/model/geography/episodic-lid/episodic-config"
import type { SmallSeasParams } from "@/model/geography/episodic-lid/lagoons/types"
import { SPREAD } from "@/model/shared/spread"

function smallSeas({ mesh, least, isWet }: SmallSeasParams): number[] {
	const { cells } = SPREAD.components({
		mesh,
		isMember: isWet,
		canConnect: () => true,
	})
	return cells
		.filter(
			({ length }) => length >= least && length < EPISODIC_CONFIG.lagoonRegions,
		)
		.flat()
}

export const LAGOONS = { smallSeas }
