import type { EraConfig, EraOfParams } from "@/model/society/eras/types"
import type { SocietyEra } from "@/model/society/types"

const nationBuckets: [number, number][] = [
	[251, 600],
	[50, 250],
	[25, 49],
	[10, 24],
	[5, 9],
	[2, 4],
	[1, 1],
]

const eraConfigs: Record<SocietyEra, EraConfig> = {
	paleolithic: {
		id: "paleolithic",
		techLevelBaseline: -1.07,
		label: "Paleolithic",
		techLevel: 0,
		migrationFalloff: 12,
		hasNations: false,
	},
	neolithic: {
		id: "neolithic",
		techLevelBaseline: -0.07,
		label: "Neolithic",
		techLevel: 0.19,
		migrationFalloff: 8,
		hasNations: true,
	},
	bronze: {
		id: "bronze",
		techLevelBaseline: 0.93,
		label: "Bronze Age",
		techLevel: 0.56,
		migrationFalloff: 5,
		hasNations: true,
	},
	iron: {
		id: "iron",
		techLevelBaseline: 1.93,
		label: "Iron Age",
		techLevel: 1.42,
		migrationFalloff: 3,
		hasNations: true,
	},
	lateMedieval: {
		id: "lateMedieval",
		techLevelBaseline: 2.93,
		label: "Late Medieval",
		techLevel: 2.35,
		migrationFalloff: 1.5,
		hasNations: true,
	},
	earlyModern: {
		id: "earlyModern",
		techLevelBaseline: 3.93,
		label: "Early Modern",
		techLevel: 3.27,
		migrationFalloff: 1.5,
		hasNations: true,
	},
	industrial: {
		id: "industrial",
		techLevelBaseline: 4.93,
		label: "Industrial",
		techLevel: 4.24,
		migrationFalloff: 1.5,
		hasNations: true,
	},
	information: {
		id: "information",
		techLevelBaseline: 5.93,
		label: "Information Age",
		techLevel: 7.78,
		migrationFalloff: 1.5,
		hasNations: true,
	},
}

const defaultEra: SocietyEra = "lateMedieval"

function getEraConfig(era?: SocietyEra): EraConfig {
	return eraConfigs[era ?? defaultEra]
}

const eraOrder: SocietyEra[] = [
	"paleolithic",
	"neolithic",
	"bronze",
	"iron",
	"lateMedieval",
	"earlyModern",
	"industrial",
	"information",
]

function eraOf({ techLevel }: EraOfParams): SocietyEra {
	let era = eraOrder[0]
	for (const candidate of eraOrder)
		if (eraConfigs[candidate].techLevel <= techLevel) era = candidate
	return era
}

export const ERAS = {
	nationBuckets,
	eraConfigs,
	defaultEra,
	eraOrder,
	getEraConfig,
	eraOf,
	defaultTechLevel: eraConfigs[defaultEra].techLevel,
}
