import { NAMES } from "@/model/starreach/names"
import { TEXT } from "@/model/shared/text"
import { CELLS } from "@/model/starreach/panels/cells"
import type { GovernmentItem } from "@/model/starreach/panels/types"
import { PROGRESSION } from "@/model/starreach/leaders/progression"
import { TABLES } from "@/model/starreach/tables"
import unmapped from "@/model/starreach/tables/text/government-unmapped.json"
import type { OriginStartOp } from "@/model/starreach/tables/types"
import traitDetails from "@/model/starreach/tables/text/species-traits.json"
import { traitArt } from "./species"
import { identities, variants } from "./identities"
import { modifier, percent, signed } from "./traits"
import type { SourceEffect } from "./types"

const costs = new Map(TABLES.speciesTraits().traits.map(({ id, cost }) => [id, cost]))
const traits = new Map(Object.entries(traitDetails))
const infernal = TABLES.infernals().constants[0].traits
const pops = TABLES.economy().constants[0].popsPerJob
const slag = signed.format(infernal.slag.output) + " " + CELLS.resource(infernal.slag.resource) + " output (excludes undesirables)"
const special: Record<string, string> = {
	"pyroclastic": percent.format(infernal.pyroclastic.growth) + " population growth on " + TEXT.words(infernal.pyroclastic.class) + " worlds",
	"unbreakable-resolve": signed.format(infernal.unbreakable.stability) + " stability per " + pops + " citizens or residents (max " + infernal.unbreakable.limit + ")",
	"crucible-community": "+" + infernal.crucible.edictFund + " edict capacity per " + pops + " pops",
	"shell-slag": slag,
	"robot-assembly-slag": slag,
}
const sourceEffects: Record<string, SourceEffect[]> = unmapped
const capital = new Map(TABLES.decisions().modifiers.map((row) => [row.id, row.modifiers]))
const sourceLabels: Record<string, string> = {
	leader_species_weight_mult: "leader selection weight",
	pop_slave_happiness: "slave happiness",
	civilian_and_maintenance_drone_cat_bonus_workforce_mult: "civilian and maintenance drone bonus workforce",
	planet_pop_assembly_add: "monthly pop assembly",
	planet_colony_development_speed_mult: "colony development speed",
	country_enclave_capacity_add: "enclave capacity",
	pop_citizen_happiness: "citizen happiness",
	country_starbase_influence_cost_distance_mult: "outpost influence cost from distance",
	subject_holding_owner_max_buildings_add: "holdings per subject",
	planet_non_artificial_max_districts_add: "districts on natural worlds",
	country_resource_max_consumer_goods_add: "consumer goods storage",
	add_base_country_intel: "base intelligence",
}

function original({ key, value, condition }: SourceEffect) {
	const relative = key.endsWith("_mult") || ["pop_slave_happiness", "pop_citizen_happiness", "councilor_research_exp_gain", "arkship_action_speed"].includes(key)
	const amount = relative ? percent.format(value) : signed.format(value)
	const label = sourceLabels[key] ?? key
		.replace(/^(category|country|planet|weapon_type|civic|pop_cat)_/, "")
		.replace(/_(mult|add)$/, "")
		.replace(/_produces$/, " output")
		.replaceAll("_", " ")
	return amount + " " + label + (condition ? " (" + condition + ")" : "")
}

function starting(op: OriginStartOp): string[] {
	switch (op.kind) {
		case "home-class": return ["Homeworld: " + TEXT.words(op.class)]
		case "home-size": return ["Homeworld size " + op.size]
		case "home-template": return ["Starting system: " + TEXT.words(op.template.replace(/^origin-/, ""))]
		case "founder-trait": return ["Founder trait: " + TEXT.words(op.trait)]
		case "pops": return [signed.format(op.delta) + " founder pops"]
		case "secondary-species": return [op.pops + " secondary pops (" + TEXT.words(op.name || op.archetype) + ")"]
		case "districts": return [signed.format(op.delta) + " " + TEXT.words(op.district) + (Math.abs(op.delta) === 1 ? " district" : " districts")]
		case "building": return ["Building: " + TEXT.words(op.id)]
		case "deposit": return ["Deposit: " + TEXT.words(op.id)]
		case "tech": return ["Technology: " + TEXT.words(op.id)]
		case "stockpile": return [signed.format(op.amount) + " " + CELLS.resource(op.resource)]
		case "devastation": return [op.amount + "% devastation"]
		case "flag": return []
		case "capital-modifier": {
			const duration = op.days < 0 ? "permanent" : CELLS.number(op.days / PROGRESSION.DAYS_PER_YEAR) + " years"
			const effects = Object.entries(TABLES.sumModifiers(capital.get(op.id) ?? []))
			return ["Capital (" + duration + ")", ...effects.map((effect) => modifier(effect).text)]
		}
	}
}

export function identity(item: GovernmentItem) {
	if (item.kind === "preference") {
		const grouped = new Map<number, string[]>()
		for (const [id, value] of Object.entries(item.effects)) grouped.set(value, [...grouped.get(value) ?? [], NAMES.planetClass(id).replace(/ World$/, "")])
		return { ...traitArt.preference!, fanatic: false, negative: false, cost: "", start: [], omitted: [],
			effects: [...grouped].sort(([a], [b]) => b - a).map(([value, worlds]) => Math.round(value * 100) + "% " + worlds.join(", ")) }
	}
	const fanatic = item.kind === "ethic" && item.id.startsWith("fanatic-")
	const id = fanatic ? item.id.slice(8) : item.id
	const cost = item.kind === "trait" ? costs.get(id) : undefined
	const trait = item.kind === "trait" ? traits.get(id) : undefined
	const entry = item.kind === "trait" ? traitArt[trait?.style ?? id] : identities[variants[id] ?? id]
	if (!entry) return null
	const effects = Object.entries(item.effects).filter(([, value]) => value !== 0).map((effect) => modifier(effect).text)
	const omitted = (trait?.extra ?? sourceEffects[item.kind + ":" + item.id] ?? []).map(original)
	if (trait) {
		const leading = TABLES.speciesTraits().traits.find((row) => row.id === id)?.leading ?? []
		for (const { faction, modifiers } of leading) {
			for (const line of Object.entries(TABLES.sumModifiers(modifiers))) effects.push(TEXT.capitalize(faction) + " leadership · " + modifier(line).text)
		}
	}
	if (trait?.triggered) omitted.push("Additional conditional effects")
	if (item.kind === "trait" && special[id]) effects.push(special[id])
	return {
		...entry,
		fanatic,
		negative: (cost ?? 0) < 0 || id.startsWith("unplugged-cybernetic-negatives-"),
		cost: cost ? signed.format(cost) : "",
		effects,
		start: item.start.flatMap(starting),
		omitted,
	}
}
