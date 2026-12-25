export interface IconLayoutParams {
	positions: Float32Array
	/** Clear distance of each icon as a multiple of the current icon size. */
	spacing: Float32Array
	/** Icons placed first keep their spot when the map is zoomed out. */
	order: Int32Array
	/** An icon gives way only to icons of its own rank or higher. */
	rank: Uint8Array
	/** Largest size at which each icon is tried; above it the icon stays hidden. */
	largestConsidered: Float32Array
	largest: number
	smallest: number
}

export interface IconLayoutStep {
	/** Largest size at which each icon fits; 0 while it has no place. */
	fits: Float32Array
	/** Icons placed from now on fit at this size at most. */
	nextSize: number
}
