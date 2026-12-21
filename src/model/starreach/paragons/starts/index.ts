import { ACTOR_ROSTER } from "@/model/starreach/actors/roster"
import { RELATIONS } from "@/model/starreach/diplomacy/relations"
import { EVENT_ROLLS } from "@/model/starreach/events/rolls"
import { KNOWLEDGE } from "@/model/starreach/knowledge"
import { CHAIN_OPS } from "@/model/starreach/origin-chains/ops"
import { ORIGIN_CHAINS } from "@/model/starreach/origin-chains"
import type { FireEventParams, RngParams, SitesParams } from "@/model/starreach/paragons/starts/types"
import type { StateRef } from "@/model/starreach/paragons/types"
import { OFFERS } from "@/model/starreach/research/offers"
import { TABLES } from "@/model/starreach/tables"

const TABLE = TABLES.paragons()
const C = TABLE.constants[0]
const FOLLOWUPS = new Map(TABLE.followups.map((row) => [row.legend, row]))
const AZARYN_PULSE_DAYS = 1800
const AZARYN_HIT = 1
const AZARYN_MISS = 99
const AZARYN_EVENT = "paragon.202"
const AZARYN_DELAY = { days: 1, random: 900 }
const BEHOLDER_EVENT = "paragon.3"
const BEHOLDER_CHANCE = 3 / 100
const CRASH_CHANCE = 25 / 100
const CRASH_EVENT = "paragon.3100"
const SITE_EVENTS = ["paragon.3120", "paragon.3125", "paragon.3130"]
const SITE_COUNT = 3
const SITE_MIN = 10
const SITE_MAX = 30
const LEGENDARY_ORIGIN = "legendary-leader"
const LEGENDARY_EVENT = "paragon.5000"
const FOLLOWUP_DELAY_RANDOM = 1800


function fire({ state, empire, event }: FireEventParams): void {
	ORIGIN_CHAINS.fire({ state, empire, event })
}

function regulars({ state }: StateRef): number[] {
	const found: number[] = []
	for (let empire = 0; empire < state.galaxy.homes.length; empire++) {
		if (ACTOR_ROSTER.kindOf({ state, empire }) === "regular" && state.stockpiles[empire] !== undefined) found.push(empire)
	}
	return found
}

function rng({ state, empire, key }: RngParams) {
	return EVENT_ROLLS.rng({ state, key: `paragon-start:${key}:${empire}:${state.day}` })
}

function contacted({ state, empire }: StateRef & { empire: number }): boolean {
	return regulars({ state }).some((other) => other !== empire && RELATIONS.hasContact({ state, a: empire, b: other }))
}

function followups({ state }: StateRef): void {
	for (const empire of regulars({ state })) {
		const next = state.paragons.nextFollowup[empire] ?? C.pulseDays
		if (state.day < next) continue
		state.paragons.nextFollowup[empire] = next + C.pulseDays
		for (const legend of state.paragons.legends.filter((entry) => entry.empire === empire && entry.tier === "renowned")) {
			const row = FOLLOWUPS.get(legend.id)
			if (row === undefined) continue
			const draw = rng({ state, empire, key: `followup:${legend.id}` })
			const index = draw.weightedIndex({ length: row.events.length + 1, weightAt: (at) => (at < row.events.length ? row.events[at]!.weight : row.idle) })
			if (index < 0 || index >= row.events.length) continue
			CHAIN_OPS.schedule({ state, empire, event: row.events[index]!.event, days: 1 + draw.randint(0, FOLLOWUP_DELAY_RANDOM) })
		}
	}
}

function azaryn({ state }: StateRef): void {
	if (state.paragons.azarynFound) return
	for (const empire of regulars({ state })) {
		const next = state.paragons.nextAzaryn[empire] ?? AZARYN_PULSE_DAYS
		if (state.day < next) continue
		state.paragons.nextAzaryn[empire] = next + AZARYN_PULSE_DAYS
		const ethics = state.governments[empire]?.ethics ?? []
		if (ethics.some((ethic) => ethic.endsWith("militarist") || ethic.includes("gestalt")) || !contacted({ state, empire })) continue
		if (rng({ state, empire, key: "azaryn" }).random() * (AZARYN_HIT + AZARYN_MISS) >= AZARYN_HIT) continue
		state.paragons.azarynFound = true
		CHAIN_OPS.schedule({ state, empire, event: AZARYN_EVENT, days: AZARYN_DELAY.days + rng({ state, empire, key: "azaryn-delay" }).randint(0, AZARYN_DELAY.random) })
	}
}

