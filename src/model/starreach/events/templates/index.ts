import { ARCHAEOLOGY } from "@/model/starreach/archaeology"
import type { ChainStepParams, KindParams, LevelParams, TemplateIdParams } from "@/model/starreach/events/templates/types"
import { TABLES } from "@/model/starreach/tables"
import type { EventChainTemplate, EventStepTemplate } from "@/model/starreach/tables/types"

const CONSTANTS = TABLES.eventRules().constants[0]
const MAX_LEVEL = 10
const TABLE = TABLES.events()
const PROJECTS = TABLES.projects()
const SUCCESS = new Map(PROJECTS.successTables.map((row) => [row.id, row.outcomes]))
const projectTemplate = (row: (typeof PROJECTS.projects)[number]): EventChainTemplate => ({
	id: row.id,
	kind: "project",
	subject: `${row.department}-project`,
	steps: [{ options: [{ stance: "careful", ethics: {}, outcomes: SUCCESS.get(row.department)! }] }],
})
const ALL_PROJECTS = PROJECTS.projects.map(projectTemplate)
const PROJECT_TEMPLATES = PROJECTS.projects.filter((row) => !row.story).map(projectTemplate) // M25: story projects start only from their enabling events
const SITE_TEMPLATES = ARCHAEOLOGY.templates() // M29
const ALL: EventChainTemplate[] = [...TABLE.anomaly, ...SITE_TEMPLATES, ...TABLE.firstContact, ...ALL_PROJECTS, ...ARCHAEOLOGY.projectTemplates()] // M29b
const BY_ID = new Map(ALL.map((template) => [template.id, template]))

function of({ id }: TemplateIdParams): EventChainTemplate {
	return BY_ID.get(id)!
}

function ofKind({ kind }: KindParams): EventChainTemplate[] {
	switch (kind) {
		case "anomaly":
			return TABLE.anomaly
		case "archaeology":
			return SITE_TEMPLATES
		case "first-contact":
			return TABLE.firstContact
		case "project":
			return PROJECT_TEMPLATES
	}
}

function isFinalStage({ chain }: ChainStepParams): boolean {
	return chain.kind === "archaeology" && chain.step === chain.stages - 1
}

function stepOf({ chain }: ChainStepParams): EventStepTemplate {
	const template = of({ id: chain.template })
	return template.steps[chain.step]!
}

function effectiveLevel({ chain }: LevelParams): number {
	return Math.min(MAX_LEVEL, chain.level + (isFinalStage({ chain }) ? CONSTANTS.finalStageLevelBonus : 0))
}

function lastStep({ chain }: ChainStepParams): boolean {
	if (chain.kind === "anomaly") return true
	return chain.kind === "archaeology" ? isFinalStage({ chain }) : chain.step === of({ id: chain.template }).steps.length - 1
}

export const EVENT_TEMPLATES = { MAX_LEVEL, all: ALL, of, ofKind, isFinalStage, stepOf, effectiveLevel, lastStep }
