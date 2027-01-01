import { BLOCKS } from "@/ui/genesis/renderer/settlement-sprawl/layout/blocks"
import type {
	EstateParams,
	PlaceParams,
} from "@/ui/genesis/renderer/settlement-sprawl/layout/country/types"
import { PLANE } from "@/ui/genesis/renderer/settlement-sprawl/layout/plane"
import type { TownPoint } from "@/ui/genesis/renderer/settlement-sprawl/layout/plane/types"
import { SITE } from "@/ui/genesis/renderer/settlement-sprawl/layout/site"
import type {
	HouseKind,
	Plan,
} from "@/ui/genesis/renderer/settlement-sprawl/layout/types"

const TURN = (2 * Math.PI) / SITE.rays
/** Room that a patch of farmland takes, against its size. */
const PATCH = { width: 0.8, height: 0.46 }
const BUILDING = { width: 0.72, height: 0.5 }
const PATCHES: ReadonlySet<HouseKind> = new Set(["field", "fallow", "orchard"])
/** Fields lie side by side in slanting rows, as the strips on them do. */
const LATTICE: readonly TownPoint[] = [
	[0, 0],
	[1, 0],
	[0, -1],
	[1, -1],
	[-1, 0],
	[-1, -1],
	[0, 1],
	[1, 1],
	[2, 0],
	[2, -1],
	[0, -2],
	[1, -2],
]
const FIELD_ACROSS = 1
const FIELD_UP = 0.76
const SLANT = 0.5

function hasRoom({ plan, foot, kind, size, verge }: PlaceParams): boolean {
	const shape = PATCHES.has(kind) ? PATCH : BUILDING
	const room = { width: shape.width * size, height: shape.height * size }
	return BLOCKS.free({ plan, foot, verge, ...room })
}

function place(params: PlaceParams): boolean {
	const { plan, foot, kind, size } = params
	if (!hasRoom(params)) return false
	plan.marks.push({ foot, kind, size, outlying: true })
	return true
}

/** A farm or two with their fields and orchards around them. */
function estate({ plan, middle }: EstateParams): void {
	const { roll } = plan
	const crop = (): HouseKind => {
		const pick = roll()
		if (pick < 0.22) return "orchard"
		return pick < 0.68 ? "field" : "fallow"
	}
	const homes = 1 + Math.floor(roll() * 2.4)
	for (let home = 0; home < homes; home++)
		place({
			plan,
			foot: [middle[0] - 1.35 - 0.68 * home, middle[1] + 0.3 * roll()],
			kind: BLOCKS.plain(plan),
			size: 0.86 + 0.12 * roll(),
			verge: 0.4,
		})
	const wanted = 5 + Math.floor(roll() * 7)
	// Neighbouring fields touch, so they only need room from everything else.
	const fields = LATTICE.slice(0, wanted)
		.map(
			([across, up]): PlaceParams => ({
				plan,
				foot: [
					middle[0] + FIELD_ACROSS * across + SLANT * up,
					middle[1] + FIELD_UP * up,
				],
				kind: crop(),
				size: 1.52,
				verge: 0.42,
			}),
		)
		.filter(hasRoom)
	plan.marks.push(
		...fields.map(({ foot, kind, size }) => ({
			foot,
			kind,
			size,
			outlying: true,
		})),
	)
}

/** Grinds the town's corn: wheels on the river bank, and sails on open ground. */
function mills(plan: Plan): void {
	const { site, outline, radius, roll } = plan
	const banks = outline.runs
		.filter(({ wet, closed }) => wet && !closed)
		.flatMap(({ rays }) => [rays[0] - 3, rays[rays.length - 1] + 3])
	for (const ray of banks) {
		const k = (ray + SITE.rays) % SITE.rays
		const length = site.shore[k] - 0.55
		if (length < outline.reaches[k] + 0.8 || roll() < 0.3) continue
		place({
			plan,
			foot: PLANE.step({
				from: site.centre,
				heading: PLANE.ray(k * TURN),
				length,
			}),
			kind: "watermill",
			size: 1.1,
			verge: 0.3,
		})
	}
	const wanted = Math.min(3, Math.round(radius * 0.45 * (0.5 + roll())))
	for (let mill = 0, look = 0; mill < wanted && look < 12; look++)
		if (
			place({
				plan,
				foot: PLANE.step({
					from: site.centre,
					heading: PLANE.ray(roll() * 2 * Math.PI),
					length: radius * (1.2 + 0.3 * roll()) + 1,
				}),
				kind: "windmill",
				size: 1.2,
				verge: 0.45,
			})
		)
			mill++
}

/** Farms the country around the town, thickest near its walls. */
function settle(plan: Plan): void {
	const { roll, site, radius } = plan
	mills(plan)
	if (radius > 3.4 && roll() < 0.6)
		place({
			plan,
			foot: PLANE.step({
				from: site.centre,
				heading: PLANE.ray(roll() * 2 * Math.PI),
				length: radius * 1.35 + 1.4,
			}),
			kind: "abbey",
			size: 1.5,
			verge: 0.5,
		})
	const estates = Math.round(2 + radius * 1.35)
	const spun = roll()
	for (let farm = 0; farm < estates; farm++)
		estate({
			plan,
			middle: PLANE.step({
				from: site.centre,
				heading: PLANE.ray(
					(2 * Math.PI * (farm + spun + 0.5 * roll())) / estates,
				),
				length: radius * (1.22 + 0.5 * roll()) + 1.5 + 1.4 * roll(),
			}),
		})
}

export const COUNTRY = { settle }
