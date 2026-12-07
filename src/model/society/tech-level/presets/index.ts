import type {
	ActivePresetParams,
	TechPreset,
} from "@/model/society/tech-level/presets/types"

const presets: TechPreset[] = [
	{ id: "paleolithic", label: "Paleolithic", leaderLevel: 0 },
	{ id: "neolithic", label: "Neolithic", leaderLevel: 0.84 },
	{ id: "bronze", label: "Bronze Age", leaderLevel: 1.47 },
	{ id: "iron", label: "Iron Age", leaderLevel: 2.26 },
	{ id: "lateMedieval", label: "Late Medieval", leaderLevel: 3.15 },
	{ id: "earlyModern", label: "Early Modern", leaderLevel: 4.4 },
	{ id: "industrial", label: "Industrial", leaderLevel: 5.4 },
	{ id: "information", label: "Information Age", leaderLevel: 7.8 },
]

function activeOf({ leaderLevel }: ActivePresetParams): TechPreset {
	let active = presets[0]
	for (const preset of presets)
		if (preset.leaderLevel <= leaderLevel) active = preset
	return active
}

export const TECH_PRESETS = { presets, activeOf }
