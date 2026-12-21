import { TEXT } from "@/model/shared/text"
import { COLONY_FEATURES } from "@/model/starreach/colonies/features"
import type { Surface } from "@/model/starreach/colonies/features/types"
import { CELLS } from "@/model/starreach/panels/cells"
import { TABLES } from "@/model/starreach/tables"
import type { Effect, Trait } from "./types"

const deposits = new Map(TABLES.deposits().deposits.map((row) => [row.id, row]))
const blockers = new Map(TABLES.blockers().blockers.map((row) => [row.id, row]))
const lowerIsBetter = new Set(["building-cost", "amenities-use", "job-upkeep"])
const flat = new Set([
	"election-variance", "natural-district-cap", "colony-ship-food", "assembly-points", "pop-output",
	"ascension-slots", "capture-amount", "civic-points", "command-limit", "district-housing",
	"mutation-slots", "stockpile-cap", "swarm-limit",
	"district-cap", "job-extra", "stability", "attunement", "influence-income",
	"intel-encryption", "intel-decryption", "envoys", "colony-start-city-districts",
	"councilor-skill", "leader-pool", "aura-intensity-add", "cloaking-strength",
	"district-cap-class", "edict-capacity", "leader-cap", "leader-initial-skill",
	"leader-skill-add", "leader-lifespan", "leader-negative-traits", "leader-trait-options", "restored-node-skill",
	"ruler-level", "ship-disengage-opportunities", "ship-hyperlane-range", "ship-sensor-range",
	"starbase-capacity", "tech-alternatives", "trait-picks", "trait-points", "trust-cap",
	"arc-furnace-limit", "citadel-limit", "habitat-district-cap", "megastructure-limit",
])
const labels: Record<string, string> = {
	"pop-output": "monthly production per 100 pops", "influential-workforce": "bonus workforce in influential jobs",
	"colony-ship-food": "food per colony ship", "assembly-points": "monthly pop assembly",
	"outpost-distance": "outpost influence cost from distance", "outpost-influence": "outpost influence cost",
	"stockpile-cap": "storage capacity", "natural-district-cap": "districts on natural worlds",
	"election-variance": "years of election term variation", "research-category": "research speed",
	"leader-skill-add": "leader skill", "habitability-ceil": "maximum habitability",
	"habitability-floor": "minimum habitability", "pop-growth": "population growth",
	"district-cap": "district capacity", "job-extra": "extra job output",
	"colony-start-city-districts": "city districts on new colonies",
	"empire-size-penalty": "empire size penalties", "naval-cap": "naval capacity",
	"ship-speed": "sublight speed", "ship-windup": "drive charge time",
	"intel-encryption": "encryption", "intel-decryption": "codebreaking",
	"leader-xp": "leader experience", "ruler-xp": "ruler experience",
	"tech-alternatives": "research alternatives", "founder-growth": "founder species growth",
	"leader-lifespan": "years of leader lifespan", "attunement-mult": "attunement gain",
	"job-output": "job output", "influence-income": "monthly influence",
	"station-output": "station output", "empire-size": "empire size",
	"government-ethic-attraction": "governing ethics attraction",
}
export const signed = new Intl.NumberFormat("en-US", {
	signDisplay: "exceptZero",
	maximumFractionDigits: 3,
})
export const percent = new Intl.NumberFormat("en-US", {
	style: "percent",
	signDisplay: "exceptZero",
	maximumFractionDigits: 1,
})

export function modifier([key, value]: [string, number]): Effect {
	const [kind, ...scope] = key.split(":")
	const amount = flat.has(kind!) ? signed.format(value) : percent.format(value)
	const label =
		kind === "district-cap-mult" ? "district capacity" : labels[kind!] ?? TEXT.words(kind!.replace(/-mult$/, ""))
	const target = scope.length
		? " (" + scope.map(CELLS.resource).join(", ") + ")"
		: ""
	return {
		text: amount + " " + label + target,
		sign: lowerIsBetter.has(kind!) ? -value : value,
	}
}

function depositEffects(id: string): Effect[] {
	const row = deposits.get(id)
	if (!row) return []
	return [
		...Object.entries(row.districtMax).map(([key, value]) => ({
			text: signed.format(value) + " " + TEXT.words(key) + " districts",
			sign: value,
		})),
		...Object.entries(row.produces).map(([key, value]) => ({
			text: signed.format(value) + " " + CELLS.resource(key),
			sign: value,
		})),
	]
}

function tone(effects: Effect[]): Trait["tone"] {
	const good = effects.some((effect) => effect.sign > 0)
	const bad = effects.some((effect) => effect.sign < 0)
	return good && bad ? "Mixed" : good ? "Benefit" : bad ? "Drawback" : "Other"
}

export function planetTraits({
	features,
	blockers: obstacles,
	deposits: resources,
}: Surface) {
	const modifiers: Trait[] = []
	const blockersList: Trait[] = []
	const surfaceDeposits: Trait[] = []
	for (const id of features) {
		const effects = Object.entries(COLONY_FEATURES.effects(id)).map(modifier)
		modifiers.push({ name: TEXT.words(id), effects, tone: tone(effects) })
	}
	for (const id of obstacles) {
		const row = blockers.get(id)
		const effects: Effect[] = []
		if (row?.districtCapAdd)
			effects.push({
				text: signed.format(row.districtCapAdd) + " district slots",
				sign: row.districtCapAdd,
			})
		if (row?.clearable)
			effects.push({ text: "Clear in " + row.clearDays + " days", sign: 0 })
		blockersList.push({ name: TEXT.words(id), effects, tone: "Blocker" })
	}
	for (const id of resources) {
		surfaceDeposits.push({
			name: TEXT.words(id),
			effects: depositEffects(id),
			tone: "Deposit",
		})
	}
	return [
		{ label: "Surface deposits", rows: surfaceDeposits },
		{ label: "Planet modifiers", rows: modifiers },
		{ label: "Blockers", rows: blockersList },
	].filter((section) => section.rows.length > 0)
}
export function orbitalYields(ids: string[]) {
	const totals = new Map<string, number>()
	const surface: string[] = []
	let count = 0
	for (const id of ids) {
		const deposit = deposits.get(id)
		if (!deposit?.station) {
			surface.push(id)
			continue
		}
		count++
		for (const [resource, value] of Object.entries(deposit.produces)) {
			totals.set(resource, (totals.get(resource) ?? 0) + value)
		}
	}
	const label = Array.from(
		totals,
		([key, value]) => CELLS.resource(key) + " " + Number(value.toFixed(2)),
	).join(" · ")
	return { totals, surface, label, count }
}
