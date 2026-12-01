import { SIGIL_GEOMETRY } from "@/ui/heraldry/sigil/geometry"
import type { SigilExtension } from "@/ui/heraldry/sigil/types"

const { radial } = SIGIL_GEOMETRY
const treeLimbs = [-1, 1]
	.map(
		(side) =>
			`M 0.4 0 C 0.65 0 0.65 ${0.35 * side} 0.9 ${0.38 * side} M 0.1 0 C 0.45 ${0.05 * side} 0.35 ${0.65 * side} 0.7 ${0.7 * side} M -0.2 0 C 0.15 ${0.1 * side} 0.05 ${0.9 * side} 0.4 ${0.98 * side} M -0.5 0 C -0.75 0 -0.65 ${0.55 * side} -0.95 ${0.65 * side}`,
	)
	.join(" ")
const tree = `M -1 0 H 1 ${treeLimbs}`
const squareCorners = radial({ count: 4, radius: 1, phase: 45 })
const pentagon = radial({ count: 5, radius: 1, phase: 0 })
const hexagon = radial({ count: 6, radius: 1, phase: 0 })
const triskeleTips = radial({ count: 3, radius: 1, phase: 0 })
const triskeleControl = { x: 0.85, y: -0.5 }
const triskele = triskeleTips
	.map((tip) => {
		const controls = [{ x: 0.3, y: -0.5 }, triskeleControl]
			.map(({ x, y }) => `${x * tip.x - y * tip.y} ${x * tip.y + y * tip.x}`)
			.join(" ")
		return `M 0 0 C ${controls} ${tip.x} ${tip.y}`
	})
	.join(" ")
const triskeleHeading =
	(Math.atan2(-triskeleControl.y, 1 - triskeleControl.x) * 180) / Math.PI
const ends = radial({ count: 2, radius: 1, phase: 0 })
const spiralSweep = Math.PI * 4
const spiralTaper = 0.92
const spiralAlignment = -Math.atan2(spiralSweep, -spiralTaper)
const spiralCosine = Math.cos(spiralAlignment)
const spiralSine = Math.sin(spiralAlignment)
const spiralSegments = 32
const spiralPoints = Array.from({ length: spiralSegments + 1 }, (_, index) => {
	const progress = index / spiralSegments
	const angle = progress * spiralSweep
	const radius = 1 - progress * spiralTaper
	const x = radius * Math.cos(angle) - 1
	const y = radius * Math.sin(angle)
	const dx =
		-spiralTaper * Math.cos(angle) - radius * spiralSweep * Math.sin(angle)
	const dy =
		-spiralTaper * Math.sin(angle) + radius * spiralSweep * Math.cos(angle)
	return {
		x: x * spiralCosine - y * spiralSine,
		y: x * spiralSine + y * spiralCosine,
		dx: (dx * spiralCosine - dy * spiralSine) / spiralSegments / 3,
		dy: (dx * spiralSine + dy * spiralCosine) / spiralSegments / 3,
	}
})
const spiral =
	"M 0 0 " +
	spiralPoints
		.slice(1)
		.map((point, index) => {
			const previous = spiralPoints[index]
			return `C ${previous.x + previous.dx} ${previous.y + previous.dy} ${point.x - point.dx} ${point.y - point.dy} ${point.x} ${point.y}`
		})
		.join(" ")

