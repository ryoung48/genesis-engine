import { expect, it } from "vitest"
import { HOLY_SITES } from "@/model/history/sim/religion/holy-sites"
import { VEC3 } from "@/model/shared/math/vec3"
import type { SerializedGenesisWorld } from "@/model/worker-protocol/types"
import { WORLD_CACHE } from "@/test/history-run/world-cache"
import { HOLY_SITE_ICON_PATHS } from "@/ui/components/primitives/icons/holy-site-icon-paths"
import { uiHolySiteBadges } from "@/ui/components/tokens"
import { DEFAULT_WORLD_PARAMS } from "@/ui/genesis/generation/defaults"
import { MAP_BADGES } from "@/ui/genesis/renderer/map-badges"
import { HOLY_SITE_DISPLAY } from "@/ui/genesis/shared/holy-site-display"
import type { MapBadge } from "@/ui/genesis/shared/map-badges/types"

const SEED = 51225652
const TECH_LEVEL = 3.15
const DEGREE_TOLERANCE = 1e-6

it("draws one badge per site or seat province, with kind, rank and position from the world", () => {
	const generated = WORLD_CACHE.generate({
		params: {
			...DEFAULT_WORLD_PARAMS,
			tideLock: null,
			seed: SEED,
			targetTechLevel: TECH_LEVEL,
		},
	})
	const world = generated as unknown as SerializedGenesisWorld
	const { holySites, provinces } = generated
	if (!holySites || !provinces) throw new Error("World has no holy sites")
	const name = (religion: number) => `Faith ${religion}`
	const badges = HOLY_SITE_DISPLAY.badges({ world, getReligionName: name })
	const distinct = new Set([
		...Array.from(holySites.sites).filter((province) => province >= 0),
		...Array.from(holySites.religiousSeat).filter((seat) => seat >= 0),
	])
	expect(badges.length).toBe(distinct.size)
	expect(new Set(badges.map((badge) => badge.id)).size).toBe(distinct.size)
	const spiritual = new Set<number>()
	const landed = new Set<number>()
	const temporal = new Set<number>()
	holySites.headKind.forEach((kind, religion) => {
		if (kind === HOLY_SITES.headKind.spiritual) {
			spiritual.add(holySites.religiousSeat[religion])
			if (holySites.landed[religion])
				landed.add(holySites.religiousSeat[religion])
		}
		if (kind === HOLY_SITES.headKind.temporal)
			temporal.add(holySites.religiousSeat[religion])
	})
	const eminent = new Set(
		Array.from(holySites.sites).filter(
			(province, slot) => province >= 0 && holySites.eminent[slot],
		),
	)
	for (const badge of badges) {
		const expectedIcon = spiritual.has(badge.id)
			? HOLY_SITE_ICON_PATHS.spiritualSeat
			: temporal.has(badge.id)
				? HOLY_SITE_ICON_PATHS.temporalSeat
				: HOLY_SITE_ICON_PATHS.site
		expect(badge.icon).toBe(expectedIcon)
		if (spiritual.has(badge.id) && !temporal.has(badge.id)) {
			expect(badge.iconColor).toBe(
				landed.has(badge.id)
					? uiHolySiteBadges.eminent
					: uiHolySiteBadges.minor,
			)
			expect(badge.text.startsWith("Holy See · ")).toBe(landed.has(badge.id))
			expect(badge.text.startsWith("Seat · ")).toBe(!landed.has(badge.id))
		}
		expect(badge.rank).toBe(
			spiritual.has(badge.id) || temporal.has(badge.id)
				? 0
				: eminent.has(badge.id)
					? 1
					: 2,
		)
		const { lonDeg, latDeg } = VEC3.lonLatDeg(
			VEC3.at({
				xyz: generated.mesh.r_xyz,
				cell: provinces.seeds[badge.id],
			}),
		)
		expect(Math.abs(badge.latitude - latDeg)).toBeLessThan(DEGREE_TOLERANCE)
		expect(Math.abs(badge.longitude - lonDeg)).toBeLessThan(DEGREE_TOLERANCE)
	}
	expect(spiritual.size).toBeGreaterThan(0)
}, 300_000)

it("orders equal-rank badges by the id hash and puts seats first", () => {
	const badge = (id: number, rank: number): MapBadge => ({
		id,
		latitude: 0,
		longitude: 0,
		text: "",
		swatch: "",
		icon: null,
		iconColor: null,
		rank,
	})
	const flat = Array.from({ length: 50 }, (_, id) => badge(id, 0))
	const hashOrder = flat
		.map(({ id }) => id)
		.sort(
			(a, b) =>
				(Math.imul(a + 1, 2654435761) >>> 0) -
				(Math.imul(b + 1, 2654435761) >>> 0),
		)
	expect(MAP_BADGES.order(flat).map(({ id }) => id)).toEqual(hashOrder)
	const mixed = MAP_BADGES.order([badge(1, 2), badge(2, 0), badge(3, 1)])
	expect(mixed.map(({ rank }) => rank)).toEqual([0, 1, 2])
}, 60_000)
