export interface ClimateTiming {
	stage: string
	ms: number
	children: ClimateTiming[]
}

export interface TemperatureTimingProfile {
	setup: number
	forcing: number
	operator: number
	solve: number
	harmonics: number
	output: number
}
