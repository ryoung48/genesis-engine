import { ECONOMY } from "@/model/history/sim/engine/economy"
import { EVENT_HEAP } from "@/model/history/sim/engine/event-heap"
import { TRUCE } from "@/model/history/sim/engine/events/peace/truce"
import type {
	InitRaidParams,
	RaidNationParams,
	RaidTarget,
	RunRaidParams,
	ScheduleRaidParams,
} from "@/model/history/sim/engine/events/raid/types"
import { WAR } from "@/model/history/sim/engine/events/war"
import { FIELDS } from "@/model/history/sim/engine/fields"
import { MILITARY } from "@/model/history/sim/engine/military"
import { PASSAGE } from "@/model/history/sim/engine/military/passage"
import { PLAYER } from "@/model/history/sim/engine/player"
import { STATE } from "@/model/history/sim/engine/state"
import type { Relation } from "@/model/history/sim/engine/state/types"
import { GOVERNMENT_CATALOG } from "@/model/society/government"

const RAID_CHANCE = 0.3

const RAID_GRUDGE = 0.3

const PROTECTED_RELATIONS = new Set<Relation>([
	STATE.rel.WAR,
	STATE.rel.ALLY,
	STATE.rel.VASSAL,
	STATE.rel.OVERLORD,
	STATE.rel.TRIBUTARY,
	STATE.rel.SUZERAIN,
	STATE.rel.PU_SENIOR,
	STATE.rel.PU_JUNIOR,
	STATE.rel.COLONY,
])

function scheduleRaid({ state, nation, years }: ScheduleRaidParams): void {
	state.heap.enqueue(
		state.time + STATE.deltaYear(years),
		EVENT_HEAP.evt.RAID,
		nation,
		0,
		0,
		0,
		state.time,
	)
}

function initRaid({ state, rng }: InitRaidParams): void {
	for (let p = 0; p < state.P; p++) {
		if (state.desolate[p]) continue
		scheduleRaid({ state, nation: p, years: rng.uniform(0, 1) })
	}
}

// The neighbouring province with the most loot to expect, among those the
// raiders would risk attacking.
function bestTarget({ state, nation }: RaidNationParams): RaidTarget | null {
	let best: RaidTarget | null = null
	for (const own of STATE.getNationProvinces({ state, root: nation })) {
		for (
			let link = state.provinceAdjOffset[own];
			link < state.provinceAdjOffset[own + 1];
			link++
		) {
			const province = state.provinceAdjList[link]
			if (state.desolate[province] || state.stateless[province]) continue
			const victim = STATE.getSovereign({ state, p: province })
			if (victim === nation) continue
			if (TRUCE.active({ state, a: nation, b: victim })) continue
			if (
				PROTECTED_RELATIONS.has(
					STATE.getRelation({ state, a: nation, b: victim }),
				)
			)
				continue
			if (FIELDS.prov.plunderedUntil.get({ state, p: province }) > state.time)
				continue
			const output = ECONOMY.provinceOutput({ state, p: province })
			if (best && output <= best.expected) continue
			const lift = state.provinceLandLink[link]
				? Number.POSITIVE_INFINITY
				: PASSAGE.nationLift({
						state,
						nation,
						waterBody: PASSAGE.oceanOf({ state, link, from: own }),
					})
			if (lift <= 0) continue
			const { threat } = MILITARY.raidOdds({
				state,
				raider: nation,
				victim,
				lift,
			})
			if (
				threat >=
				WAR.attackThreshold[
					STATE.getDisposition({ state, a: nation, b: victim })
				]
			)
				continue
			const expected = output * (1 - threat)
			if (!best || expected > best.expected)
				best = { victim, province, origin: own, expected, lift }
		}
	}
	return best
}

function runRaid({ state, nation, rng }: RunRaidParams): void {
	scheduleRaid({ state, nation, years: 1 })
	if (!STATE.isSovereign({ state, p: nation })) return
	if (PLAYER.rules({ state, p: nation })) return
	if (
		GOVERNMENT_CATALOG.familyOfIndex(state.governmentType[nation]) !== "tribal"
	)
		return
	const chance =
		RAID_CHANCE * (1 - 0.5 * ECONOMY.treasuryFill({ state, p: nation }))
	if (rng.random() >= chance) return
	const target = bestTarget({ state, nation })
	if (!target) return
	const result = MILITARY.raid({
		state,
		raider: nation,
		victim: target.victim,
		province: target.province,
		lift: target.lift,
		rng,
	})
	const relation = STATE.getDisposition({ state, a: target.victim, b: nation })
	if (
		relation !== STATE.disp.SUSPICIOUS &&
		relation !== STATE.disp.RIVAL &&
		rng.random() < RAID_GRUDGE
	)
		STATE.setDisposition({
			state,
			a: target.victim,
			b: nation,
			disposition: STATE.disp.SUSPICIOUS,
		})
	state.events.push({
		tag: "raid",
		time: state.time,
		data: {
			raider: nation,
			victim: target.victim,
			province: target.province,
			origin: target.origin,
			ships: Number.isFinite(target.lift)
				? PASSAGE.vessels({
						state,
						nation,
						soldiers: result.raiderParty,
					})
				: 0,
			success: result.success,
			loot: result.loot,
			raiderParty: Math.round(result.raiderParty),
			response: Math.round(result.response),
			raiderLosses: Math.round(result.raiderLosses),
			victimLosses: Math.round(result.victimLosses),
		},
	})
}

export const RAID = {
	initRaid,
	runRaid,
}
