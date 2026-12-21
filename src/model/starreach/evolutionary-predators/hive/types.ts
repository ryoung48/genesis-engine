export type HiveProject = {
	empire: number
	body: number
	remaining: number
}

export type HiveSchedule = {
	empire: number
	day: number
}

export type HiveState = {
	projects: HiveProject[]
	next: HiveSchedule[]
}
