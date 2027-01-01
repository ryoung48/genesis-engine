import type { Vec3 } from "@/model/shared/math/vec3/types"
import { HASH } from "@/model/shared/random/hash"
import { uiParchment } from "@/ui/components/tokens"
import type {
	House,
	HouseKind,
	LayoutParams,
	PopulationParams,
	TownLayout,
	TownPoint,
	WalledParams,
	WallStretch,
} from "@/ui/genesis/renderer/settlement-sprawl/layout/types"

const { house } = uiParchment.sprawl
const wallStyle = uiParchment.walls
const GOLDEN_ANGLE = Math.PI * (3 - Math.sqrt(5))
const FEWEST = 6
const MOST = 300
/** Room each house takes, in house widths. */
const SPACING = 0.82
/** Towns are drawn from a little south of overhead, which shortens them from north to south. */
const FLATTENING = 0.78
const STREET_HALF_WIDTH = 0.5
const OUTLYING_SHARE = 0.18
const CHURCH_EVERY = 28
const PLAIN: readonly HouseKind[] = ["gable", "gableLeft", "long", "tall"]
const CHANNEL = 11
/** Length of wall between towers, in house widths, and the fewest and most sides of a ring. */
const WALL_SIDE = 2.6
const FEWEST_SIDES = 7
const MOST_SIDES = 16
/** Gap between the outermost houses and the wall, in house widths. */
const WALL_MARGIN = 0.9

function count({ population }: PopulationParams): number {
	const houses = Math.round(5 * (Math.max(0, population) / 1000) ** 0.55)
	return Math.min(MOST, Math.max(FEWEST, houses))
}

/** Radius of the built-up part of a town, in radians. */
function radius({ population }: PopulationParams): number {
	return house * SPACING * (0.6 * Math.sqrt(count({ population })) + 0.5)
}

function isWalled({ isCapital, population, techLevel }: WalledParams): boolean {
	if (techLevel >= wallStyle.untilTechLevel) return false
	return population >= (isCapital ? wallStyle.capitalFrom : wallStyle.townFrom)
}

/** Corners of a ring that takes in the built places, following their outline loosely. */
function ring(built: readonly TownPoint[]): TownPoint[] {
	// North to south is undone for measuring, so that the ring is flattened like the town.
	const polar = built.map(([across, up]) => ({
		angle: Math.atan2(up / FLATTENING, across),
		reach: Math.hypot(across, up / FLATTENING),
	}))
	const mean = polar.reduce((sum, { reach }) => sum + reach, 0) / polar.length
	const sides = Math.min(
		MOST_SIDES,
		Math.max(
			FEWEST_SIDES,
			Math.round((2 * Math.PI * mean * 1.5) / (house * WALL_SIDE)),
		),
	)
	const step = (2 * Math.PI) / sides
	const reaches = Array.from({ length: sides }, (_, side) =>
		Math.max(
			mean,
			...polar
				.filter(({ angle }) => {
					const turn = Math.abs(angle - side * step) % (2 * Math.PI)
					return Math.min(turn, 2 * Math.PI - turn) <= step
				})
				.map(({ reach }) => reach),
		),
	)
	return reaches.map((reach, side) => {
		const smooth =
			(reaches[(side + sides - 1) % sides] +
				2 * reach +
				reaches[(side + 1) % sides]) /
			4
		const far = Math.max(reach, smooth) + house * WALL_MARGIN
		return [
			far * Math.cos(side * step),
			far * Math.sin(side * step) * FLATTENING,
		]
	})
}

