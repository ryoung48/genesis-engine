import type {
	BoxShape,
	CenteredShape,
	RidgedShape,
	TaperShape,
	ToothedShape,
} from "@/ui/genesis/renderer/settlement-icons/shapes/types"

function taper({ x, top, w, base, inset }: TaperShape): string {
	return `M${x} ${base} L${x + inset} ${top} L${x + w - inset} ${top} L${x + w} ${base} Z`
}

function box(shape: BoxShape): string {
	return taper({ ...shape, inset: 0 })
}

function hip({ cx, base, r, h, ridge }: RidgedShape): string {
	return `M${cx - r} ${base} L${cx - ridge} ${base - h} L${cx + ridge} ${base - h} L${cx + r} ${base} Z`
}

function cone({ cx, base, r, h }: CenteredShape): string {
	return `M${cx - r} ${base} L${cx} ${base - h} L${cx + r} ${base} Z`
}

function dome({ cx, base, r, h }: CenteredShape): string {
	return `M${cx - r} ${base} A${r} ${h} 0 0 1 ${cx + r} ${base} Z`
}

function onion({ cx, base, r, h }: CenteredShape): string {
	const tip = base - h
	return `M${cx - r * 0.6} ${base} C${cx - r * 1.7} ${base - h * 0.45} ${cx - r * 0.2} ${base - h * 0.6} ${cx} ${tip} C${cx + r * 0.2} ${base - h * 0.6} ${cx + r * 1.7} ${base - h * 0.45} ${cx + r * 0.6} ${base} Z`
}

function spire({ cx, base, r, h }: CenteredShape): string {
	return `M${cx - r} ${base} C${cx - r} ${base - h * 0.55} ${cx - r * 0.35} ${base - h * 0.75} ${cx} ${base - h} C${cx + r * 0.35} ${base - h * 0.75} ${cx + r} ${base - h * 0.55} ${cx + r} ${base} Z`
}

/** Eaves that sweep out and turn up at the corners. */
function eaves({ cx, base, r, h, ridge }: RidgedShape): string {
	return `M${cx - r} ${base - 3} Q${cx - r * 0.55} ${base - h * 0.35} ${cx - ridge} ${base - h} L${cx + ridge} ${base - h} Q${cx + r * 0.55} ${base - h * 0.35} ${cx + r} ${base - 3} Q${cx} ${base + 3} ${cx - r} ${base - 3} Z`
}

/** A roof whose ridge sags in the middle and overhangs at both ends. */
function saddle({ cx, base, r, h, ridge }: RidgedShape): string {
	return `M${cx - r} ${base} L${cx - ridge} ${base - h} Q${cx} ${base - h * 0.4} ${cx + ridge} ${base - h} L${cx + r} ${base} Z`
}

/** A long roof that bows up in the middle, with ends that lean out. */
function hogback({ cx, base, r, h, ridge }: RidgedShape): string {
	return `M${cx - r} ${base} L${cx - ridge} ${base - h * 0.8} Q${cx} ${base - h * 1.2} ${cx + ridge} ${base - h * 0.8} L${cx + r} ${base} Q${cx} ${base - h * 0.12} ${cx - r} ${base} Z`
}

/** A steep roof whose sides curve in to a sharp peak. */
function peak({ cx, base, r, h }: CenteredShape): string {
	return `M${cx - r} ${base} Q${cx - r * 0.3} ${base - h * 0.4} ${cx} ${base - h} Q${cx + r * 0.3} ${base - h * 0.4} ${cx + r} ${base} Z`
}

function arch({ cx, base, r, h }: CenteredShape): string {
	return `M${cx - r} ${base} L${cx - r} ${base - h * 0.55} Q${cx} ${base - h * 1.4} ${cx + r} ${base - h * 0.55} L${cx + r} ${base} Z`
}

function battlement({ x, top, w, base, teeth, tooth }: ToothedShape): string {
	const step = w / (teeth * 2 - 1)
	const crest = Array.from({ length: teeth }, (_, k) => {
		const left = x + 2 * k * step
		const gap = k < teeth - 1 ? ` L${left + step} ${top + tooth}` : ""
		return `L${left} ${k ? top + tooth : top} L${left} ${top} L${left + step} ${top}${gap}`
	})
	return `M${x} ${base} ${crest.join(" ")} L${x + w} ${base} Z`
}

function palisade({ x, top, w, base, teeth, tooth }: ToothedShape): string {
	const step = w / teeth
	const crest = Array.from({ length: teeth }, (_, k) => {
		const left = x + k * step
		return `L${left} ${top + tooth} L${left + step / 2} ${top} L${left + step} ${top + tooth}`
	})
	return `M${x} ${base} ${crest.join(" ")} L${x + w} ${base} Z`
}

function uprights({ x, top, w, base, teeth }: ToothedShape): string {
	const step = w / teeth
	return Array.from(
		{ length: teeth - 1 },
		(_, k) => `M${x + (k + 1) * step} ${top} L${x + (k + 1) * step} ${base}`,
	).join(" ")
}

export const SHAPES = {
	arch,
	battlement,
	box,
	cone,
	dome,
	eaves,
	hip,
	hogback,
	onion,
	palisade,
	peak,
	saddle,
	spire,
	taper,
	uprights,
}
