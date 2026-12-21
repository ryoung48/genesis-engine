import { CONDITIONS } from "@/model/starreach/conditions"
import { EVENT_ROLLS } from "@/model/starreach/events/rolls"
import { FLAGS } from "@/model/starreach/flags"
import { RECRUIT } from "@/model/starreach/paragons/recruit"
import type { StateRef } from "@/model/starreach/paragons/types"
import type { FireParams, SkrandRef } from "@/model/starreach/paragons/skrand/types"
import { TIMERS } from "@/model/starreach/paragons/timers"
import { OFFERS } from "@/model/starreach/research/offers"
import { SITUATION } from "@/model/starreach/situations"
import { TABLES } from "@/model/starreach/tables"
import type { SkrandDelayRow } from "@/model/starreach/tables/types"

const ROW = TABLES.paragons().skrand[0]
const GATE_RESTORED_STAGE = "gate-restored"
const RECRUITED_FLAG = "skrand_recruited"
const STUDIED_FLAG = "studied_talon"
const ID = "skrand"
const FOUND = "paragon.3000"
const FIND_END = "paragon.3002"
const DECISION = "paragon.3003"
const REPAIRED = "paragon.3004"
const OFFER = "paragon.3005"
const PULSE = "paragon.3095"
const DEATH_SITUATION = "situation-paragon-skrand-sickness"
const COMMANDER_PULSE = "paragon.3030"
const INTEGRATION_EVENT = "paragon.3031"
const INTEGRATION_SITUATION = "situation-paragon-skrand-integration"
const CRISIS_PULSE = "paragon.3050"
const UPGRADE_PULSE = "paragon.3040"
const COMMANDER_UNITY_PRICE = 10000
const FANATIC_INSULAR = "fanatic-insular"
const FANATIC_OPEN = "fanatic-open"

function delayOf({ from, to }: { from: string; to: string }): SkrandDelayRow {
	return ROW.chain.find((row) => row.from === from && row.to === to)!
}

function rng({ state, empire, key }: SkrandRef & { key: string }) {
	return EVENT_ROLLS.rng({ state, key: `paragon-skrand:${key}:${empire}:${state.day}` })
}

function found({ state }: StateRef): void {
	for (const site of state.megastructures.sites) {
		if (site.stage !== GATE_RESTORED_STAGE || state.paragons.rolledGates.includes(site.id) || state.stockpiles[site.empire] === undefined) continue
		state.paragons.rolledGates.push(site.id)
		if (state.paragons.skrandFound) continue
		const context = OFFERS.context({ state, empire: site.empire })
		const hit = CONDITIONS.weight({ weight: ROW.gate.hit, context })
		if (rng({ state, empire: site.empire, key: `gate:${site.id}` }).random() * (hit + ROW.gate.miss) >= hit) continue
		state.paragons.skrandFound = true
		TIMERS.schedule({ state, empire: site.empire, event: FOUND, delay: ROW.gate.delay })
	}
}

function ethics({ state, empire }: SkrandRef): string[] {
	return state.governments[empire]?.ethics ?? []
}

function repairOpen({ state, empire }: SkrandRef): boolean {
	const context = OFFERS.context({ state, empire })
	return !CONDITIONS.evaluate({ predicate: { op: "gestalt", value: true }, context }) && !ethics({ state, empire }).includes(FANATIC_INSULAR)
}

function attackOpen({ state, empire }: SkrandRef): boolean {
	return !ethics({ state, empire }).includes(FANATIC_OPEN)
}

function decide({ state, empire }: SkrandRef): void {
	const options = [repairOpen({ state, empire }) ? "repair" : "", attackOpen({ state, empire }) ? "attack" : ""].filter((option) => option !== "")
	if (options.length === 0) return
	const choice = options[rng({ state, empire, key: "decide" }).randint(0, options.length - 1)]!
	if (choice === "repair") {
		TIMERS.schedule({ state, empire, event: REPAIRED, delay: { days: ROW.projects.repair, random: 0 } })
	}
}

function recruit({ state, empire }: SkrandRef): void {
	const row = ROW.leader
	RECRUIT.hire({ state, empire, preset: { id: ID, name: row.name, class: row.class, level: row.level, ethic: row.ethic, age: ageOf(), traits: row.traits, immortal: false, tier: "legendary", pendingNegative: 0 } })
	FLAGS.raise({ state, empire, flag: RECRUITED_FLAG })
	TIMERS.schedule({ state, empire, event: PULSE, delay: ROW.firstPulse })
}

function ageOf(): number {
	const classes = TABLES.leaderClasses().constants[0]
	return (classes.leaderAgeMin + classes.leaderAgeMax) / 2
}

function offer({ state, empire }: SkrandRef): void {
	if (rng({ state, empire, key: "offer" }).random() < 0.5) recruit({ state, empire })
}

function skrandLeader({ state, empire }: SkrandRef) {
	const legend = state.paragons.legends.find((entry) => entry.empire === empire && entry.id === ID)
	return legend === undefined ? undefined : state.leaders[empire]!.roster.find((leader) => leader.id === legend.leader)
}

