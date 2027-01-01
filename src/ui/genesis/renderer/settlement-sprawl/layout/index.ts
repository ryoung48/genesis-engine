import { HASH } from "@/model/shared/random/hash"
import { uiParchment } from "@/ui/components/tokens"
import type {
	House,
	HouseKind,
	LayoutParams,
	PopulationParams,
} from "@/ui/genesis/renderer/settlement-sprawl/layout/types"

const { house } = uiParchment.sprawl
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

function count({ population }: PopulationParams): number {
	const houses = Math.round(5 * (Math.max(0, population) / 1000) ** 0.55)
	return Math.min(MOST, Math.max(FEWEST, houses))
}

/** Radius of the built-up part of a town, in radians. */
function radius({ population }: PopulationParams): number {
	return house * SPACING * (0.6 * Math.sqrt(count({ population })) + 0.5)
}

/** Lays out the houses of one town: a close heart cut by streets, then small hamlets around it. The same town always gets the same houses. */
function houses({ town, ground }: LayoutParams): House[] {
	let salt = 0
	const roll = () =>
		HASH.unit({ seed: town.seed, channel: CHANNEL, salt: salt++ })
	const [x, y, z] = town.at
	const flat = Math.hypot(x, y) || 1
	const east = [-y / flat, x / flat, 0]
	const north = [-z * east[1], z * east[0], x * east[1] - y * east[0]]
	const result: House[] = []
	const place = (across: number, up: number, kind: HouseKind, out: boolean) => {
		const point = [0, 1, 2].map(
			(axis) => town.at[axis] + across * east[axis] + up * north[axis],
		)
		const length = Math.hypot(...point)
		const at = [
			point[0] / length,
			point[1] / length,
			point[2] / length,
		] as const
		const elevation = ground([...at])
		if (elevation === null) return false
		result.push({ at: [...at], kind, outlying: out, elevation })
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
	const edge = radius(town)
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
	return result
}

export const SPRAWL_LAYOUT = { radius, houses }
