import { ECONOMY } from "@/model/history/sim/engine/economy"
import { BATTLE_KIND } from "@/model/history/sim/engine/events/battle/kind"
import type {
	Siege,
	SiegeParams,
} from "@/model/history/sim/engine/events/siege/types"
import { FIELDS } from "@/model/history/sim/engine/fields"
import { MILITARY } from "@/model/history/sim/engine/military"
import { COALITION } from "@/model/history/sim/engine/military/coalition"
import { COMMITMENT } from "@/model/history/sim/engine/military/commitment"
import { RECRUITMENT } from "@/model/history/sim/engine/military/recruitment"
import { ARMY_STRENGTH } from "@/model/history/sim/engine/military/strength"
import type { CoalitionMember } from "@/model/history/sim/engine/military/types"
import { TECH_EFFECTS } from "@/model/history/sim/engine/tech-effects"

const SIEGE_GARRISON_DESTROYED = 1

import type {
	LossParams,
	PartyParams,
	PrepareParams,
} from "@/model/history/sim/engine/events/siege/troops/types"

export const SIEGE_TROOPS = {
	garrisonOf,
	besiegersOf,
	defenderOf,
	prepare,
	lose,
	party,
	empty,
}
function empty(members: CoalitionMember[]): boolean {
	return MILITARY.totalTroops(members) < SIEGE_GARRISON_DESTROYED
}

function regularsOf({ state, siege }: SiegeParams): CoalitionMember[] {
	return Object.entries(siege.garrison).map(([nation, soldiers]) => ({
		nation: Number(nation),
		soldiers,
		force: RECRUITMENT.force({ state, nation: Number(nation), soldiers }),
	}))
}

function garrisonOf(params: SiegeParams): CoalitionMember[] {
	const regulars = regularsOf(params)
	const { state, siege } = params
	if (!(siege.militia > 0)) return regulars
	const nation = defenderOf(params)
	return [
		...regulars,
		{
			nation,
			soldiers: siege.militia,
			force:
				ARMY_STRENGTH.of({ soldiers: siege.militia, share: 0 }) *
				TECH_EFFECTS.battleQuality({
					techLevel: ECONOMY.realmTechLevel({ state, p: nation }),
				}),
		},
	]
}

function besiegersOf({ state, war, siege }: SiegeParams): CoalitionMember[] {
	return MILITARY.coalition({
		state,
		war,
		side: siege.besiegerSide,
		excluded: {},
		site: siege.province,
	}).members
}

function defenderOf({ war, siege }: SiegeParams): number {
	return siege.besiegerSide === "attacker" ? war.defender : war.attacker
}

function prepare({
	state,
	war,
	attacker,
	province,
	embark,
	landing,
}: PrepareParams): Siege | null {
	if (!BATTLE_KIND.isTown({ state, province })) return null
	const besiegerSide = attacker === war.attacker ? "attacker" : "defender"
	const defendingSide = besiegerSide === "attacker" ? "defender" : "attacker"
	const defender = defendingSide === "attacker" ? war.attacker : war.defender
	const members = COALITION.sideMembers({
		war,
		side: defendingSide,
	}).map((nation) => {
		const soldiers = COMMITMENT.soldiers({ state, nation, war })
		return {
			nation,
			soldiers,
			force: RECRUITMENT.force({ state, nation, soldiers }),
		}
	})
	const total = MILITARY.totalTroops(members)
	const size = Math.min(
		RECRUITMENT.realmTargets({ state, nation: defender }).levyEligibility *
			FIELDS.prov.population.urban.get({ state, p: province }),
		SIEGE_GARRISON_FIELD_CAP * total,
	)
	if (size < SIEGE_GARRISON_DESTROYED || war.siege !== null) return null
	const garrison = MILITARY.casualties({ members, losses: size })
	const militia =
		besiegerSide === "attacker"
			? MILITIA_SHARE * FIELDS.prov.population.urban.get({ state, p: province })
			: 0
	const besiegers = MILITARY.coalition({
		state,
		war,
		side: besiegerSide,
		excluded: {},
		site: province,
	}).members
	const siege: Siege = {
		province,
		startTime: state.time,
		phase: 0,
		besieger: attacker,
		besiegerSide,
		startBesiegerStrength: MILITARY.totalForce(besiegers),
		garrison,
		militia,
		startGarrison: size + militia,
		shortages: [],
		breaches: 0,
		seaSupplied: false,
		embark,
		landing,
	}
	return MILITARY.totalForce(besiegers) >
		MILITARY.totalForce(garrisonOf({ state, war, siege }))
		? siege
		: null
}

function lose({
	state,
	war,
	siege,
	members,
	losses,
	garrison,
}: LossParams): number {
	if (!garrison)
		return sum(
			MILITARY.applyTroopLosses({
				state,
				war,
				losses: MILITARY.casualties({ members, losses }),
			}),
		)
	const params = { state, war, siege }
	const total = MILITARY.totalTroops(garrisonOf(params))
	const militia =
		total > 0 ? Math.min(siege.militia, (losses * siege.militia) / total) : 0
	if (militia > 0) {
		siege.militia -= militia
		FIELDS.prov.population.urban.set({
			state,
			p: siege.province,
			value: Math.max(0, state.popUrbanCurrent[siege.province] - militia),
		})
	}
	const split = MILITARY.applyTroopLosses({
		state,
		war,
		losses: MILITARY.casualties({
			members: regularsOf(params),
			losses: losses - militia,
		}),
	})
	for (const [nation, men] of Object.entries(split))
		if (siege.garrison[Number(nation)] !== undefined)
			siege.garrison[Number(nation)] = Math.max(
				0,
				siege.garrison[Number(nation)] - men,
			)
	return militia + sum(split)
}

function sum(split: Record<number, number>): number {
	return Object.values(split).reduce((total, men) => total + men, 0)
}

function party({ members, share }: PartyParams): CoalitionMember[] {
	return members.map((m) => ({
		...m,
		soldiers: m.soldiers * share,
		force: m.force * share,
	}))
}

const SIEGE_GARRISON_FIELD_CAP = 0.5
const MILITIA_SHARE = 0.1
