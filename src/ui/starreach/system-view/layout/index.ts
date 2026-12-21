import type { BodyView } from "@/model/starreach/fog/types"
import { NAMES } from "@/model/starreach/names"
import { uiStarreach } from "@/ui/components/tokens"
import { MAP_LABELS } from "@/ui/starreach/map/labels"
import { DISCS } from "@/ui/starreach/system-view/discs"
import type {
	Diagram,
	LabelParams,
	LayoutParams,
	Placed,
	YieldPlacement,
} from "./types"

function build({ view }: LayoutParams): Diagram {
	const bodies = [...view.bodies].sort((a, b) => a.orbit - b.orbit)
	const primary = bodies.find(
		(body) => DISCS.isStar(body.classId) && body.parent < 0,
	)
	const placed: Placed[] = []
	function arrange(body: BodyView) {
		const plan = DISCS.plan({
			body: body.body,
			classId: body.classId,
			size: body.size,
			ring: body.ring,
		})
		const entry: Placed = {
			body,
			plan,
			x: 0,
			y: 0,
			orbitRadius: 0,
			parent: body.parent,
		}
		placed.push(entry)
		const inner = plan.radius * (plan.ring ? uiStarreach.disc.ringReach : 1)
		let edge = inner
		let previous = 0
		let lastOrbit = -1
		let lastRadius = 0
		const first = placed.length
		const children = bodies.filter(
			(child) =>
				child !== body &&
				(child.parent === body.body || (primary === body && child.parent < 0)),
		)
		for (const child of children) {
			const start = placed.length
			const branch = arrange(child)
			const gap =
				plan.kind === "star"
					? uiStarreach.disc.orbitStepPx
					: uiStarreach.disc.moonOrbitStepPx
			const disc = branch.entry.plan
			const reach = disc.radius * (disc.ring ? uiStarreach.disc.ringReach : 1)
			const shared = child.orbit === lastOrbit
			let radius = Math.max(
				child.orbit * uiStarreach.disc.orbitScale,
				inner + gap + branch.edge,
				shared ? lastRadius : lastRadius + previous + gap + reach,
			)
			const angle = (child.angle * Math.PI) / 180
			const dx = Math.cos(angle)
			const dy = Math.sin(angle)
			// Only reserve space for neighboring branches that actually intersect this ray.
			let blocked = true
			while (blocked) {
				blocked = false
				for (let i = first; i < start; i++) {
					const other = placed[i]!
					const clearance =
						branch.edge +
						other.plan.radius *
							(other.plan.ring ? uiStarreach.disc.ringReach : 1) +
						gap
					if (
						Math.hypot(other.x - dx * radius, other.y - dy * radius) >=
						clearance
					)
						continue
					radius = other.x * dx + other.y * dy + clearance + 0.01
					blocked = true
				}
			}
			previous = reach
			lastOrbit = child.orbit
			lastRadius = radius
			branch.entry.orbitRadius = radius
			for (let i = start; i < placed.length; i++) {
				placed[i]!.x += dx * radius
				placed[i]!.y += dy * radius
			}
			edge = Math.max(edge, radius + branch.edge)
		}
		return { edge, entry }
	}
	const star = primary ? arrange(primary).entry : null
	if (star) placed.shift()
	const belts = view.belts.map(({ type, radius }) => {
		const anchor = placed.find(
			(item) =>
				item.parent < 0 &&
				item.body.orbit === radius &&
				item.plan.kind === "asteroid",
		)
		return {
			type,
			radius: anchor?.orbitRadius ?? radius * uiStarreach.disc.orbitScale,
		}
	})
	const extent =
		Math.max(
			(star?.plan.radius ?? uiStarreach.disc.referenceRadius) * 2,
			...belts.map((belt) => belt.radius + uiStarreach.disc.beltWidth / 2),
			...placed.map(
				(entry) =>
					Math.hypot(entry.x, entry.y) +
					entry.plan.radius *
						(entry.plan.ring ? uiStarreach.disc.ringReach : 1),
			),
		) + uiStarreach.disc.diagramPaddingPx
	return { extent, star, placed, belts }
}

function labelOf({ body }: LabelParams): string {
	const kind = NAMES.planetClass(body.classId)
	if (body.colony < 0) return `${body.name} (${kind})`
	return body.home
		? `${body.name}: homeworld (${kind})`
		: `${body.name}: colony ${body.colony} (${kind})`
}

function placeTag({
	entry,
	occupied,
	side,
	unit,
	width,
}: Omit<YieldPlacement, "bodies">) {
	const { yieldHeightPx, yieldGapPx } = uiStarreach.map
	const gap = unit * yieldGapPx
	const height = yieldHeightPx * unit
	const offset = entry.plan.radius + gap + height / 2
	const y = entry.y + (side === "above" ? -offset : offset)
	const box = { id: entry.body.body, priority: 0, x: entry.x, y, width, height }
	const padded = { ...box, width: width + gap, height: height + gap }
	return occupied.some((other) => MAP_LABELS.overlaps(padded, other))
		? null
		: box
}

function lightAngle({
	entry,
	bodies,
}: Pick<YieldPlacement, "entry" | "bodies">): number {
	let current = entry
	while (current.parent >= 0 && current.plan.kind !== "star") {
		const host = bodies.find((item) => item.body.body === current.parent)
		if (!host) break
		current = host
	}
	const star =
		current.plan.kind === "star"
			? current
			: bodies.find((item) => item.plan.kind === "star" && item.parent < 0)
	return star ? Math.atan2(star.y - entry.y, star.x - entry.x) : 0
}

export const DIAGRAM = { build, labelOf, placeTag, lightAngle }
