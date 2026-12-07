import type {
	ActivePresetParams,
	TechPreset,
} from "@/model/society/tech-level/presets/types"

const presets: TechPreset[] = [
	{ id: "paleolithic", label: "Paleolithic", techLevel: 0 },
	{ id: "neolithic", label: "Neolithic", techLevel: 0.19 },
	{ id: "bronze", label: "Bronze Age", techLevel: 0.56 },
	{ id: "iron", label: "Iron Age", techLevel: 1.42 },
	{ id: "lateMedieval", label: "Late Medieval", techLevel: 2.35 },
	{ id: "earlyModern", label: "Early Modern", techLevel: 3.27 },
	{ id: "industrial", label: "Industrial", techLevel: 4.24 },
	{ id: "information", label: "Information Age", techLevel: 7.78 },
]

function activeOf({ techLevel }: ActivePresetParams): TechPreset {
	let active = presets[0]
	for (const preset of presets)
		if (preset.techLevel <= techLevel) active = preset
	return active
}

export const TECH_PRESETS = { presets, activeOf }
