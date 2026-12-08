import { CHRONICLE_GOVERNMENT } from "@/model/history/chronicle/government"
import { CHRONICLE_LOG } from "@/model/history/chronicle/log"
import { CHRONICLE_REALMS } from "@/model/history/chronicle/realms"
import type {
	IndependenceParams,
	ReleaseParams,
	SettleParams,
} from "@/model/history/chronicle/subjects/types"
import { COLONIAL } from "@/model/history/sim/nations/colonial"
import { GOVERNMENT_CATALOG } from "@/model/society/government"

const SUBJECT_LIFESPAN_YEARS = 220

function endTie({ ctx, realm }: ReleaseParams): void {
	const { chronicle } = ctx
	const { realms } = chronicle.state
	CHRONICLE_LOG.record({
		chronicle,
		kind:
			realms.tie[realm] === CHRONICLE_REALMS.vassalTie
				? "vassal-end"
				: "colony-end",
		a: realm,
		b: realms.overlord[realm],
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

function settle({ ctx, realm }: SettleParams): void {
	const { chronicle } = ctx
	const { state, graph, runtime, statehoodYear } = chronicle
	const { realms } = state
	const seat = realms.seat[realm]
	const landmass = graph.landmassId[seat]
	if (
		!(statehoodYear[seat] > chronicle.colonialYear) ||
		landmass < 0 ||
		runtime.heldAtBaseline[landmass]
	)
		return
	const colonizers: number[] = []
	for (let other = 0; other < realms.count; other++)
		if (
			realms.alive[other] &&
			other !== realm &&
			realms.overlord[other] < 0 &&
			realms.provinces[other] >= COLONIAL.minColonizerProvinces &&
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
	const colonizer = COLONIAL.closestColonizer({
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
	if (colonizer < 0) return
	CHRONICLE_LOG.record({
		chronicle,
		kind: "colony-start",
		a: realm,
		b: colonizer,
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
	const { chronicle, dt } = ctx
	const { realms } = chronicle.state
	const chance = 1 - Math.exp(-dt / SUBJECT_LIFESPAN_YEARS)
	for (let realm = 0; realm < realms.count; realm++)
		if (
			realms.alive[realm] &&
			realms.overlord[realm] >= 0 &&
			chronicle.runtime.random() < chance
		)
			endTie({ ctx, realm })
}

export const CHRONICLE_SUBJECTS = { release, settle, independence }
