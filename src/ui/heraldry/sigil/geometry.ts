import type {
	SigilArcParams,
	SigilFlattenParams,
	SigilPathParams,
	SigilPose,
	SigilRadialParams,
	SigilTransform,
} from "@/ui/heraldry/sigil/types"

function arc({ x, y, radius, start, end, move }: SigilArcParams): string {
	const steps = Math.max(2, Math.ceil((end - start) / (Math.PI / 4)))
	const step = (end - start) / steps
	let path = move
		? `M ${x + radius * Math.cos(start)} ${y + radius * Math.sin(start)}`
		: ""
	for (let index = 0; index < steps; index++) {
		const from = start + index * step
		const to = from + step
		const middle = (from + to) / 2
		const controlRadius = radius / Math.cos(step / 2)
		path += ` Q ${x + controlRadius * Math.cos(middle)} ${y + controlRadius * Math.sin(middle)} ${x + radius * Math.cos(to)} ${y + radius * Math.sin(to)}`
	}
	return path
}

function circle(radius: number): string {
	return `M ${radius} 0 A ${radius} ${radius} 0 1 1 ${-radius} 0 A ${radius} ${radius} 0 1 1 ${radius} 0`
}

function radial({ count, radius, phase }: SigilRadialParams): SigilPose[] {
	return Array.from({ length: count }, (_, index) => {
		const rotation = phase + (index * 360) / count
		const angle = (rotation * Math.PI) / 180
		return {
			x: radius * Math.cos(angle),
			y: radius * Math.sin(angle),
			rotation,
			flipY: 1,
		}
	})
}

function transform({
	node,
	transform: parent,
}: SigilFlattenParams): SigilTransform {
	const angle = (node.rotation * Math.PI) / 180
	const cosine = Math.cos(angle)
	const sine = Math.sin(angle)
	const a = cosine * node.scale
	const b = sine * node.scale
	const c = -sine * node.flipY * node.scale
	const d = cosine * node.flipY * node.scale
	const x = node.x + cosine * node.offset
	const y = node.y + sine * node.offset
	return [
		parent[0] * a + parent[2] * b,
		parent[1] * a + parent[3] * b,
		parent[0] * c + parent[2] * d,
		parent[1] * c + parent[3] * d,
		parent[0] * x + parent[2] * y + parent[4],
		parent[1] * x + parent[3] * y + parent[5],
	]
}

function path({ part, strokeWidth }: SigilPathParams): string {
	return part.motif === "dot" || part.motif === "contact"
		? circle(strokeWidth / part.scale / 2)
		: part.path
}

export const SIGIL_GEOMETRY = { arc, circle, radial, transform, path }
