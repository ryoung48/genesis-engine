import type {
	FindHomeworldInput,
	PromoteHomeworldInput,
} from "@/model/celestial/galaxy/systems/homeworld/types"
import { PLANET } from "@/model/celestial/planet"
import type { SystemBody } from "@/model/celestial/system/types"

const MIN_HABITABILITY = 5

function canRaiseNatives(body: SystemBody): boolean {
	const meanK = body.temperatureEstimate?.mean ?? 0
	const { minK, maxK } = PLANET.temperateBandK
	return (
		body.group === "terrestrial" &&
		body.beltOfIdx === undefined &&
		body.trojanOfIdx === undefined &&
		body.tideLock?.type !== "solar" &&
		body.atmosphere?.breathable === true &&
		(body.biosphere?.code ?? 0) > 0 &&
		(body.habitability?.code ?? 0) >= MIN_HABITABILITY &&
		meanK > minK &&
		meanK <= maxK
	)
}

function find({ system }: FindHomeworldInput): SystemBody | null {
	return system.stars[0]!.bodies.filter(
		canRaiseNatives,
	).reduce<SystemBody | null>(
		(best, body) =>
			best && best.habitability!.code >= body.habitability!.code ? best : body,
		null,
	)
}

function promote({ system, homeworld }: PromoteHomeworldInput): void {
	const previousIdx = homeworld.idx
	homeworld.idx = -1
	homeworld.isMainWorld = true
	// The same settled, sapient biosphere a reserved homeworld is given.
	homeworld.biosphere = { code: 10, trace: [] }
	for (const moon of homeworld.moons)
		if (moon.tideLock?.type === "planet") moon.tideLock.target = -1
	for (const body of system.stars[0]!.bodies)
		if (body.trojanOfIdx === previousIdx) body.trojanOfIdx = -1
}

export const HOMEWORLD = { find, promote }
