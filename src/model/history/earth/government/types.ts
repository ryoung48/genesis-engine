export type EarthHistoryGovernmentFamily =
	| "tribal"
	| "monarchy"
	| "republic"
	| "theocracy"
	| "colonial"

export interface GovernmentParams {
	governmentType: string | null
	// [JUSTIFICATION] Ruler-change events name only the base government type.
	governmentReform?: string | null
}

export interface BlendRgbParams {
	a: readonly [number, number, number]
	b: readonly [number, number, number]
	t: number
}

export interface HistoryGovernmentLabelParams {
	governmentType: string | null
	governmentReform: string | null | undefined
}

export interface GovernmentReformLabelParams {
	governmentReform: string | null | undefined
}
