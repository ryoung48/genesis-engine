export interface HazardBadgeInput {
	id: number
	r_xyz: Float32Array
	region: number
	text: string
	swatch: string
}

export interface HazardYearInput {
	yearsAgo: number
	startYear: number | undefined
}
