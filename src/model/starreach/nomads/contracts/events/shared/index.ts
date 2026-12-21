import { ACTOR_ROSTER } from "@/model/starreach/actors/roster"
import { RELATIONS } from "@/model/starreach/diplomacy/relations"
import { OPINION } from "@/model/starreach/diplomacy/relations/opinion"
import { EVENT_MODIFIERS } from "@/model/starreach/events/modifiers"
import type { AffordParams, ChooseParams, DelayParams, IncomeTierParams, OpinionParams, PickParams, StrangersParams, TimedParams } from "@/model/starreach/nomads/contracts/events/shared/types"
import { NOMAD_CONTRACT_SHARED } from "@/model/starreach/nomads/contracts/shared"
import { STATE } from "@/model/starreach/state"

const TIERS = {
	tier1research: { mult: 12, floor: 250, cap: 100000 },
	tier2research: { mult: 18, floor: 350, cap: 100000 },
	tier1unity: { mult: 6, floor: 100, cap: 100000 },
	tier1material: { mult: 6, floor: 100, cap: 1000 },
	tier2material: { mult: 12, floor: 150, cap: 2000 },
} // common/scripted_variables/00_scripted_variables.txt:56-110 tier1researchreward 12 / 250 / 100000, tier2researchreward 18 / 350 / 100000, tier1unityreward 6 / 100 / 100000, tier1materialreward 6 / 100 / 1000, tier2materialreward 12 / 150 / 2000

function pick<Row>({ state, rows }: PickParams<Row>): Row | undefined {
	if (rows.length === 0) return undefined
	return rows[Math.floor(STATE.rng({ state }).random() * rows.length)]
}

function choose({ state, options }: ChooseParams): void {
	pick({ state, rows: options.filter((option) => option.available) })?.run()
}

function opinion({ state, contract, arkship, kind }: OpinionParams): void {
	const modifier = kind === "positive" ? "unexpected-cargo-positive" : kind === "negative" ? "unexpected-cargo-negative" : "returned-contract-find"
	OPINION.add({ state, holder: contract.issuer, target: arkship.empire, modifier })
}

function timed({ state, empire, key, value, days }: TimedParams): void {
	EVENT_MODIFIERS.add({ state, modifier: { empire, key, value, until: state.day + days, chain: -1 } })
}

function strangers({ state, arkship }: StrangersParams): number[] {
	const found: number[] = []
	for (let empire = 0; empire < state.galaxy.homes.length; empire++) {
		if (empire === arkship.empire || !RELATIONS.hasContact({ state, a: arkship.empire, b: empire })) continue
		const kind = ACTOR_ROSTER.kindOf({ state, empire })
		if ((kind === "regular" || kind === "nomad") && !state.wars.eliminated.includes(empire)) found.push(empire)
	}
	return found
}

function holds({ state, empire, resource, amount }: AffordParams): boolean {
	return state.stockpiles[empire]!.resources[resource] >= amount
}

function spend({ state, empire, resource, amount }: AffordParams): void {
	state.stockpiles[empire]!.resources[resource] -= amount
}

function income({ state, arkship, resource, tier }: IncomeTierParams): void {
	NOMAD_CONTRACT_SHARED.monthlyIncome({ state, empire: arkship.empire, resource, ...TIERS[tier] })
}

function dueDay({ state, days, random }: DelayParams): number {
	return state.day + days + STATE.rng({ state }).randint(0, random)
}

export const NOMAD_EVENT_SHARED = { TIERS, pick, choose, opinion, timed, strangers, holds, spend, income, dueDay }
