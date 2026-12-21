import { CONDITIONS } from "@/model/starreach/conditions"
import type { EmpireContext } from "@/model/starreach/conditions/types"
import type {
	CivicBudgetParams,
	BaseEthicParams,
	CivicFitParams,
	DeriveEthicsParams,
	GovernmentDeriveParams,
	AssembleParams,
	RollCivicsParams,
	EthicPointsParams,
	Government,
	GovernmentConditionalParams,
	GovernmentContextParams,
	GovernmentModifiersParams,
	GovernmentNameParams,
	GovernmentRollParams,
	GovernmentValidateParams,
	GovernmentValidation,
	RollAuthorityParams,
} from "@/model/starreach/government/types"
import { MODIFIERS } from "@/model/starreach/modifiers"
import type { ModifierQuery, ModifierSet, Stamped } from "@/model/starreach/modifiers/types"
import { TABLES } from "@/model/starreach/tables"
import type { Authority, Civic, Ethic, ModifierEntry } from "@/model/starreach/tables/types"

const GOVERNMENT_EFFECTS = new WeakMap<object, Stamped>()
const GOVERNMENT_BASE = new WeakMap<object, Stamped>()
const MACHINE_GESTALT_PREFERENCE = 6.5
const CORPORATE_AUTHORITY_WEIGHT = 1
const FANATIC_PREFIX = "fanatic-"

function ethicById(id: string): Ethic | undefined {
	return TABLES.ethics().ethics.find((ethic) => ethic.id === id)
}

function authorityById(id: string): Authority | undefined {
	return TABLES.authorities().authorities.find((authority) => authority.id === id)
}

function civicById(id: string): Civic | undefined {
	return TABLES.civics().civics.find((civic) => civic.id === id)
}

function context({ ethics, authority, civics, archetype, speciesClass, nomadic }: GovernmentContextParams): EmpireContext {
	return CONDITIONS.empire({
		ethics,
		authority,
		authorityKind: authorityById(authority)?.kind ?? "regular",
		civics,
		archetype,
		speciesClass,
		nomadic, // M37
	})
}

function civicBudget({ ethics, authority }: CivicBudgetParams): number {
	const entries = [
		...ethics.flatMap((id) => ethicById(id)?.modifiers ?? []),
		...(authorityById(authority)?.modifiers ?? []),
	]
	return (
		TABLES.civics().constants[0].governmentCivicPointsBase +
		(TABLES.sumModifiers(entries)["civic-points"] ?? 0)
	)
}

function validate({ government, archetype, speciesClass }: GovernmentValidateParams): GovernmentValidation {
	const reasons: string[] = []
	const ethics = government.ethics.map(ethicById)
	if (ethics.some((ethic) => !ethic)) reasons.push("unknown ethic")
	const known = ethics.filter((ethic): ethic is Ethic => ethic !== undefined)
	const axes = known.map((ethic) => ethic.axis)
	if (new Set(axes).size !== axes.length) reasons.push("two ethics on one axis")
	const points = known.reduce((sum, ethic) => sum + ethic.cost, 0)
	const ethicPoints = TABLES.ethics().constants[0].minEthicPoints
	if (points !== ethicPoints) reasons.push(`ethic points ${points} differ from ${ethicPoints}`)
	const authority = authorityById(government.authority)
	if (!authority) reasons.push(`unknown authority ${government.authority}`)
	else if (
		!CONDITIONS.evaluate({
			predicate: authority.possible,
			context: context({
				ethics: government.ethics,
				authority: government.authority,
				civics: government.civics,
				archetype,
				speciesClass,
				nomadic: government.nomadic, // M37
			}),
		})
	) {
		reasons.push(`authority ${authority.id} is not valid for these ethics`)
	}
	const civics = government.civics.map(civicById)
	if (civics.some((civic) => !civic)) reasons.push("unknown civic")
	const spent = civics.reduce((sum, civic) => sum + (civic?.cost ?? 0), 0)
	const budget = civicBudget({ ethics: government.ethics, authority: government.authority })
	if (spent > budget) reasons.push(`civic cost ${spent} exceeds ${budget}`)
	const ctx = context({
		ethics: government.ethics,
		authority: government.authority,
		civics: government.civics,
		archetype,
		speciesClass,
		nomadic: government.nomadic, // M37
	})
	for (const civic of civics) {
		if (civic && !CONDITIONS.evaluate({ predicate: civic.possible, context: ctx })) {
			reasons.push(`civic ${civic.id} is not valid`)
		}
	}
	return { valid: reasons.length === 0, reasons }
}

