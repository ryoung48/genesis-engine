import { ACTOR_FLEETS } from "@/model/starreach/actors/fleet"
import { CLANS } from "@/model/starreach/actors/marauders/clans"
import { MARAUDER_FLAGS } from "@/model/starreach/actors/marauders/flags"
import type { EmpireRef, HireParams, IndexParams, SlotRef, StateRef } from "@/model/starreach/actors/marauders/hiring/types"
import { RAIDS } from "@/model/starreach/actors/marauders/raids"
import { ACTOR_ROSTER } from "@/model/starreach/actors/roster"
import { ACTOR_SCHEDULE } from "@/model/starreach/actors/schedule"
import { RELATIONS } from "@/model/starreach/diplomacy/relations"
import { PERSONALITY } from "@/model/starreach/diplomacy/relations/personality"
import { FLEET_POWER } from "@/model/starreach/fleets/power"
import { STATE } from "@/model/starreach/state"
import { TABLES } from "@/model/starreach/tables"
import { WAR_RECORDS } from "@/model/starreach/war/records"

const C = TABLES.actors().constants[0]
const MERCS = TABLES.actors().marauders.mercenaries
const WARRIOR = "honorbound-warriors"
const ISOLATIONIST = "xenophobic-isolationists"
const TRADER = "peaceful-traders"
const TRADER_RAID_FACTOR = 0.6

function hireWeight({ state, empire }: EmpireRef): number {
	const id = PERSONALITY.of({ state, empire }).id
	if (id === WARRIOR || id === ISOLATIONIST) return 0
	return id === TRADER ? TRADER_RAID_FACTOR * C.hireRaidWeight : C.hireRaidWeight
}

function eligibleRaider({ state, empire }: EmpireRef): boolean {
	return !RELATIONS.genocidal({ state, empire }) && state.stockpiles[empire]!.resources.energy >= C.hireRaidMinEnergy
}

function victims({ state, empire }: EmpireRef): number[] {
	return RELATIONS.rivalsOf({ state, empire }).filter((rival) => ACTOR_ROSTER.kindOf({ state, empire: rival }) === "regular" && !RAIDS.underRaid({ state, target: rival }) && !MARAUDER_FLAGS.has({ state, holder: rival, kind: "hired-raid-target" }))
}

function hireRaid({ state, empire }: EmpireRef): void {
	const rng = STATE.rng({ state })
	const weight = hireWeight({ state, empire })
	if (weight === 0 || !eligibleRaider({ state, empire })) return
	const targets = victims({ state, empire })
	if (targets.length === 0) return
	const target = rng.choice(targets)
	const clans = CLANS.dormant({ state }).filter((clan) => CLANS.ready({ state, clan }) && RELATIONS.hasContact({ state, a: clan, b: empire }))
	if (clans.length === 0 || !rng.weightedChoice([{ v: true, w: weight }, { v: false, w: C.hireRaidNoneWeight }])) return
	if (RAIDS.start({ state, clan: rng.choice(clans), target, hirer: empire })) state.stockpiles[empire]!.resources.energy -= C.raidCost
}

function strongerEnemy({ state, empire }: EmpireRef): boolean {
	const own = FLEET_POWER.ofEmpire({ state, empire })
	return WAR_RECORDS.warsOf({ state, empire }).some((war) => WAR_RECORDS.opposed({ war, empire }).some((other) => FLEET_POWER.ofEmpire({ state, empire: other }) >= own))
}

function openSlots({ state, empire }: EmpireRef): SlotRef[] {
	const found: SlotRef[] = []
	for (const clan of CLANS.dormant({ state })) {
		if (!RELATIONS.hasContact({ state, a: clan, b: empire })) continue
		CLANS.of({ state, clan }).slots.forEach((entry, slot) => {
			if (entry.status === "available") found.push({ state, clan, slot })
		})
	}
	return found
}

