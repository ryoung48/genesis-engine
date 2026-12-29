import { VEGETATION } from "@/model/climate/classification/vegetation"
import { ARMY_CONDITIONS } from "@/model/history/army/conditions"
import type {
	CoastShares,
	FleetRealmParams,
} from "@/model/history/fleet/conditions/types"
import type { ForceConditions } from "@/model/history/force/types"
import { FRAME } from "@/model/history/world-frame"
import { MATH } from "@/model/shared/math/core"
import { PROVINCE_LINKS } from "@/model/society/province-links"

const OCEAN_ACCESS = 2
const WARM_CLIMATES = new Set(["subtropical", "tropical"])
const SNOW_CLIMATES = new Set(["arctic", "subarctic", "boreal"])
const SMALL_FLEET = { from: 30, to: 3 }
const LARGE_FLEET = { from: 30, to: 300 }
// A neighbor with sixteen times the ships is an overwhelming rival.
const RIVAL_DOUBLINGS = 4
// Province borders reach across wide straits, so most coasts face some shore.
const NARROW_SEAS = { from: 0.6, to: 1 }

function coastShares({
	world,
	frame,
	nation,
	provinces,
}: FleetRealmParams): CoastShares {
	const shares: CoastShares = {
		narrow: 0,
		river: 0,
		cold: 0,
		warm: 0,
		island: true,
		rivalShips: 0,
	}
	const graph = world.provinces
	if (!graph) return shares
	const byLand = PROVINCE_LINKS.byLand({
		provinces: graph,
		regionAdjOffset: world.mesh.adjOffset,
		regionAdjList: world.mesh.adjList,
	})
	const rivals = new Set<number>()
	let ports = 0
	for (const province of provinces) {
		const port = world.waterAccess?.[province] === OCEAN_ACCESS
		let facing = false
		for (
			let edge = graph.adjOffset[province];
			edge < graph.adjOffset[province + 1];
			edge++
		) {
			const owner = frame.provinceNation[graph.adjList[edge]]
			const foreign = owner >= 0 && owner !== nation.id
			if (foreign) rivals.add(owner)
			if (foreign && byLand[edge]) shares.island = false
			if (!byLand[edge]) facing = true
		}
		if (!port) continue
		const climate =
			VEGETATION.climateLabels[world.climateZones[graph.seeds[province]]]
		ports++
		shares.narrow += Number(facing)
		shares.river += Number((world.riverAccess?.[province] ?? 0) > 0)
		shares.cold += Number(SNOW_CLIMATES.has(climate))
		shares.warm += Number(WARM_CLIMATES.has(climate))
	}
	for (const nationId of rivals)
		shares.rivalShips = Math.max(
			shares.rivalShips,
			FRAME.nationEconomy({ frame, nationId })?.ships ?? 0,
		)
	if (ports > 0)
		for (const key of ["narrow", "river", "cold", "warm"] as const)
			shares[key] /= ports
	return shares
}

function of(realm: FleetRealmParams): ForceConditions {
	const conditions = ARMY_CONDITIONS.of(realm)
	const { ships } = realm.economy
	const coast = coastShares(realm)
	const narrow = MATH.clamp01(
		(coast.narrow - NARROW_SEAS.from) / (NARROW_SEAS.to - NARROW_SEAS.from),
	)
	const between = ({ from, to }: { from: number; to: number }) =>
		MATH.clamp01(Math.log(ships / from) / Math.log(to / from))
	return {
		...conditions,
		signals: new Map([
			...conditions.signals,
			["sea:narrow", narrow],
			["sea:open", 1 - narrow],
			["sea:river", coast.river],
			["sea:cold", coast.cold],
			["sea:warm", coast.warm],
			["realm:island", Number(coast.island)],
			["fleet:small", between(SMALL_FLEET)],
			["fleet:large", between(LARGE_FLEET)],
			[
				"abroad:fleet",
				MATH.clamp01(Math.log2(coast.rivalShips / ships) / RIVAL_DOUBLINGS),
			],
		]),
	}
}

export const FLEET_CONDITIONS = { of }
