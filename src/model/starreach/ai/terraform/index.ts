import { ACTOR_ROSTER } from "@/model/starreach/actors/roster"
import type {
	BestParams,
	ClassHabitabilityParams,
	ConvertParams,
	OwnedBodiesParams,
	Choice,
	ShouldParams,
} from "@/model/starreach/ai/terraform/types"
import { AI_BUDGET } from "@/model/starreach/ai/budget"
import { COMMANDS } from "@/model/starreach/commands"
import { SPECIES_HABITABILITY } from "@/model/starreach/generation/habitability"
import type { StepParams } from "@/model/starreach/tick/registry/types"
import { TERRAFORM } from "@/model/starreach/terraform"

const MIN_GAIN = 0.1
const UNGATED_ARCHETYPES = ["lithoid", "machine", "robot"]

function habitabilityOf({ state, empire, classId }: ClassHabitabilityParams): number {
	return SPECIES_HABITABILITY.of({ species: state.species[empire]!, planetClass: classId, homeworld: false })
}

function shouldTerraform({ state, empire, link }: ShouldParams): boolean {
	const species = state.species[empire]!
	return !UNGATED_ARCHETYPES.includes(species.archetype) && species.form !== "cyborg" && species.idealClass === link.to
}

function ownedBodies({ state }: OwnedBodiesParams): Map<number, number[]> {
	const owned = new Map<number, number[]>()
	const { classId, system } = state.worlds.bodies
	for (let body = 0; body < classId.length; body++) {
		const owner = state.galaxy.systemOwner[system[body]!]!
		if (owner < 0) continue
		const list = owned.get(owner)
		if (list === undefined) owned.set(owner, [body])
		else list.push(body)
	}
	return owned
}

function best({ state, empire, bodies, special }: BestParams): Choice | undefined {
	let pick: Choice | undefined
	for (const body of bodies) {
		const current = habitabilityOf({ state, empire, classId: state.worlds.bodies.classId[body]! })
		const size = state.worlds.bodies.size[body]!
		for (const link of TERRAFORM.available({ state, empire, body })) {
			if (link.special !== special || !AI_BUDGET.affords({ state, empire, category: "terraforming", cost: TERRAFORM.costOf({ state, empire, link }) })) continue
			if (link.gated && !shouldTerraform({ state, empire, link })) continue
			const delta = habitabilityOf({ state, empire, classId: link.to }) - current
			if (delta <= MIN_GAIN) continue
			const score = link.aiWeight * (link.gated ? 1 : delta)
			if (pick === undefined || score > pick.score || (score === pick.score && size > pick.size)) pick = { body, toClass: link.to, score, size }
		}
	}
	return pick
}

function convert({ state, special }: ConvertParams): void {
	const owned = ownedBodies({ state })
	for (let empire = 0; empire < state.stockpiles.length; empire++) {
		if (!ACTOR_ROSTER.runsAi({ state, empire }) || !ACTOR_ROSTER.hasBorders({ state, empire })) continue // M37b: nomads hold no systems
		const bodies = (owned.get(empire) ?? []).filter((body) => !TERRAFORM.active({ state, body }))
		const pick = best({ state, empire, bodies, special })
		if (pick === undefined) continue
		const command = { kind: "terraform", empire, body: pick.body, toClass: pick.toClass } as const
		if (COMMANDS.validate({ state, command }).accepted) AI_BUDGET.apply({ state, command, category: "terraforming" })
	}
}

function step({ state }: StepParams): void {
	convert({ state, special: false })
}

export const AI_TERRAFORM = { step, convert }
