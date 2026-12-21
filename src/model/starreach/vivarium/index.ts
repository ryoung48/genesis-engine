import { ACTOR_ROSTER } from "@/model/starreach/actors/roster"
import { FAUNA_SALVAGE } from "@/model/starreach/actors/fauna/salvage"
import { PREREQUISITES } from "@/model/starreach/colonies/prerequisites"
import { FLEETS } from "@/model/starreach/fleets"
import { RNG } from "@/model/shared/random/rng"
import { MODIFIERS } from "@/model/starreach/modifiers"
import type { StepParams } from "@/model/starreach/tick/registry/types"
import { TABLES } from "@/model/starreach/tables"
import type { DomainRegistration } from "@/model/starreach/tick/registry/types"
import type { CritterRarity } from "@/model/starreach/tables/types"
import type { EmpireParams, RarityParams, SnareParams, TargetParams } from "@/model/starreach/vivarium/types"

const C = TABLES.bioShips().critters[0]
const CONTAINMENT_TRADITION = "domestication-containment-protocols"
const DAYS_PER_MONTH = 30

function rarityOf({ rng, containment }: RarityParams): CritterRarity {
	const weights = containment ? C.containmentRarityWeights : C.rarityWeights
	return rng.weightedChoice(C.rarities.map((rarity, index) => ({ v: rarity, w: weights[index]! })))!
}

function holds({ state, empire }: EmpireParams): number {
	return state.bio.critters.filter((critter) => critter.empire === empire).length
}

function capacity({ state, empire }: EmpireParams): number {
	if (!PREREQUISITES.met({ state, empire, techs: [C.gravityTech] })) return 0
	const mods = MODIFIERS.of({ state, scope: { kind: "empire", empire } })
	const mult = 1 + (mods["vivarium-capacity-mult"] ?? 0)
	return Math.min(C.maxCapacity, Math.floor((C.tankCapacity * C.tanksPerEmpire + (mods["vivarium-capacity-add"] ?? 0)) * mult)) // M39 the Grand Archive adds capacity
}

function scientistLevel({ state, empire }: EmpireParams): number {
	return Math.max(0, ...state.leaders[empire]!.roster.filter((leader) => leader.class === "scientist").map((leader) => leader.level))
}

function chance({ state, empire }: EmpireParams): number {
	const mods = MODIFIERS.of({ state, scope: { kind: "empire", empire } })
	return Math.min(1, scientistLevel({ state, empire }) * C.chancePerScientistLevel + (mods["capture-chance"] ?? 0))
}

function target({ state, system }: TargetParams) {
	for (const record of state.actors.fauna.fleets) {
		if (record.system !== system || !C.capturableCountries.includes(record.country)) continue
		const fleet = FLEETS.find({ state, id: record.fleet })
		if (fleet !== undefined && fleet.ships.length > 0) return { record, fleet }
	}
	return undefined
}

function snare({ state, empire, fleet }: SnareParams): void {
	const found = target({ state, system: fleet.system })
	if (found === undefined) return
	state.bio.empireCooldowns = state.bio.empireCooldowns.filter((entry) => entry.empire !== empire)
	state.bio.empireCooldowns.push({ empire, until: state.day + C.aiSnareIntervalDays })
	state.bio.fleetCooldowns = state.bio.fleetCooldowns.filter((entry) => entry.fleet !== fleet.id)
	state.bio.fleetCooldowns.push({ fleet: fleet.id, until: state.day + C.cooldownDays })
	const rng = RNG.createStringRng({ seed: `${state.seed}:snare:${empire}:${state.day}` })
	if (rng.random() >= chance({ state, empire })) return
	const containment = state.traditions[empire]?.taken.includes(CONTAINMENT_TRADITION) ?? false
	const room = capacity({ state, empire }) - holds({ state, empire })
	const amount = Math.min(room, found.fleet.ships.length, C.capturedShips + Math.floor(MODIFIERS.of({ state, scope: { kind: "empire", empire } })["capture-amount"] ?? 0))
	for (let taken = 0; taken < amount; taken++) {
		const rarity = rarityOf({ rng, containment })
		found.fleet.ships.pop()
		state.bio.critters.push({ empire, rarity, country: found.record.country, born: state.day })
		state.bio.captured[rarity] += 1
	}
	if (found.fleet.ships.length === 0) FLEETS.remove({ state, fleet: found.fleet })
	else found.record.salvage = FAUNA_SALVAGE.alive({ state, fleet: found.fleet })
}

function ready({ state, empire }: EmpireParams): boolean {
	if (holds({ state, empire }) >= capacity({ state, empire })) return false
	return !state.bio.empireCooldowns.some((entry) => entry.empire === empire && entry.until > state.day)
}

function monthly({ state }: StepParams): void {
	const before = state.bio.critters.length
	state.bio.critters = state.bio.critters.filter((critter) => (state.day - critter.born) / DAYS_PER_MONTH < C.maxAge * C.critterAgeMonths)
	state.bio.expired += before - state.bio.critters.length
	state.bio.fleetCooldowns = state.bio.fleetCooldowns.filter((entry) => entry.until > state.day)
	state.bio.empireCooldowns = state.bio.empireCooldowns.filter((entry) => entry.until > state.day)
	for (let empire = 0; empire < state.species.length; empire++) {
		if (ACTOR_ROSTER.kindOf({ state, empire }) !== "regular" || !ready({ state, empire })) continue
		const fleets = FLEETS.ofRole({ state, empire, role: "military" }).filter((fleet) => fleet.travelLeft === 0 && fleet.route.length === 0 && !state.bio.fleetCooldowns.some((entry) => entry.fleet === fleet.id))
		for (const fleet of fleets) {
			if (target({ state, system: fleet.system }) === undefined) continue
			snare({ state, empire, fleet })
			break
		}
	}
}

const registration: DomainRegistration = {
	modifierSources: [],
	aiSteps: [],
	monthlySteps: [monthly],
	generationSteps: [],
}

export const VIVARIUM = { registration, rarityOf, capacity, holds }
