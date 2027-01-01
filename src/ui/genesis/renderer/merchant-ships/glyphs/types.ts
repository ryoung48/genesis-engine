/** A sail on a yard, filled toward the bow. */
export interface SquareSail {
	x: number
	top: number
	w: number
	h: number
	belly: number
}

/** A sail stiffened by battens, leaning and wider at its foot. */
export interface BattenedSail extends SquareSail {
	battens: number
}
