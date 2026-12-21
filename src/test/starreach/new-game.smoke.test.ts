import { describe, expect, it } from "vitest"
import { STARREACH_GENERATION } from "@/model/starreach/generation"
import type { GalaxyShapeId } from "@/model/starreach/generation/placement/types"
import { GOVERNMENT } from "@/model/starreach/government"
import { SPECIES } from "@/model/starreach/species"
import { STATE } from "@/model/starreach/state"
import { TABLES } from "@/model/starreach/tables"

const SEEDS = ["new-1", "new-2", "new-3", "new-4", "new-5"]
const SHAPES: GalaxyShapeId[] = ["spiral_2", "ring"]
const EMPIRES = 15
const SYSTEMS = 1000
const CLUSTER = TABLES.distantStars().cluster.length
const NEBULAS = 10
const MIN_NEBULAS: Partial<Record<GalaxyShapeId, number>> = { spiral_2: 10, ring: 5 }

describe("starreach new game", () => {
	for (const shape of SHAPES) {
		it(`creates 15 empires on distinct home systems for ${shape}`, () => {
			for (const seed of SEEDS) {
				const state = STARREACH_GENERATION.create({ seed, shape })
				const { galaxy } = state
				expect(galaxy.systemCount).toBe(SYSTEMS + CLUSTER)
				expect(galaxy.homes.length).toBe(EMPIRES)
				expect(new Set(galaxy.homes).size).toBe(EMPIRES)
				expect(state.species.length).toBe(EMPIRES)
				expect(state.governments.length).toBe(EMPIRES)
				expect(state.empireTypes.length).toBe(EMPIRES)
				expect(galaxy.empireNames.length).toBe(EMPIRES)
				expect(galaxy.empireColors.length).toBe(EMPIRES * 3)

				const owned = Array.from(galaxy.systemOwner).filter((owner) => owner >= 0)
				expect(owned.length).toBe(EMPIRES)
				for (let empire = 0; empire < EMPIRES; empire++) {
					expect(galaxy.systemOwner[galaxy.homes[empire]!]).toBe(empire)
					expect(SPECIES.validate({ species: state.species[empire]! }).valid).toBe(true)
					expect(
						GOVERNMENT.validate({
							government: state.governments[empire]!,
							archetype: state.species[empire]!.archetype,
							speciesClass: state.species[empire]!.speciesClass,
						}).valid,
					).toBe(true)
					expect(TABLES.origins().origins.some((row) => row.id === state.empireTypes[empire]!.origin)).toBe(true)
				}
			}
		})

		it(`populates worlds for ${shape}`, () => {
			for (const seed of SEEDS) {
				const { galaxy, worlds, empireTypes } = STARREACH_GENERATION.create({ seed, shape })
				expect(worlds.systems.count).toBe(SYSTEMS + CLUSTER)
				expect(worlds.nebulas.length).toBeLessThanOrEqual(NEBULAS)
				expect(worlds.nebulas.length).toBeGreaterThanOrEqual(MIN_NEBULAS[shape]!)
				expect(worlds.deposits.deposits.length).toBe(worlds.bodies.count)
				expect(worlds.features.features.length).toBe(worlds.bodies.count)
				for (let system = 0; system < SYSTEMS + CLUSTER; system++) {
					expect(worlds.systems.bodyCount[system]).toBeGreaterThan(0)
				}
				for (let empire = 0; empire < EMPIRES; empire++) {
					const system = galaxy.homes[empire]!
					const first = worlds.systems.firstBody[system]!
					const homeworlds: number[] = []
					for (let body = first; body < first + worlds.systems.bodyCount[system]!; body++) {
						if (worlds.bodies.homeEmpire[body]! >= 0) homeworlds.push(body)
					}
					expect(homeworlds.length).toBe(1)
					const home = homeworlds[0]!
					expect(worlds.bodies.homeEmpire[home]).toBe(empire)
					const { kind, origin } = empireTypes[empire]!
					const dwellings = kind === "hive" ? "collapsed-burrows" : "decrepit-dwellings"
					const blockers = origin === "default" && kind !== "machine" ? [dwellings, "failing-infrastructure", "failing-infrastructure"] : []
					expect(worlds.deposits.blockers[home]).toEqual(blockers)
					expect(worlds.features.features[home]).toEqual([])
				}
			}
		})

		it(`gives the same hash for the same seed on ${shape}`, () => {
			const first = STARREACH_GENERATION.create({ seed: SEEDS[0]!, shape })
			const second = STARREACH_GENERATION.create({ seed: SEEDS[0]!, shape })
			const other = STARREACH_GENERATION.create({ seed: SEEDS[1]!, shape })
			expect(STATE.hash(first)).toBe(STATE.hash(second))
			expect(STATE.hash(first)).not.toBe(STATE.hash(other))
		})
	}
})
