import { TABLES } from "@/model/starreach/tables"
import type { TemplateSatellite } from "@/model/starreach/tables/types"

const MOON_PICK_OFFSET = 10

function maxStep(entry: TemplateSatellite): number {
	const nested = entry.kind === "planet" ? entry.satellites.map(maxStep) : []
	return Math.max(entry.class === "star" || entry.kind === "moon" ? 0 : entry.orbitDistance.max, ...nested)
}

const SLACK = new Map(
	TABLES.systemTemplates().templates.map((template) => [
		template.id,
		MOON_PICK_OFFSET + Math.max(0, ...template.sequence.map((entry) => (entry.kind === "planet" ? maxStep(entry) : 0))),
	]),
)

export function orbitSlack({ template }: { template: string }): number {
	return SLACK.get(template)!
}