/** Lays out the houses of one town: a close heart cut by streets, then small hamlets around it. The same town always gets the same houses. */
function layout({ town, ground }: LayoutParams): TownLayout {
	let salt = 0
	const roll = () =>
		HASH.unit({ seed: town.seed, channel: CHANNEL, salt: salt++ })
	const [x, y, z] = town.at
	const flat = Math.hypot(x, y) || 1
	const east = [-y / flat, x / flat, 0]
	const north = [-z * east[1], z * east[0], x * east[1] - y * east[0]]
	const result: House[] = []
	const pointAt = (across: number, up: number): Vec3 => {
		const point = [0, 1, 2].map(
			(axis) => town.at[axis] + across * east[axis] + up * north[axis],
		)
		const length = Math.hypot(...point)
		return [point[0] / length, point[1] / length, point[2] / length]
	}
	const core: TownPoint[] = []
	const place = (across: number, up: number, kind: HouseKind, out: boolean) => {
		const at = pointAt(across, up)
		const elevation = ground(at)
		if (elevation === null) return false
		result.push({ at, kind, outlying: out, elevation })
		if (!out) core.push([across, up])
		return true
	}
	const plain = () => PLAIN[Math.floor(roll() * PLAIN.length)]
	const spacing = house * SPACING
	const wanted = count(town)
	const streets = wanted < 8 ? [] : [roll() * Math.PI, roll() * Math.PI]
	const lobes = [roll() * 2 * Math.PI, roll() * 2 * Math.PI]
	let built = 0
	// Spare places make up for those lost to streets and water, so a port grows inland.
	for (let k = 0; built < wanted && k < wanted * 2; k++) {
		const angle = k * GOLDEN_ANGLE
		const shape =
			1 +
			0.22 * Math.sin(2 * angle + lobes[0]) +
			0.14 * Math.sin(3 * angle + lobes[1])
		const reach = spacing * 0.6 * Math.sqrt(k + 0.5) * shape
		const across = reach * Math.cos(angle) + spacing * 0.5 * (roll() - 0.5)
		const up = reach * Math.sin(angle) + spacing * 0.5 * (roll() - 0.5)
		const onStreet = streets.some(
			(street) =>
				Math.abs(across * Math.sin(street) - up * Math.cos(street)) <
				spacing * STREET_HALF_WIDTH * 0.6,
		)
		if (onStreet) continue
		const kind =
			built === 0 && town.isCapital
				? "keep"
				: built % CHURCH_EVERY === (town.isCapital ? 4 : 0) && wanted > 5
					? "church"
					: plain()
		if (place(across, up * FLATTENING, kind, false)) built++
	}
	const walls: WallStretch[] = []
	let edge = radius(town)
	if (town.walled && core.length) {
		const corners = ring(core)
		const raise = (kind: HouseKind, [across, up]: TownPoint) => {
			const at = pointAt(across, up)
			const elevation = ground(at)
			if (elevation !== null)
				result.push({ at, kind, outlying: false, elevation })
		}
		// A gate faces south, and larger towns have one to the north as well.
		const south = Math.round((corners.length * 3) / 4) - 1
		const gates = [south]
		if (corners.length > 9)
			gates.push((south + Math.round(corners.length / 2)) % corners.length)
		corners.forEach((from, side) => {
			const to = corners[(side + 1) % corners.length]
			const pointAlong = (share: number): TownPoint => [
				from[0] + (to[0] - from[0]) * share,
				from[1] + (to[1] - from[1]) * share,
			]
			const middle = pointAlong(0.5)
			const ends = [0, 0.25, 0.5, 0.75, 1].map((share) =>
				ground(pointAt(...pointAlong(share))),
			)
			raise("turret", from)
			// The wall stops short of water, which guards that side itself.
			if (ends.some((elevation) => elevation === null)) return
			walls.push({
				from: pointAt(...from),
				to: pointAt(...to),
				elevation: ends[2]!,
			})
			if (gates.includes(side)) raise("gate", middle)
		})
		edge = Math.max(
			edge,
			...corners.map(([across, up]) => Math.hypot(across, up / FLATTENING)),
		)
	}
	const hamlets = Math.ceil((wanted * OUTLYING_SHARE) / 3)
	for (let hamlet = 0; hamlet < hamlets; hamlet++) {
		const angle = roll() * 2 * Math.PI
		const reach = edge * (1.15 + 0.4 * roll())
		const size = 2 + Math.floor(roll() * 3)
		for (let k = 0; k < size; k++)
			place(
				reach * Math.cos(angle) + spacing * (k - size / 2) * 0.9,
				(reach * Math.sin(angle) + spacing * 0.8 * (roll() - 0.5)) * FLATTENING,
				plain(),
				true,
			)
	}
	return { houses: result, walls }
}

export const SPRAWL_LAYOUT = { radius, isWalled, layout }
