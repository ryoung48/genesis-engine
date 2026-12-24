export interface IconLayoutParams {
	positions: Float32Array
	/** Clear distance of each icon as a multiple of the current icon size. */
	spacing: Float32Array
	/** Icons placed first keep their spot when the map is zoomed out. */
	order: Int32Array
	largest: number
	smallest: number
}
