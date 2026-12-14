export interface HazardBadgeInput {
	id: number
	r_xyz: Float32Array
	region: number
	text: string
	swatch: string
	icon: string | null
	iconColor: string | null
	rank: number
}

export interface HazardYearInput {
	yearsAgo: number
	startYear: number | undefined
}
