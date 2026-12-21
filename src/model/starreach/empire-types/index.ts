import { GESTALT } from "@/model/starreach/empire-types/gestalt"
import { CONDITIONS } from "@/model/starreach/conditions"
import type { EmpireContext } from "@/model/starreach/conditions/types"
import type {
	EmpireContextParams,
	EmpireHoldsParams,
	EmpireType,
	EmpireTypeModifiersParams,
	EmpireTypeRollParams,
	EmpireTypeValidateParams,
	EmpireTypeValidation,
	GestaltParams,
	KindParams,
} from "@/model/starreach/empire-types/types"
import type { ModifierQuery, ModifierSet } from "@/model/starreach/modifiers/types"
import { TABLES } from "@/model/starreach/tables"
import type { AuthorityKind } from "@/model/starreach/tables/types"

function kind({ authority }: KindParams): AuthorityKind {
	const row = TABLES.authorities().authorities.find((candidate) => candidate.id === authority)
	if (!row) throw new Error(`unknown authority ${authority}`)
	return row.kind
}

function gestalt({ empireType }: GestaltParams): boolean {
	return CONDITIONS.evaluate({
		predicate: { op: "gestalt", value: true },
		context: CONDITIONS.empire({ authorityKind: empireType.kind }),
	})
}

function context({ species, government, origin }: EmpireContextParams): EmpireContext {
	return CONDITIONS.empire({
		ethics: government.ethics,
		authority: government.authority,
		authorityKind: kind({ authority: government.authority }),
		civics: government.civics,
		origin,
		traits: species.form === "cyborg" ? [...species.traits, "cybernetic"] : species.traits, // M40
		archetype: species.archetype,
		speciesClass: species.speciesClass,
		idealClass: species.idealClass,
		nomadic: government.nomadic, // M37
	})
}

function holds({ state, empire, predicate }: EmpireHoldsParams): boolean {
	const ctx = context({ species: state.species[empire]!, government: state.governments[empire]!, origin: state.empireTypes[empire]!.origin })
	return CONDITIONS.evaluate({ predicate, context: ctx })
}

function roll({ rng, species, government, taken, rejected }: EmpireTypeRollParams): EmpireType {
	const ctx = context({ species, government, origin: "default" })
	const machine = kind({ authority: government.authority }) === "machine"
	const options = TABLES.origins()
		.origins.filter((origin) => !rejected.includes(origin.id) && !(origin.maxOnce && taken.includes(origin.id)) && !(origin.blocksMachine && machine))
		.filter((origin) => CONDITIONS.evaluate({ predicate: origin.possible, context: ctx }))
		.filter((origin) => !government.nomadic || !CONDITIONS.evaluate({ predicate: origin.possible, context: { ...ctx, nomadic: false } })) // M37 nomad empires only take origins that need a nomadic start
		.map((origin) => ({
			v: origin.id,
			w: CONDITIONS.weight({ weight: origin.weight, context: ctx }),
		}))
	const origin = rng.weightedChoice(options)
	if (!origin) throw new Error("no origin is valid")
	return { kind: kind({ authority: government.authority }), origin }
}

function validate({ empireType, species, government }: EmpireTypeValidateParams): EmpireTypeValidation {
	const reasons: string[] = []
	if (empireType.kind !== kind({ authority: government.authority })) {
		reasons.push(`kind ${empireType.kind} does not match authority ${government.authority}`)
	}
	const origin = TABLES.origins().origins.find((row) => row.id === empireType.origin)
	if (!origin) reasons.push(`unknown origin ${empireType.origin}`)
	else if (
		!CONDITIONS.evaluate({
			predicate: origin.possible,
			context: context({ species, government, origin: origin.id }),
		})
	) {
		reasons.push(`origin ${origin.id} is not valid`)
	}
	return { valid: reasons.length === 0, reasons }
}

function modifiers({ empireType }: EmpireTypeModifiersParams): ModifierSet {
	const origin = TABLES.origins().origins.find((row) => row.id === empireType.origin)
	return TABLES.sumModifiers(origin?.modifiers ?? [])
}

function modifierSource({ state, scope }: ModifierQuery): ModifierSet {
	if (scope.kind !== "empire" && scope.kind !== "area") return {}
	const empireType = state.empireTypes[scope.empire]
	if (!empireType) return {}
	const own = modifiers({ empireType })
	const founder = scope.kind === "empire" ? state.species[scope.empire] : undefined
	return founder !== undefined && GESTALT.machineSpecies({ species: founder }) ? { ...own, "leader-lifespan": (own["leader-lifespan"] ?? 0) + GESTALT.CONSTANTS.machineLeaderLifespan } : own
}

export const EMPIRE_TYPES = { kind, gestalt, context, holds, roll, validate, modifiers, modifierSource }
