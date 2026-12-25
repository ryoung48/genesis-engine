export interface BoxShape {
	x: number
	top: number
	w: number
	base: number
}
export interface TaperShape extends BoxShape {
	inset: number
}
export interface CenteredShape {
	cx: number
	base: number
	/** Half the width at the base. */
	r: number
	h: number
}
export interface RidgedShape extends CenteredShape {
	/** Half the width at the top. */
	ridge: number
}
export interface ToothedShape extends BoxShape {
	teeth: number
	tooth: number
}
