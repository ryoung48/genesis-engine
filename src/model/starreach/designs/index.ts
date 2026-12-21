import { COMPONENTS } from "@/model/starreach/designs/components"
import type { EmpireRef } from "@/model/starreach/designs/components/types"
import { COUNTER } from "@/model/starreach/designs/counter"
import { DESIGN_LAYOUT } from "@/model/starreach/designs/layout"
import type { ShipPreferences } from "@/model/starreach/designs/preferences/types"
import { DESIGN_ROLES } from "@/model/starreach/designs/roles"
import type { RoleSlot } from "@/model/starreach/designs/roles/types"
import { DESIGN_STATS } from "@/model/starreach/designs/stats"
import type {
	CurrentParams,
	CustomParams,
	Design,
	DesignParams,
	DesignResult,
	FixedParams,
	EmpireDesigns,
	IssueParams,
	RecordParams,
	RefreshParams,
	UpgradeCostParams,
} from "@/model/starreach/designs/types"
import type { DomainRegistration, StepParams } from "@/model/starreach/tick/registry/types"
import type { HullId } from "@/model/starreach/tables/types"

const UNROLLED: ShipPreferences = { doctrine: "battleline", weapon: "", armorRatio: 0.4, shieldsRatio: 0.4 }

function emptyDesigns(): EmpireDesigns {
	const slots = Object.fromEntries(COMPONENTS.hulls.map((hull): [HullId, RoleSlot[]] => [hull.id, []])) as Record<HullId, RoleSlot[]>
	return {
		designs: [],
		preferences: { ...UNROLLED },
		slots,
		seenTechs: 0,
		seenUnlocked: 0,
		seenSupply: 0,
		seenProfile: COUNTER.classOf({ profile: COUNTER.NO_PROFILE }),
	}
}

function current({ state, empire, hull }: CurrentParams): Design | undefined {
	const record = state.designs[empire]!
	const slot = DESIGN_ROLES.pick({ slots: record.slots[hull] })
	return slot === undefined ? undefined : record.designs[slot.design]
}

function issue({ state, empire, design }: IssueParams): void {
	const record = state.designs[empire]!
	const hull = record.designs[design]!.hull
	const slot = record.slots[hull].find((entry) => entry.design === design)
	if (slot !== undefined) slot.issued += 1
}

function recordDesign({ state, empire, hull, available }: RecordParams): void {
	const empireDesigns = state.designs[empire]!
	const previous = empireDesigns.slots[hull]
	const profile = COUNTER.profileOf({ state, empire })
	empireDesigns.slots[hull] = DESIGN_ROLES.shares({ state, empire, hull, doctrine: empireDesigns.preferences.doctrine }).map(({ role, share }) => {
		const layout = DESIGN_LAYOUT.build({ hull, role, available, profile, preference: empireDesigns.preferences })
		const before = previous.find((slot) => slot.role === role)
		const existing = before === undefined ? undefined : empireDesigns.designs[before.design]
		if (before !== undefined && existing !== undefined && DESIGN_LAYOUT.key({ layout }) === DESIGN_LAYOUT.key({ layout: existing })) return { ...before, share }
		const design: Design = {
			...layout,
			id: empireDesigns.designs.length,
			day: state.day,
			weapons: DESIGN_STATS.weapons({ layout }),
			craft: DESIGN_STATS.craft({ layout }),
			stats: DESIGN_STATS.of({ layout }),
		}
		empireDesigns.designs.push(design)
		return { role, share, design: design.id, issued: before?.issued ?? 0 }
	})
}

function refreshWith({ state, empire, available }: RefreshParams): void {
	const empireDesigns = state.designs[empire]!
	empireDesigns.seenTechs = state.techs[empire]!.length
	empireDesigns.seenUnlocked = COMPONENTS.signature(available)
	empireDesigns.seenSupply = COMPONENTS.supplySignature({ state, empire })
	empireDesigns.seenProfile = COUNTER.classOf({ profile: COUNTER.profileOf({ state, empire }) })
	for (const hull of available.hulls) recordDesign({ state, empire, hull: hull.id, available })
}

function refresh({ state, empire }: EmpireRef): void {
	refreshWith({ state, empire, available: COMPONENTS.available({ state, empire }) })
}

function baseOf({ state, empire, hull }: CurrentParams): Design {
	return current({ state, empire, hull }) ?? [...state.designs[empire]!.designs].sort((a, b) => b.stats.navalSize - a.stats.navalSize)[0]!
}

function fixed({ state, empire, hull, stats }: FixedParams): number {
	const base = baseOf({ state, empire, hull })
	return custom({ state, empire, hull, stats, weapons: base.weapons, craft: base.craft })
}

function custom({ state, empire, hull, stats, weapons, craft }: CustomParams): number {
	const empireDesigns = state.designs[empire]!
	const base = baseOf({ state, empire, hull })
	const design: Design = { ...base, id: empireDesigns.designs.length, day: state.day, weapons, craft, stats: { ...base.stats, ...stats } }
	empireDesigns.designs.push(design)
	return design.id
} // M39 a creature design carries its own weapon and craft groups

function stale({ state, empire }: EmpireRef): boolean {
	const record = state.designs[empire]!
	return (
		record.seenTechs !== state.techs[empire]!.length ||
		record.seenSupply !== COMPONENTS.supplySignature({ state, empire }) ||
		record.seenProfile !== COUNTER.classOf({ profile: COUNTER.profileOf({ state, empire }) })
	)
}

function addEmpire({ state, empire }: EmpireRef): void {
	state.designs[empire] = emptyDesigns()
	refresh({ state, empire })
}

function seed({ state }: StepParams): void {
	for (let empire = 0; empire < state.species.length; empire++) addEmpire({ state, empire })
}

function validate({ state, command }: DesignParams): DesignResult {
	if (state.designs[command.empire] === undefined) return { accepted: false, reason: "invalid-empire" }
	if (!stale({ state, empire: command.empire })) return { accepted: false, reason: "designs-current" }
	return { accepted: true }
}

function apply({ state, command }: DesignParams): void {
	const { empire } = command
	const available = COMPONENTS.available({ state, empire })
	const empireDesigns = state.designs[empire]!
	const profileKey = COUNTER.classOf({ profile: COUNTER.profileOf({ state, empire }) })
	if (COMPONENTS.signature(available) === empireDesigns.seenUnlocked && profileKey === empireDesigns.seenProfile) {
		empireDesigns.seenTechs = state.techs[empire]!.length
		empireDesigns.seenSupply = COMPONENTS.supplySignature({ state, empire })
		return
	}
	refreshWith({ state, empire, available })
}

function upgradeCost({ from, to }: UpgradeCostParams): Record<string, number> {
	const cost: Record<string, number> = {}
	for (const [resource, amount] of Object.entries(to.stats.cost)) {
		const difference = amount - (from.stats.cost[resource] ?? 0)
		if (difference > 0) cost[resource] = difference
	}
	return cost
}

const registration: DomainRegistration = {
	modifierSources: [],
	aiSteps: [],
	monthlySteps: [],
	generationSteps: [seed],
}

export const DESIGNER = {
	addEmpire,
	registration,
	current,
	fixed,
	custom, // M39
	refresh,
	stale,
	validate,
	apply,
	upgradeCost,
	issue,
}