function release({ state, empire }: SkrandRef): void {
	const leaders = state.leaders[empire]!
	const leader = skrandLeader({ state, empire })
	if (leader !== undefined) leaders.roster = leaders.roster.filter((entry) => entry !== leader)
	state.paragons.legends = state.paragons.legends.filter((entry) => !(entry.empire === empire && entry.id === ID))
	delete FLAGS.of({ state, empire })[RECRUITED_FLAG]
	state.paragons.timers = state.paragons.timers.filter((timer) => !(timer.empire === empire && (timer.event === PULSE || timer.event === INTEGRATION_EVENT)))
}

function startSituation({ state, empire, type }: SkrandRef & { type: string }): void {
	if (state.situations.active.some((entry) => entry.type === type && entry.empire === empire)) return
	SITUATION.start({ state, type, empire, target: -1 })
}

function commanders({ state, empire }: SkrandRef) {
	return state.leaders[empire]!.roster.filter((leader) => leader.class === "commander" && !leader.isRuler && !leader.isHeir && !leader.isNode && !(state.paragons.legends.some((entry) => entry.empire === empire && entry.id === ID && entry.leader === leader.id)))
}

function commanderFight({ state, empire }: SkrandRef): boolean {
	const others = commanders({ state, empire })
	if (others.length === 0) return false
	const stock = state.stockpiles[empire]!.resources
	const options = ["fire", "keep", ...(stock.unity >= COMMANDER_UNITY_PRICE ? ["pay"] : [])]
	const choice = options[rng({ state, empire, key: "fight" }).randint(0, options.length - 1)]!
	if (choice === "keep") release({ state, empire })
	else {
		if (choice === "fire") state.leaders[empire]!.roster = state.leaders[empire]!.roster.filter((leader) => leader !== others[0])
		else stock.unity -= COMMANDER_UNITY_PRICE
		TIMERS.schedule({ state, empire, event: INTEGRATION_EVENT, delay: delayOf({ from: COMMANDER_PULSE, to: INTEGRATION_EVENT }) })
	}
	return true
}

function crisisOn({ state }: StateRef): boolean {
	const crisis = state.actors.crisis
	return crisis.spawnDay >= 0 && !crisis.defeated
}

function pulseEvent({ state, empire }: SkrandRef): void {
	const fired = state.situations.fired
	const rows = ROW.pulse.filter((row) => !fired.includes(`${row.event}:${empire}`))
	const total = rows.reduce((sum, row) => sum + row.weight, 0)
	if (rows.length === 0 || total <= 0) return
	let roll = rng({ state, empire, key: "pulse" }).random() * total
	const row = rows.find((entry) => (roll -= entry.weight) < 0) ?? rows[rows.length - 1]!
	const open =
		row.event === COMMANDER_PULSE
			? commanders({ state, empire }).length > 0
			: row.event === UPGRADE_PULSE
				? FLAGS.value({ state, empire, flag: STUDIED_FLAG }) > 0
				: row.event === CRISIS_PULSE
					? crisisOn({ state })
					: true
	if (!open) return
	fired.push(`${row.event}:${empire}`)
	if (row.event === COMMANDER_PULSE) {
		commanderFight({ state, empire })
		return
	}
	if (row.starts.length === 0 || rng({ state, empire, key: `start:${row.event}` }).random() >= row.startChance) return
	for (const type of row.starts) startSituation({ state, empire, type })
}

function pulse({ state, empire }: SkrandRef): void {
	if (FLAGS.value({ state, empire, flag: RECRUITED_FLAG }) === 0) return
	pulseEvent({ state, empire })
	TIMERS.schedule({ state, empire, event: PULSE, delay: ROW.repeatPulse })
}

function fire({ state, empire, event }: FireParams): void {
	if (event === FOUND) TIMERS.schedule({ state, empire, event: "paragon.3001", delay: delayOf({ from: FOUND, to: "paragon.3001" }) })
	else if (event === "paragon.3001") TIMERS.schedule({ state, empire, event: FIND_END, delay: delayOf({ from: "paragon.3001", to: FIND_END }) })
	else if (event === FIND_END) TIMERS.schedule({ state, empire, event: DECISION, delay: { days: ROW.projects.reach, random: 0 } })
	else if (event === DECISION) decide({ state, empire })
	else if (event === REPAIRED) TIMERS.schedule({ state, empire, event: OFFER, delay: delayOf({ from: REPAIRED, to: OFFER }) })
	else if (event === OFFER) offer({ state, empire })
	else if (event === PULSE) pulse({ state, empire })
	else if (event === INTEGRATION_EVENT && FLAGS.value({ state, empire, flag: RECRUITED_FLAG }) > 0) startSituation({ state, empire, type: INTEGRATION_SITUATION })
}

function settle({ state }: StateRef): void {
	for (const record of state.situations.records) {
		if (record.type !== DEATH_SITUATION || record.outcome !== "complete" || record.end !== state.day) continue
		if (FLAGS.value({ state, empire: record.empire, flag: RECRUITED_FLAG }) > 0) release({ state, empire: record.empire })
	}
	for (let empire = 0; empire < state.leaders.length; empire++) {
		if (FLAGS.value({ state, empire, flag: RECRUITED_FLAG }) > 0 && skrandLeader({ state, empire }) === undefined) release({ state, empire })
	}
}

export const SKRAND = { found, fire, settle, release }
