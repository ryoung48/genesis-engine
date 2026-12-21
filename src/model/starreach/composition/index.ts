import { COMBAT } from "@/model/starreach/combat"
import { COUNTER } from "@/model/starreach/designs/counter"
import type { DefenseProfile } from "@/model/starreach/designs/counter/types"
import type { BlendParams, EnemiesAtParams, ObserveParams, SampleParams } from "@/model/starreach/composition/types"
import type { Fleet } from "@/model/starreach/fleets/types"
import type { DomainRegistration, StepParams } from "@/model/starreach/tick/registry/types"

const OBSERVE_BLEND = 0.25

function sampleOf({ state, enemies }: SampleParams): DefenseProfile | undefined {
	let ships = 0
	let shield = 0
	let armor = 0
	let hull = 0
	let guided = 0
	let damage = 0
	for (const fleet of enemies) {
		for (const ship of fleet.ships) {
			if (ship.design < 0) continue
			const { stats } = state.designs[fleet.empire]!.designs[ship.design]!
			ships += 1
			shield += ship.max.shield
			armor += ship.max.armor
			hull += ship.max.hull
			guided += stats.guidedPerTick
			damage += stats.damagePerTick
		}
	}
	if (ships === 0) return undefined
	return { shield: shield / ships, armor: armor / ships, hull: hull / ships, guided: damage > 0 ? guided / damage : 0, samples: 1 }
}

function blend({ profile, sample }: BlendParams): DefenseProfile {
	if (profile.samples === 0) return sample
	const keep = 1 - OBSERVE_BLEND
	return {
		shield: profile.shield * keep + sample.shield * OBSERVE_BLEND,
		armor: profile.armor * keep + sample.armor * OBSERVE_BLEND,
		hull: profile.hull * keep + sample.hull * OBSERVE_BLEND,
		guided: profile.guided * keep + sample.guided * OBSERVE_BLEND,
		samples: profile.samples + 1,
	}
}

function observe({ state, empire, enemies }: ObserveParams): void {
	const sample = sampleOf({ state, enemies })
	if (sample === undefined) return
	state.composition.profiles[empire] = blend({ profile: COUNTER.profileOf({ state, empire }), sample })
}

function enemiesAt({ state, empire, system }: EnemiesAtParams): Fleet[] {
	return state.fleets.fleets.filter(
		(fleet) => fleet.system === system && fleet.travelLeft === 0 && fleet.role === "military" && COMBAT.hostile({ state, a: empire, b: fleet.empire }),
	)
}

function month({ state }: StepParams): void {
	for (let empire = 0; empire < state.composition.profiles.length; empire++) {
		const systems = new Set<number>()
		for (const fleet of state.fleets.fleets) {
			if (fleet.empire === empire && fleet.role === "military" && fleet.travelLeft === 0) systems.add(fleet.system)
		}
		const enemies = [...systems].flatMap((system) => enemiesAt({ state, empire, system }))
		observe({ state, empire, enemies })
	}
}

function seed({ state }: StepParams): void {
	state.composition.profiles = Array.from({ length: state.species.length }, () => ({ ...COUNTER.NO_PROFILE }))
}

function addEmpire({ state }: StepParams): void {
	state.composition.profiles.push({ ...COUNTER.NO_PROFILE })
}

const registration: DomainRegistration = {
	modifierSources: [],
	aiSteps: [],
	monthlySteps: [month],
	generationSteps: [seed],
}

export const COMPOSITION = { OBSERVE_BLEND, registration, observe, month, addEmpire }
