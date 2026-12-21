import { TEXT } from "@/model/shared/text"
import type { ResearchSnapshot } from "@/model/starreach/panels/types"
import { REPEATABLES } from "@/model/starreach/research/repeatables"
import { TREE } from "@/model/starreach/research/tree"
import { CELLS } from "@/model/starreach/panels/cells"
import { technologyIcon } from "./technology-icons"
import { modifier } from "./traits"
import type { Technology, TechnologyNode } from "./types"

const technologies: Technology[] = [...TREE.techs, ...TREE.repeatables]
const children = new Map<string, string[]>()
for (const tech of technologies) {
	for (const id of tech.prerequisites) {
		const next = children.get(id) ?? []
		next.push(tech.id)
		children.set(id, next)
	}
}

const catalog = technologies.map((tech) => {
	const flags: string[] = []
	if ("rare" in tech && tech.rare) flags.push("Rare")
	if ("dangerous" in tech && tech.dangerous) flags.push("Dangerous")
	if ("startTech" in tech && tech.startTech) flags.push("Starting technology")
	if ("levels" in tech) flags.push(tech.levels > 0 ? "Repeatable up to " + tech.levels : "Repeatable")
	return {
		tech, name: CELLS.techLabel(tech.id), path: technologyIcon(tech), flags,
		category: TEXT.titleCase(tech.category.replaceAll("_", " ")),
		requires: tech.prerequisites, next: children.get(tech.id) ?? [],
		effects: Object.entries(TREE.modifiers(tech)).map(([key, value]) => modifier([key, value]).text),
		unlocks: "unlocks" in tech ? tech.unlocks.map(({ kind, id }) => TEXT.words(kind) + " · " + TEXT.words(id)) : [],
	}
}).sort((a, b) => a.tech.tier - b.tech.tier || a.name.localeCompare(b.name))

const amount = new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 })

export function researchNodes({ known, research, factor }: ResearchSnapshot) {
	const complete = new Set(known)
	const nodes = new Map<string, TechnologyNode>()
	for (const { tech, ...entry } of catalog) {
		const { id, area, tier } = tech
		const current = research.areas[area]
		const level = research.repeatables[id] ?? 0
		const learned = complete.has(id) || level > 0
		const active = current.current === id
		const offered = current.offers.includes(id)
		const base = "levels" in tech ? REPEATABLES.baseCost({ id, level }) : tech.cost
		const cost = base * factor
		const needed = TREE.tier(tier).previouslyUnlocked
		const count = needed ? TREE.countInArea({ researched: known, area, tier: tier - 1 }) : 0
		const status = active ? "Researching" : offered ? "Offered" : learned ? "Researched" : "Unresearched"
		const maxed = "levels" in tech && tech.levels > 0 && level >= tech.levels
		const banked = research.banked[id] ?? 0
		nodes.set(id, {
			...entry, id, area, tier, active, known: learned,
			status: status + (level ? " · Level " + level : ""),
			cost: maxed ? "Maximum level" : cost ? amount.format(cost) + " research" + (level ? " for next level" : "") : "No research cost",
			progress: active ? amount.format(current.progress) + " / " + amount.format(cost) : banked ? Math.round(banked * 100) + "% banked" : "",
			gate: !learned && count < needed ? count + " / " + needed + " tier " + (tier - 1) + " " + area + " technologies" : "",
		})
	}
	return nodes
}