function hire({ state, empire, clan, slot }: HireParams): void {
	const row = MERCS[slot]!
	const fleet = ACTOR_FLEETS.spawnCounts({ state, empire, system: state.galaxy.homes[empire]!, counts: row.fleet })
	CLANS.of({ state, clan }).slots[slot] = { status: "hired", until: state.day + C.mercContractDays }
	state.actors.mercenaries.push({ fleet: fleet.id, clan, slot, hirer: empire, until: state.day + C.mercContractDays })
	MARAUDER_FLAGS.raise({ state, holder: empire, kind: "hired-mercs", days: C.mercHirerCooldownDays })
}

function hireMercs({ state, empire }: EmpireRef): void {
	if (ACTOR_SCHEDULE.midYears({ state }) < C.mercMinMidYears || RELATIONS.genocidal({ state, empire })) return
	if (MARAUDER_FLAGS.has({ state, holder: empire, kind: "hired-mercs" }) || state.stockpiles[empire]!.resources.energy < C.mercMinEnergy || !strongerEnemy({ state, empire })) return
	const rng = STATE.rng({ state })
	const slots = openSlots({ state, empire })
	if (slots.length === 0) return
	const sizes = [...new Set(slots.map((entry) => entry.slot))]
	const pick = rng.weightedChoice([...sizes.map((slot) => ({ v: slot, w: C.mercFleetWeight })), { v: -1, w: C.mercNoneWeight }])
	if (pick === undefined || pick < 0) return
	const open = slots.filter((entry) => entry.slot === pick)
	hire({ state, empire, clan: rng.choice(open).clan, slot: pick })
}

function rebuild({ state }: StateRef): void {
	for (const clan of CLANS.dormant({ state })) {
		const entry = CLANS.of({ state, clan })
		for (const [slot, row] of entry.slots.entries()) {
			if (row.status === "rebuilding" && state.day >= row.until) entry.slots[slot] = { status: "available", until: -1 }
		}
	}
}

function stock({ state }: StateRef): void {
	const rng = STATE.rng({ state })
	if (ACTOR_SCHEDULE.midYears({ state }) < C.mercAvailableMidYears) return
	for (const clan of CLANS.dormant({ state })) {
		const entry = CLANS.of({ state, clan })
		const odds = [...MERCS.map((row) => ({ v: MERCS.indexOf(row), w: C.mercAvailableWeight })), { v: -1, w: C.mercAvailableNoneWeight }]
		const pick = rng.weightedChoice(odds)
		if (pick !== undefined && pick >= 0 && entry.slots[pick]!.status === "none") entry.slots[pick] = { status: "available", until: -1 }
	}
}

function release({ state, index }: IndexParams): void {
	const merc = state.actors.mercenaries[index]!
	const fleet = ACTOR_FLEETS.find({ state, id: merc.fleet })
	const lost = fleet === undefined
	if (fleet !== undefined) ACTOR_FLEETS.disband({ state, fleet })
	state.actors.mercenaries.splice(index, 1)
	const entry = CLANS.of({ state, clan: merc.clan })
	if (lost) {
		entry.slots[merc.slot] = { status: "rebuilding", until: state.day + C.mercRebuildDays + Math.floor(STATE.rng({ state }).random() * C.mercRebuildRandomDays) }
		return
	}
	if (ACTOR_ROSTER.kindOf({ state, empire: merc.clan }) === "marauder") entry.slots[merc.slot] = { status: "available", until: -1 }
}

function contracts({ state }: StateRef): void {
	for (let index = state.actors.mercenaries.length - 1; index >= 0; index--) {
		const merc = state.actors.mercenaries[index]!
		if (state.day >= merc.until || ACTOR_FLEETS.find({ state, id: merc.fleet }) === undefined || ACTOR_ROSTER.kindOf({ state, empire: merc.clan }) !== "marauder") release({ state, index })
	}
}

function month({ state }: StateRef): void {
	contracts({ state })
	rebuild({ state })
	if (ACTOR_SCHEDULE.yearly({ state })) stock({ state })
	if (ACTOR_SCHEDULE.years({ state }) >= C.hireRaidMinYears) {
		for (const empire of CLANS.regulars({ state })) hireRaid({ state, empire })
	}
	for (const empire of CLANS.regulars({ state })) hireMercs({ state, empire })
}

export const HIRING = { month }
