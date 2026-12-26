import type {
	DrySeasParams,
	SmallSeasParams,
} from "@/model/geography/lid/lagoons/types"
import { INLETS } from "@/model/geography/terrain/sea-level/inlets"
import { SPREAD } from "@/model/shared/spread"

const MOST_REGIONS = 600

function smallSeas({ mesh, least, isWet }: SmallSeasParams): number[] {
	const { cells } = SPREAD.components({
		mesh,
		isMember: isWet,
		canConnect: () => true,
	})
	return cells
		.filter(({ length }) => length >= least && length < MOST_REGIONS)
		.flat()
}

function dry({ mesh, heightKm, dryKm }: DrySeasParams): void {
	const least = INLETS.maxPocketRegions(
		Uint8Array.from(heightKm, (km) => (km > 0 ? 1 : 0)),
	)
	for (const region of smallSeas({
		mesh,
		least,
		isWet: (r) => heightKm[r] <= 0,
	}))
		heightKm[region] = dryKm
}

export const LAGOONS = { smallSeas, dry }