function name({ ethics, authority, civics, origin }: GovernmentNameParams): string {
	const text = TABLES.governmentNames()
	const context = CONDITIONS.empire({ ethics, authority, civics, origin, authorityKind: authorityById(authority)?.kind ?? "regular" })
	let best = 0
	let title = text.authorities[authority] ?? authority
	for (const rule of text.rules) {
		if (!CONDITIONS.evaluate({ predicate: rule.possible, context })) continue
		const score = CONDITIONS.weight({ weight: rule.weight, context })
		if (score <= best) continue
		best = score
		title = rule.name
	}
	return title
}

function rollEthics({ rng, archetype, speciesClass }: GovernmentRollParams): string[] {
	const chosen: string[] = []
	let remaining = TABLES.ethics().constants[0].minEthicPoints
	while (remaining > 0) {
		const used = chosen.map((id) => ethicById(id)?.axis)
		const options = TABLES.ethics()
			.ethics.filter(
				(ethic) => ethic.cost <= remaining && !used.includes(ethic.axis),
			)
			.map((ethic) => ({
				v: ethic,
				w:
					CONDITIONS.weight({
						weight: ethic.weight,
						context: context({ ethics: chosen, authority: "", civics: [], archetype, speciesClass, nomadic: false }),
					}) * (ethic.axis === "gestalt" && archetype === "machine" ? MACHINE_GESTALT_PREFERENCE : 1),
			}))
		const pick = rng.weightedChoice(options)
		if (!pick) break
		chosen.push(pick.id)
		remaining -= pick.cost
	}
	return chosen
}

function rollAuthority({ rng, ethics, archetype, speciesClass }: RollAuthorityParams): string {
	const ctx = context({ ethics, authority: "", civics: [], archetype, speciesClass, nomadic: false })
	const options = TABLES.authorities()
		.authorities.filter((authority) => CONDITIONS.evaluate({ predicate: authority.possible, context: ctx }))
		.map((authority) => ({
			v: authority.id,
			w:
				authority.kind === "megacorp"
					? CORPORATE_AUTHORITY_WEIGHT
					: CONDITIONS.weight({ weight: authority.weight, context: ctx }),
		}))
	const pick = rng.weightedChoice(options)
	if (!pick) throw new Error(`no authority fits ethics ${ethics.join(",")}`)
	return pick
}

function civicFits({ ethics, authority, civics, archetype, speciesClass, candidate, nomadic }: CivicFitParams): boolean {
	const civic = civicById(candidate)
	if (!civic || civics.includes(candidate)) return false
	const spent = civics.reduce((sum, id) => sum + (civicById(id)?.cost ?? 0), 0)
	if (spent + civic.cost > civicBudget({ ethics, authority })) return false
	const next = [...civics, candidate]
	const ctx = context({ ethics, authority, civics: next, archetype, speciesClass, nomadic })
	return next.every((id) => {
		const row = civicById(id)
		return row !== undefined && CONDITIONS.evaluate({ predicate: row.possible, context: ctx })
	})
}

function rollCivics({ rng, ethics, authority, archetype, speciesClass, nomadic }: RollCivicsParams): string[] {
	const civics: string[] = []
	for (;;) {
		const ctx = context({ ethics, authority, civics, archetype, speciesClass, nomadic })
		const options = TABLES.civics()
			.civics.filter((civic) => civicFits({ ethics, authority, civics, archetype, speciesClass, candidate: civic.id, nomadic }))
			.map((civic) => ({ v: civic.id, w: CONDITIONS.weight({ weight: civic.weight, context: ctx }) }))
			.filter((option) => option.w > 0)
		const pick = rng.weightedChoice(options)
		if (!pick) break
		civics.push(pick)
	}
	return civics
}

function assemble({ civics: fixed, ...draw }: AssembleParams): Government {
	const { ethics, authority, nomadic } = draw
	const civics = fixed === "rolled" ? rollCivics(draw) : [...fixed]
	return {
		name: name({ ethics, authority, civics, origin: "default" }),
		ethics,
		authority,
		civics,
		nomadic, // M37
		rulerId: -1,
		heirId: -1,
		termEndsDay: -1,
	}
}

function roll({ rng, archetype, speciesClass }: GovernmentRollParams): Government {
	const ethics = rollEthics({ rng, archetype, speciesClass })
	return assemble({ rng, ethics, authority: rollAuthority({ rng, archetype, speciesClass, ethics }), archetype, speciesClass, nomadic: false, civics: "rolled" })
}

function rollNomad({ rng, archetype, speciesClass }: GovernmentRollParams): Government { // M37
	const ethics = rollEthics({ rng, archetype, speciesClass })
	return assemble({ rng, ethics, authority: rollAuthority({ rng, archetype, speciesClass, ethics }), archetype, speciesClass, nomadic: true, civics: "rolled" })
}

