import type { SerializedGenesisWorld } from "@/model/worker-protocol/types"
import type { HoverLandmark } from "@/ui/genesis/hover/hover"
import { windSpeedColor } from "@/ui/genesis/shared/colors"

export function buildSummary(
	value: number | undefined,
	options: {
		prefix?: string
		unit?: string
		formatValue?: (value: number) => string
	},
): string | undefined {
	if (value === undefined) return undefined

	const prefix = options.prefix?.trim()
	const formatted = options.formatValue
		? options.formatValue(value)
		: `${value}`
	const unit = options.unit?.trim()

	return [prefix, formatted, unit].filter(Boolean).join(" ")
}

export function computeLakeAverageAnnualPrecipitation(
	hoverLandmark: HoverLandmark | null,
	world: SerializedGenesisWorld | null,
): number | null {
	if (
		hoverLandmark?.type !== "lake" ||
		!world?.rainfall?.annual ||
		!world.landmarks?.regionLandmark
	) {
		return null
	}

	let sum = 0
	let count = 0
	for (let region = 0; region < world.mesh.numRegions; region++) {
		if (world.landmarks.regionLandmark[region] !== hoverLandmark.id) continue
		sum += world.rainfall.annual[region] ?? 0
		count++
	}

	return count > 0 ? sum / count : null
}

export function windSpeedColorCss(speed: number): string {
	const [r, g, b] = windSpeedColor(speed)
	return `rgb(${Math.round(r * 255)},${Math.round(g * 255)},${Math.round(b * 255)})`
}
