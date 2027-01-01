import type {
	ConiferParams,
	CrownParams,
	GlyphPart,
} from "@/ui/genesis/renderer/terrain-icon-overlay/glyphs/types"
import type { Shading } from "@/ui/genesis/renderer/terrain-icon-overlay/pen/types"

const DETAIL_WEIGHT = 0.55
const CLIFF: Shading = {
	tone: 0.6,
	from: [0.5, 0],
	to: [0.45, 1.05],
	lines: { slope: 0.42, gap: 1.7 },
}
const CROWN: Shading = {
	tone: 0.55,
	from: [0.9, 1],
	to: [0.45, 0.35],
	lines: null,
}

const outlined = (path: string): GlyphPart => ({
	path,
	solid: true,
	inked: true,
	shading: null,
	weight: 1,
})
const shaded = (path: string): GlyphPart => ({
	...outlined(path),
	shading: CROWN,
})
const line = (path: string): GlyphPart => ({ ...outlined(path), solid: false })
/** A finer line, for what only shows up close. */
const fine = (path: string): GlyphPart => ({
	...line(path),
	weight: DETAIL_WEIGHT,
})
const silhouette = (path: string): GlyphPart => ({
	...outlined(path),
	inked: false,
})
const shadow = (path: string, shading: Shading): GlyphPart => ({
	...line(path),
	inked: false,
	shading,
})
const trunk = (top: number): GlyphPart =>
	line(`M46 94V${top}M54 94V${top}M28 95H76`)

function crown({ x, y, rx, ry, bumps }: CrownParams): string {
	const point = (k: number) => {
		const angle = (2 * Math.PI * k) / bumps - Math.PI / 2
		return [x + Math.cos(angle) * rx, y + Math.sin(angle) * ry]
	}
	const chord = Math.hypot(point(1)[0] - point(0)[0], point(1)[1] - point(0)[1])
	const arcs = Array.from({ length: bumps }, (_, k) => {
		const [fx, fy] = point(k)
		const [px, py] = point(k + 1)
		// An arc too tight for its ends is drawn as a half circle, which the path library cannot work out for itself.
		const radius = Math.max(chord * 0.58, 0.5001 * Math.hypot(px - fx, py - fy))
		return `A${radius} ${radius} 0 0 1 ${px} ${py}`
	})
	return `M${point(0).join(" ")}${arcs.join("")}Z`
}

function conifer({
	top,
	bottom,
	halfWidth,
	tiers,
	droop,
}: ConiferParams): string {
	const step = (bottom - top) / tiers
	const right: string[] = []
	const left: string[] = []
	for (let tier = 1; tier <= tiers; tier++) {
		const y = top + step * tier
		const wide = halfWidth * (0.1 + (0.9 * tier) / tiers)
		const inner = tier === tiers ? 0 : wide * 0.6
		right.push(`L${50 + wide} ${y + droop}L${50 + inner} ${y}`)
		left.unshift(`L${50 - inner} ${y}L${50 - wide} ${y + droop}`)
	}
	return `M50 ${top}${right.join("")}${left.join("")}Z`
}

export const GLYPH_PART = {
	cliff: CLIFF,
	outlined,
	shaded,
	line,
	fine,
	silhouette,
	shadow,
	trunk,
	crown,
	conifer,
}
