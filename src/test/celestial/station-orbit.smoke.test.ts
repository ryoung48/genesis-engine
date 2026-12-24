import * as THREE from "three"
import { describe, expect, it } from "vitest"
import { GALAXY_STATIONS } from "@/model/celestial/galaxy/stations"
import { STATION_ORBIT } from "@/ui/genesis/renderer/station-orbit"

describe("station orbits", () => {
	it("keeps every kind of station apart on its host's orbit", () => {
		const state = STATION_ORBIT.build({
			stations: GALAXY_STATIONS.KINDS.map((kind) => ({ kind, population: 1 })),
			showNames: false,
			showMarkers: false,
		})
		state.layout({
			unit: 2,
			orbitRadius: 1.4,
			size: 0.1,
			planeInclination: 0.35,
			periodDays: 4,
		})
		for (const day of [0, 1]) {
			state.setDay(day)
			state.group.updateMatrixWorld(true)
			const positions = state.group.children.map((anchor) =>
				anchor.getWorldPosition(new THREE.Vector3()),
			)
			expect(positions).toHaveLength(GALAXY_STATIONS.KINDS.length)
			for (const position of positions)
				expect(position.length()).toBeCloseTo(2.8)
			for (let i = 1; i < positions.length; i++)
				expect(positions[i]!.distanceTo(positions[i - 1]!)).toBeGreaterThan(0.4)
		}
		expect(state.focus().radius).toBeCloseTo(0.2)
	})

	it("returns to the same place after one period", () => {
		const state = STATION_ORBIT.build({
			stations: [{ kind: "mining", population: 1 }],
			showNames: false,
			showMarkers: false,
		})
		state.layout({
			unit: 1,
			orbitRadius: 1,
			size: 0.1,
			planeInclination: 0,
			periodDays: 53.3,
		})
		state.setDay(0)
		const start = state.focus().position
		state.setDay(53.3 / 2)
		expect(state.focus().position.distanceTo(start)).toBeCloseTo(2)
		state.setDay(53.3)
		expect(state.focus().position.distanceTo(start)).toBeCloseTo(0)
	})
})