function deriveEthics({ ethicWeights }: DeriveEthicsParams): string[] {
	const budget = TABLES.ethics().constants[0].minEthicPoints
	const ranked = Object.entries(ethicWeights)
		.filter(([, weight]) => weight > 0)
		.sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
	const chosen: string[] = []
	const axes = new Set<string>()
	let remaining = budget
	for (const [id] of ranked) {
		const row = ethicById(id)
		if (row === undefined || row.fanatic || axes.has(row.axis) || row.cost > remaining) continue
		chosen.push(id)
		axes.add(row.axis)
		remaining -= row.cost
	}
	const lead = chosen[0] === undefined ? undefined : ethicById(`${FANATIC_PREFIX}${chosen[0]}`)
	if (lead !== undefined && remaining >= lead.cost - ethicById(chosen[0]!)!.cost) chosen[0] = lead.id
	return chosen
}

function derive({ rng, archetype, speciesClass, ethicWeights, authority, civics }: GovernmentDeriveParams): Government {
	const derived = deriveEthics({ ethicWeights })
	const ethics = derived.length > 0 ? derived : rollEthics({ rng, archetype, speciesClass })
	const row = authorityById(authority)
	const fits = row !== undefined && CONDITIONS.evaluate({ predicate: row.possible, context: context({ ethics, authority: "", civics: [], archetype, speciesClass, nomadic: false }) })
	return assemble({ rng, ethics, authority: fits ? authority : rollAuthority({ rng, archetype, speciesClass, ethics }), archetype, speciesClass, nomadic: false, civics })
}

function baseEthic({ id }: BaseEthicParams): string {
	return id.startsWith(FANATIC_PREFIX) ? id.slice(FANATIC_PREFIX.length) : id
}

function ethicPoints({ government }: EthicPointsParams): Record<string, number> {
	const points: Record<string, number> = {}
	for (const id of government.ethics) {
		const base = baseEthic({ id })
		points[base] = (points[base] ?? 0) + (ethicById(id)?.cost ?? 1)
	}
	return points
}

function modifiers({ government }: GovernmentModifiersParams): ModifierSet {
	return MODIFIERS.stamped({
		cache: GOVERNMENT_BASE,
		owner: government,
		stamp: [government.ethics, government.ethics.length, government.authority, government.civics, government.civics.length],
		compute: () =>
			TABLES.sumModifiers([
				...government.ethics.flatMap((id) => ethicById(id)?.modifiers ?? []),
				...(authorityById(government.authority)?.modifiers ?? []),
				...government.civics.flatMap((id) => civicById(id)?.modifiers ?? []),
			]),
	})
}

function conditionalEntries({ government, archetype, speciesClass }: GovernmentConditionalParams): Map<string, ModifierEntry[]> {
	const ctx = context({ ethics: government.ethics, authority: government.authority, civics: government.civics, archetype, speciesClass, nomadic: government.nomadic })
	return new Map(government.civics.map((id) => [id,
		(civicById(id)?.conditional ?? [])
			.filter((block) => CONDITIONS.evaluate({ predicate: block.when, context: ctx }))
			.flatMap((block) => block.modifiers),
	]))
}

function validCivics({ government, archetype, speciesClass }: GovernmentConditionalParams): string[] {
	const ctx = context({ ethics: government.ethics, authority: government.authority, civics: government.civics, archetype, speciesClass, nomadic: government.nomadic })
	return government.civics.filter((id) => {
		const row = civicById(id)
		return row !== undefined && CONDITIONS.evaluate({ predicate: row.possible, context: ctx })
	})
}

function modifierSource({ state, scope }: ModifierQuery): ModifierSet {
	if (scope.kind !== "empire" && scope.kind !== "area") return {}
	const government = state.governments[scope.empire]
	if (government === undefined) return {}
	const { archetype, speciesClass } = state.species[scope.empire]!
	return MODIFIERS.stamped({
		cache: GOVERNMENT_EFFECTS,
		owner: government,
		stamp: [government.ethics, government.ethics.length, government.authority, government.civics, government.civics.length, archetype, speciesClass],
		compute: () => MODIFIERS.merge({ sets: [modifiers({ government }), TABLES.sumModifiers([...conditionalEntries({ government, archetype, speciesClass }).values()].flat())] }),
	})
}

export const GOVERNMENT = { conditionalEntries, derive, validate, roll, rollNomad, name, modifiers, modifierSource, baseEthic, ethicPoints, validCivics }