export const sigilExtensions: readonly SigilExtension[] = [
	{
		id: "spiral",
		label: "Spiral",
		path: spiral,
		rootWeight: 1,
		weight: 0.6,
		rotation: -90,
		radius: 2,
		accepts: ["touch", "stick"],
		base: "touch",
		placementOffset: 0,
		centerScale: 0,
		branchScale: 0.35,
		branchSocket: "touch",
		anchors: [{ x: 0, y: 0, rotation: 180, flipY: 1 }],
	},
	{
		id: "square",
		label: "Square",
		path: `M ${squareCorners.map(({ x, y }) => `${x} ${y}`).join(" L ")} Z`,
		rootWeight: 1.5,
		weight: 1,
		rotation: 0,
		radius: 1,
		accepts: ["center", "touch", "stick"],
		base: "stick",
		placementOffset: 1,
		centerScale: 0.45,
		branchScale: 0.3,
		branchSocket: "stick",
		anchors: squareCorners,
	},
	{
		id: "pentagram",
		label: "Pentagram",
		path: `M ${[0, 2, 4, 1, 3].map((index) => `${pentagon[index].x} ${pentagon[index].y}`).join(" L ")} Z`,
		rootWeight: 1,
		weight: 0.6,
		rotation: -90,
		radius: 1,
		accepts: ["center", "touch", "stick"],
		base: "stick",
		placementOffset: 1,
		centerScale: 0.22,
		branchScale: 0.22,
		branchSocket: "stick",
		anchors: pentagon,
	},
	{
		id: "hexagram",
		label: "Hexagram",
		path: [0, 1]
			.map(
				(start) =>
					`M ${[start, start + 2, start + 4].map((index) => `${hexagon[index].x} ${hexagon[index].y}`).join(" L ")} Z`,
			)
			.join(" "),
		rootWeight: 1,
		weight: 0.6,
		rotation: -90,
		radius: 1,
		accepts: ["center", "touch", "stick"],
		base: "stick",
		placementOffset: 1,
		centerScale: 0.28,
		branchScale: 0.22,
		branchSocket: "stick",
		anchors: hexagon,
	},
	{
		id: "teardrop",
		label: "Teardrop",
		path: "M 1 0 C 0.2 -0.9 -1 -0.8 -1 0 C -1 0.8 0.2 0.9 1 0 Z",
		rootWeight: 1.5,
		weight: 1,
		rotation: -90,
		radius: 1,
		accepts: ["center", "touch", "stick"],
		base: "touch",
		placementOffset: 1,
		centerScale: 0.3,
		branchScale: 0.35,
		branchSocket: "touch",
		anchors: ends,
	},
	{
		id: "hourglass",
		label: "Hourglass",
		path: "M 1 -0.6 L -1 0.6 V -0.6 L 1 0.6 Z",
		rootWeight: 1.5,
		weight: 0.8,
		rotation: -90,
		radius: 1.17,
		accepts: ["touch", "stick"],
		base: "stick",
		placementOffset: 1,
		centerScale: 0,
		branchScale: 0.35,
		branchSocket: "stick",
		anchors: ends,
	},
	{
		id: "wave",
		label: "Wave",
		path: "M 0 0 C 0.333 -0.8 0.667 -0.8 1 0 S 1.667 0.8 2 0",
		rootWeight: 0.8,
		weight: 1,
		rotation: -90,
		radius: 2,
		accepts: ["touch", "stick"],
		base: "touch",
		placementOffset: 0,
		centerScale: 0,
		branchScale: 0.4,
		branchSocket: "stick",
		anchors: [{ x: 2, y: 0, rotation: -60, flipY: 1 }],
	},
	{
		id: "ladder",
		label: "Ladder",
		path: "M -1 -0.45 H 1 M -1 0.45 H 1 M -0.6 -0.45 V 0.45 M 0 -0.45 V 0.45 M 0.6 -0.45 V 0.45",
		rootWeight: 0.6,
		weight: 0.6,
		rotation: -90,
		radius: 1.1,
		accepts: ["touch", "stick"],
		base: "stick",
		placementOffset: 1,
		centerScale: 0,
		branchScale: 0.3,
		branchSocket: "stick",
		anchors: ends,
	},
	{
		id: "arch",
		label: "Arch",
		path: "M -1 -0.7 H 0.3 C 1.233 -0.7 1.233 0.7 0.3 0.7 H -1",
		rootWeight: 1.2,
		weight: 0.8,
		rotation: -90,
		radius: 1.23,
		accepts: ["touch", "stick"],
		base: "touch",
		placementOffset: 1,
		centerScale: 0.35,
		branchScale: 0.35,
		branchSocket: "touch",
		anchors: [{ x: 1, y: 0, rotation: 0, flipY: 1 }],
	},
	{
		id: "triskele",
		label: "Triskele",
		path: triskele,
		rootWeight: 1,
		weight: 0.6,
		rotation: -90,
		radius: 1,
		accepts: ["center", "stick"],
		base: "stick",
		placementOffset: 0,
		centerScale: 0,
		branchScale: 0.5,
		branchSocket: "stick",
		anchors: triskeleTips.map((tip) => ({
			...tip,
			rotation: tip.rotation + triskeleHeading,
		})),
	},
	{
		id: "vesica",
		label: "Vesica",
		path: "M -1 0 Q 0 -1.2 1 0 Q 0 1.2 -1 0 Z",
		rootWeight: 1,
		weight: 0.8,
		rotation: -90,
		radius: 1,
		accepts: ["center", "touch", "stick"],
		base: "stick",
		placementOffset: 1,
		centerScale: 0.4,
		branchScale: 0.5,
		branchSocket: "stick",
		anchors: ends,
	},
	{
		id: "tree",
		label: "Tree",
		path: tree,
		rootWeight: 1,
		weight: 0.5,
		rotation: -90,
		radius: 1.16,
		accepts: ["touch", "stick"],
		base: "stick",
		placementOffset: 1,
		centerScale: 0,
		branchScale: 0.3,
		branchSocket: "stick",
		anchors: [{ x: 1, y: 0, rotation: 0, flipY: 1 }],
	},
]
