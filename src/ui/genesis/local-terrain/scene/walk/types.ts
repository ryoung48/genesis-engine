export type WalkWay = "ahead" | "back" | "left" | "right"

export interface WalkParams {
	canvas: HTMLCanvasElement
	// Called when a key, a finger or the mouse changes the view
	onChange: () => void
}

// Where one stands in km from the middle of the scene, east and south, and which way one looks, in radians
export interface Stand {
	x: number
	z: number
	turn: number
	tilt: number
}

export interface HoldParams {
	way: WalkWay
	on: boolean
}

export interface StepParams {
	seconds: number
	// How far from the middle one can go, in km
	reach: number
}

export interface Walk {
	start: (from: Stand) => void
	stop: () => void
	move: (to: { x: number; z: number }) => void
	hold: (params: HoldParams) => void
	// Moves on by this much time, and says where that leads. `walking` is true while a way is held
	step: (params: StepParams) => Stand & { walking: boolean }
	zoom: () => number
	dispose: () => void
}
