import { COLONY } from "@/model/starreach/colonies"
import { GROWTH } from "@/model/starreach/colonies/growth"
import type { Colony } from "@/model/starreach/colonies/types"
import { GESTALT } from "@/model/starreach/empire-types/gestalt"
import { MODIFIERS } from "@/model/starreach/modifiers"
import type { ExplainLine } from "@/model/starreach/modifiers/types"
import type { PointsParams } from "@/model/starreach/empire-types/gestalt/assembly/types"
import { TABLES } from "@/model/starreach/tables"
import { POPS } from "@/model/starreach/pops"
import type { StepParams } from "@/model/starreach/tick/registry/types"

const C = GESTALT.CONSTANTS
const POPS_PER_JOB = TABLES.economy().constants[0].popsPerJob
const REPLICATOR_SLOT = "roboticist"

const AUTHORITY_LABEL = "Machine intelligence"

function terms({ state, colony }: PointsParams): ExplainLine[] {
	const replicators = colony.report.filled[REPLICATOR_SLOT] / POPS_PER_JOB
	const authority = COLONY.modifiers({ state, colony: colony.id })["assembly-points"] ?? C.authorityPoints
	return [
		{ source: "Base", kind: "base", value: C.assemblyBase },
		{ source: AUTHORITY_LABEL, kind: "term", value: authority },
		{ source: "Replicator jobs", kind: "term", value: replicators * C.replicatorPoints },
	]
}

function points({ state, colony }: PointsParams): number {
	return GROWTH.assemblyPoints({ state, colony, terms: terms({ state, colony }) })
}

function explain({ state, colony }: PointsParams): ExplainLine[] {
	const sources = COLONY.explainColony({ state, colony, key: "assembly-points" })
	const itemized = terms({ state, colony }).flatMap((line) => (line.source === AUTHORITY_LABEL && sources.length > 0 && Math.abs(MODIFIERS.sumOf(sources) - line.value) <= 1e-9 ? sources : [line]))
	return GROWTH.explainAssembly({ state, colony, terms: itemized })
}

function founderEthic({ colony }: { colony: Colony }): string {
	return colony.groups.find((group) => group.speciesId === colony.empire)?.ethic ?? ""
}

function month({ state }: StepParams): void {
	for (const colony of state.colonies) {
		if (state.empireTypes[colony.empire]!.kind !== "machine" || colony.occupier !== COLONY.NO_OCCUPIER || COLONY.developing({ colony })) continue
		const amount = GROWTH.assemblyAmount({ state, colony, points: points({ state, colony }) })
		if (amount <= 0) continue
		POPS.addGroup({ state, colony: colony.id, speciesId: colony.empire, ethic: founderEthic({ colony }), count: amount })
	}
}

export const GESTALT_ASSEMBLY = { points, explain, month }
