import type { SocietyEra } from "@/model/society/types"

export interface EraOfParams {
	techLevel: number
}

export interface EraConfig {
	id: SocietyEra
	label: string
	techLevel: number
	knowledgeBaseline: number
	/**
	 * Strength of the migration-distance falloff applied to population density.
	 */
	migrationFalloff: number
	/** Whether to generate any nations */
	hasNations: boolean
}
