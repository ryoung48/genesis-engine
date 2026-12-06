export interface SaturateDarkenParams {
	color: readonly [number, number, number]
	sat: number
	dark: number
}

export interface TimezoneColorParams {
	land: boolean
	minutes: number
	lonDeg: number
	latDeg: number
}