function beholder({ state }: StateRef): void {
	if (state.paragons.beholderFound) return
	for (const empire of regulars({ state })) {
		for (const native of state.actors.primitives) {
			if (native.kind !== "pre-sapient" || native.owner >= 0 || state.paragons.rolledPresapients.includes(native.id) || !KNOWLEDGE.isSurveyed({ state, empire, system: native.system })) continue
			state.paragons.rolledPresapients.push(native.id)
			if (state.paragons.beholderFound || rng({ state, empire, key: `beholder:${native.id}` }).random() >= BEHOLDER_CHANCE) continue
			state.paragons.beholderFound = true
			fire({ state, empire, event: BEHOLDER_EVENT })
		}
	}
}

function distance({ state, a, b }: { state: StateRef["state"]; a: number; b: number }): number {
	const { positions } = state.galaxy
	return Math.hypot(positions[a * 2]! - positions[b * 2]!, positions[a * 2 + 1]! - positions[b * 2 + 1]!)
}

function sites({ state, crash, rng: draw }: SitesParams): number[] {
	const near = []
	for (let system = 0; system < state.galaxy.systemCount; system++) {
		const apart = distance({ state, a: system, b: crash })
		if (system !== crash && apart >= SITE_MIN && apart <= SITE_MAX && state.galaxy.systemOwner[system]! < 0) near.push(system)
	}
	const picked: number[] = []
	while (picked.length < SITE_COUNT && near.length > 0) picked.push(near.splice(draw.randint(0, near.length - 1), 1)[0]!)
	return picked
}

function crashSite({ state }: StateRef): void {
	const held = state.paragons.exakeides
	if (held.crashed || state.day < C.pulseDays) return
	held.crashed = true
	const draw = EVENT_ROLLS.rng({ state, key: "paragon-crash-site" })
	if (draw.random() >= CRASH_CHANCE) return
	const homes = new Set(Array.from(state.galaxy.homes))
	const open = []
	for (let system = 0; system < state.galaxy.systemCount; system++) if (!homes.has(system) && state.galaxy.systemOwner[system]! < 0) open.push(system)
	if (open.length === 0) return
	held.system = open[draw.randint(0, open.length - 1)]!
	held.sites = sites({ state, crash: held.system, rng: draw })
}

function crashVisit({ state }: StateRef): void {
	const held = state.paragons.exakeides
	if (held.system < 0 || held.empire >= 0) return
	const finder = regulars({ state }).find((empire) => KNOWLEDGE.isSurveyed({ state, empire, system: held.system }))
	if (finder === undefined) return
	held.empire = finder
	fire({ state, empire: finder, event: CRASH_EVENT })
}

function siteVisit({ state }: StateRef): void {
	const held = state.paragons.exakeides
	if (held.empire < 0 || !state.paragons.legends.some((entry) => entry.empire === held.empire && entry.id === "exakeides")) return
	const site = held.sites[held.visited]
	if (site === undefined || !KNOWLEDGE.isSurveyed({ state, empire: held.empire, system: site })) return
	const event = SITE_EVENTS[held.visited]!
	held.visited += 1
	fire({ state, empire: held.empire, event })
}

function legendary({ state }: StateRef): void {
	for (const empire of regulars({ state })) {
		if (state.paragons.legendaryOrigin.includes(empire) || OFFERS.context({ state, empire }).origin !== LEGENDARY_ORIGIN) continue
		state.paragons.legendaryOrigin.push(empire)
		fire({ state, empire, event: LEGENDARY_EVENT })
	}
}

function month({ state }: StateRef): void {
	followups({ state })
	azaryn({ state })
	beholder({ state })
	crashSite({ state })
	crashVisit({ state })
	siteVisit({ state })
	legendary({ state })
}

export const CHAIN_STARTS = { month }
