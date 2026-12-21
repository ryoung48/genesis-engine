import { CONDITIONS } from "@/model/starreach/conditions"
import { MODIFIERS } from "@/model/starreach/modifiers"
import type { ExplainLine, ModifierQuery, ModifierSet, ResearchArea, Stamped } from "@/model/starreach/modifiers/types"
import { FEDERATION_PACTS } from "@/model/starreach/diplomacy/federations/pacts"
import { COST } from "@/model/starreach/research/cost"
import { OFFERS } from "@/model/starreach/research/offers"
import { REPEATABLES } from "@/model/starreach/research/repeatables"
import { TREE } from "@/model/starreach/research/tree"
import type {
	AddEmpireParams,
	AreaProgress,
	AreaRef,
	BankParams,
	EmpireRef,
	CompleteParams,
	EmpireResearch,
	ItemizedParams,
	GrantParams,
	ResearchParams,
	ResearchResult,
	SpeedParams,
} from "@/model/starreach/research/types"
import { TABLES } from "@/model/starreach/tables"
import type { DomainRegistration, StepParams } from "@/model/starreach/tick/registry/types"

const TECH_EFFECTS = new WeakMap<object, Stamped>()
const AGREEMENT_SPEED = TABLES.diplomacy().constants[0].researchAgreementSpeedMult
const AREAS: readonly ResearchArea[] = ["physics", "society", "engineering"]

function emptyArea(): AreaProgress {
	return { offers: [], current: "", progress: 0 }
}

function emptyResearch(): EmpireResearch {
	return {
		areas: { physics: emptyArea(), society: emptyArea(), engineering: emptyArea() },
		repeatables: {},
		banked: {},
		options: [],
	}
}

function agreementSpeed({ state, empire, area }: SpeedParams): number {
	const { current } = state.research[empire]!.areas[area]
	if (current === "") return 0
	return FEDERATION_PACTS.partners({ state, empire, kind: "research" })
		.filter((partner) => state.techs[partner]!.includes(current))
		.reduce((sum, partner) => sum + AGREEMENT_SPEED * (1 + FEDERATION_PACTS.sharing({ state, empire, partner })), 0) // M51f research_share perks raise federal research agreements
}

function categoryKey({ state, empire, area }: SpeedParams) {
	const id = state.research[empire]?.areas[area].current
	if (!id) return
	const category = (TREE.tech({ id }) ?? TREE.repeatable({ id }))?.category
	return category === undefined ? undefined : (`research-category:${category}` as const)
}

function speed({ state, empire, area }: SpeedParams): number {
	const mods = MODIFIERS.of({ state, scope: { kind: "area", empire, area } }) as Record<string, number | undefined>
	const category = categoryKey({ state, empire, area })
	return Math.max(0, 1 + (category ? mods[category] ?? 0 : 0) + (mods["research-speed:all"] ?? 0) + (mods[`research-speed:${area}`] ?? 0) + agreementSpeed({ state, empire, area }))
}

function byTechnology({ state, scope, key }: ItemizedParams): ExplainLine[] {
	return TREE.itemize({ lines: MODIFIERS.explain({ state, scope, key }), techs: state.techs[scope.empire] ?? [], key })
}

function explainSpeed({ state, empire, area }: SpeedParams): ExplainLine[] {
	const scope = { kind: "area", empire, area } as const
	const lines: ExplainLine[] = [
		{ source: "Base", kind: "base", value: 1 },
		...byTechnology({ state, scope, key: "research-speed:all" }),
		...byTechnology({ state, scope, key: `research-speed:${area}` }),
	]
	const key = categoryKey({ state, empire, area })
	if (key) lines.push(...byTechnology({ state, scope, key }))
	const agreements = agreementSpeed({ state, empire, area })
	if (agreements > 0) lines.push({ source: "Research agreements", kind: "term", value: agreements })
	return MODIFIERS.balance({ lines, total: speed({ state, empire, area }) })
}

function complete({ state, empire, area }: CompleteParams): void {
	const progress = state.research[empire]!.areas[area]
	if (TREE.tech({ id: progress.current })) state.techs[empire]!.push(progress.current)
	else REPEATABLES.advance({ state, empire, id: progress.current })
	progress.current = ""
	MODIFIERS.invalidate()
	OFFERS.redraw({ state, empire, area })
}

