import { CHRONICLE_GOVERNMENT } from "@/model/history/chronicle/government"
import { CHRONICLE_LOG } from "@/model/history/chronicle/log"
import { CHRONICLE_REALMS } from "@/model/history/chronicle/realms"
import type {
	CapacityOfParams,
	ColonyBudgetParams,
	IndependenceParams,
	OutranksParams,
	ReleaseParams,
	SettleParams,
} from "@/model/history/chronicle/subjects/types"
import { COLONIAL } from "@/model/history/sim/nations/colonial"
import { GOVERNMENT_CATALOG } from "@/model/society/government"
import { GOVERNMENT_TABLES } from "@/model/society/government/tables"

const SUBJECT_LIFESPAN_YEARS = 220
const COLONIZER_CAPACITY_RATIO = 2
const COLONY_CAPACITY_RATIO = 1

function capacityOf({ ctx, realm }: CapacityOfParams): number {
	const cached = ctx.realmCapacity.get(realm)
	if (cached !== undefined) return cached
	const { state, graph } = ctx.chronicle
	const total = CHRONICLE_REALMS.capacityOf({
		state,
		graph,
		realm,
		capacity: ctx.capacity,
	})
	ctx.realmCapacity.set(realm, total)
	return total
}

function outranks({ ctx, colonizer, realm, ratio }: OutranksParams) {
	const { realms } = ctx.chronicle.state
	return (
		ctx.chronicle.graph.maturity[realms.seat[colonizer]] >
			ctx.chronicle.graph.maturity[realms.seat[realm]] &&
		capacityOf({ ctx, realm: colonizer }) > ratio * capacityOf({ ctx, realm })
	)
}

function colonyBudget({ chronicle, level }: ColonyBudgetParams) {
	const { realms } = chronicle.state
	let total = 0
	let held = 0
	for (let realm = 0; realm < realms.count; realm++) {
		if (!realms.alive[realm]) continue
		total += realms.provinces[realm]
		if (realms.tie[realm] === CHRONICLE_REALMS.colonyTie)
			held += realms.provinces[realm]
	}
	return {
		held,
		budget:
			total * GOVERNMENT_TABLES.colonialFraction({ leadingTechLevel: level }),
	}
}

function endTie({ ctx, realm }: ReleaseParams): void {
	const { chronicle } = ctx
	const { realms } = chronicle.state
	const colony = realms.tie[realm] === CHRONICLE_REALMS.colonyTie
	CHRONICLE_LOG.record({
		chronicle,
		kind: colony ? "colony-end" : "vassal-end",
		a: realm,
		b: realms.overlord[realm],
		c: 0,
	})
	if (colony)
		CHRONICLE_LOG.record({
			chronicle,
			kind: "government",
			a: realm,
			b: CHRONICLE_GOVERNMENT.form({
				ctx,
				size: realms.provinces[realm],
				colony: false,
			}),
			c: 0,
		})
}

function release({ ctx, realm }: ReleaseParams): void {
	const { chronicle } = ctx
	const { state } = chronicle
	const { realms } = state
	if (realms.overlord[realm] >= 0) endTie({ ctx, realm })
	if (realms.subjects[realm] > 0)
		for (let other = 0; other < realms.count; other++)
			if (realms.alive[other] && realms.overlord[other] === realm)
				endTie({ ctx, realm: other })
	for (const ally of CHRONICLE_REALMS.alliesOf({ state, realm }))
		CHRONICLE_LOG.record({
			chronicle,
			kind: "alliance-end",
			a: Math.min(realm, ally),
			b: Math.max(realm, ally),
			c: 0,
		})
}

function chooseColonizer({ ctx, realm }: SettleParams): number {
	const { chronicle } = ctx
	const { state, graph, statehoodYear } = chronicle
	const { realms } = state
	const seat = realms.seat[realm]
	if (!(statehoodYear[seat] > chronicle.colonialYear)) return -1
	const colonizers: number[] = []
	for (let other = 0; other < realms.count; other++)
		if (
			realms.alive[other] &&
			other !== realm &&
			realms.overlord[other] < 0 &&
			realms.provinces[other] >= COLONIAL.minColonizerProvinces &&
			outranks({
				ctx,
				colonizer: other,
				realm,
				ratio: COLONIZER_CAPACITY_RATIO,
			}) &&
			graph.waterAccess[realms.seat[other]] >= 2 &&
			GOVERNMENT_CATALOG.familyOfIndex(realms.government[other]) !== "tribal"
		)
			colonizers.push(other)
	const landBorders = new Set<number>()
	for (const neighbor of CHRONICLE_REALMS.bordersOf({
		state,
		graph,
		provinces: [seat],
	}))
		landBorders.add(realm * realms.count + neighbor)
	return COLONIAL.closestColonizer({
		target: realm,
		colonizers,
		geography: {
			seeds: realms.seat,
			techLevel: graph.maturity,
			provinceSeeds: graph.provinceSeeds,
			r_xyz: graph.r_xyz,
			maxSpreadRad: graph.maxSpreadRad,
		},
		landBorders,
		blockedColonizers: new Set(),
	})
}

function settle({ ctx, realm, colonizer }: SettleParams): void {
	const { chronicle } = ctx
	const { realms } = chronicle.state
	if (ctx.colony.held >= ctx.colony.budget) return
	const chosen =
		colonizer >= 0 ? colonizer : chooseColonizer({ ctx, realm, colonizer })
	if (
		chosen < 0 ||
		!outranks({
			ctx,
			colonizer: chosen,
			realm,
			ratio: COLONIZER_CAPACITY_RATIO,
		})
	)
		return
	ctx.colony.held += realms.provinces[realm]
	CHRONICLE_LOG.record({
		chronicle,
		kind: "colony-start",
		a: realm,
		b: chosen,
		c: 0,
	})
	CHRONICLE_LOG.record({
		chronicle,
		kind: "government",
		a: realm,
		b: CHRONICLE_GOVERNMENT.form({
			ctx,
			size: realms.provinces[realm],
			colony: true,
		}),
		c: 0,
	})
}

function independence({ ctx }: IndependenceParams): void {
	const { chronicle, dt, colony } = ctx
	const { realms } = chronicle.state
	const chance = 1 - Math.exp(-dt / SUBJECT_LIFESPAN_YEARS)
	const shed =
		Math.max(0, colony.held - colony.budget) / Math.max(1, colony.held)
	for (let realm = 0; realm < realms.count; realm++) {
		if (!realms.alive[realm] || realms.overlord[realm] < 0) continue
		const isColony = realms.tie[realm] === CHRONICLE_REALMS.colonyTie
		if (
			isColony &&
			!outranks({
				ctx,
				colonizer: realms.overlord[realm],
				realm,
				ratio: COLONY_CAPACITY_RATIO,
			})
		) {
			endTie({ ctx, realm })
			continue
		}
		if (chronicle.runtime.random() >= (isColony ? shed : chance)) continue
		endTie({ ctx, realm })
	}
}

export const CHRONICLE_SUBJECTS = {
	release,
	settle,
	independence,
	colonyBudget,
}