function advanceArea({ state, empire, area }: AreaRef): void {
	const stock = state.stockpiles[empire]!.resources
	const progress = state.research[empire]!.areas[area]
	if (progress.current === "") {
		OFFERS.topUp({ state, empire, area })
		return
	}
	progress.progress += stock[area] * speed({ state, empire, area })
	stock[area] = 0
	const cost = COST.of({ state, empire, id: progress.current })
	if (progress.progress < cost) return
	progress.progress -= cost
	complete({ state, empire, area })
}

function month({ state }: StepParams): void {
	MODIFIERS.frozen(() => {
		for (let empire = 0; empire < state.research.length; empire++) {
			for (const area of AREAS) advanceArea({ state, empire, area })
		}
	})
}

function openResearch({ state, empire }: EmpireRef): void {
	state.research[empire] = emptyResearch()
	for (const area of AREAS) OFFERS.redraw({ state, empire, area })
}

function addEmpire({ state, empire, techs }: AddEmpireParams): void {
	state.techs[empire] = [...techs]
	openResearch({ state, empire })
}

function seed({ state }: StepParams): void {
	for (let empire = 0; empire < state.species.length; empire++) {
		state.techs[empire] = []
		const context = OFFERS.context({ state, empire })
		for (const tech of TREE.startTechs) {
			if (CONDITIONS.evaluate({ predicate: tech.potential, context })) state.techs[empire]!.push(tech.id)
		}
		openResearch({ state, empire })
	}
}

function bank({ state, empire, tech, fraction }: BankParams): boolean {
	const row = TREE.tech({ id: tech })
	if (row === undefined || state.techs[empire]!.includes(tech)) return false
	const area = state.research[empire]!.areas[row.area]
	if (area.current === tech) {
		area.progress += fraction * COST.of({ state, empire, id: tech })
		return true
	}
	const banked = state.research[empire]!.banked
	banked[tech] = Math.min(1, (banked[tech] ?? 0) + fraction)
	return true
}

function grant({ state, empire, tech }: GrantParams): void {
	const owned = state.techs[empire]
	if (owned === undefined || owned.includes(tech) || TREE.tech({ id: tech }) === undefined) return
	owned.push(tech)
	for (const area of AREAS) OFFERS.redraw({ state, empire, area })
	MODIFIERS.invalidate()
}

function addOption({ state, empire, tech }: GrantParams): void {
	const row = TREE.tech({ id: tech })
	const research = state.research[empire]
	if (row === undefined || research === undefined || state.techs[empire]!.includes(tech) || research.options.includes(tech)) return
	research.options.push(tech)
	OFFERS.topUp({ state, empire, area: row.area })
}

function validate({ state, command }: ResearchParams): ResearchResult {
	const research = state.research[command.empire]
	if (research === undefined) return { accepted: false, reason: "invalid-empire" }
	if (!AREAS.includes(command.area)) return { accepted: false, reason: "unknown-area" }
	const progress = research.areas[command.area]
	if (progress.current !== "") return { accepted: false, reason: "already-researching" }
	if (!progress.offers.includes(command.tech)) return { accepted: false, reason: "not-offered" }
	return { accepted: true }
}

function apply({ state, command }: ResearchParams): void {
	const research = state.research[command.empire]!
	const area = research.areas[command.area]
	area.current = command.tech
	const banked = research.banked[command.tech]
	if (banked === undefined) return
	area.progress += banked * COST.of({ state, empire: command.empire, id: command.tech })
	delete research.banked[command.tech]
}

function modifierSource({ state, scope }: ModifierQuery): ModifierSet {
	if (scope.kind !== "empire" && scope.kind !== "area") return {}
	const researched = state.techs[scope.empire]
	if (researched === undefined) return {}
	return MODIFIERS.stamped({ cache: TECH_EFFECTS, owner: researched, stamp: [researched.length], compute: () => MODIFIERS.merge({ sets: researched.map((id) => TREE.modifiers({ id })) }) })
}

const registration: DomainRegistration = {
	modifierSources: [
		{ label: TREE.LABEL, source: modifierSource },
		{ label: "Repeatable technology", source: REPEATABLES.modifierSource },
	],
	aiSteps: [],
	monthlySteps: [month],
	generationSteps: [seed],
}

export const RESEARCH = { addEmpire, bank, grant, addOption, AREAS, registration, month, seed, validate, apply, modifierSource, speed, explainSpeed }
