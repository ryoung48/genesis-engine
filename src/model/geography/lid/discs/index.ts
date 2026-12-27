import type {
	BumpParams,
	DiscCell,
	GatherDiscParams,
	Wobble,
	WobbleFieldParams,
} from "@/model/geography/lid/discs/types"
import { SWELLS } from "@/model/geography/lid/swells"
import { MESH } from "@/model/mesh"
import type { SphereMesh } from "@/model/mesh/types"
import { SimplexNoise } from "@/model/shared/math/simplex-noise"
import { VEC3 } from "@/model/shared/math/vec3"
import type { Vec3 } from "@/model/shared/math/vec3/types"

const EARTH_KM = SWELLS.earthKm

function meshEdgeKm(numRegions: number): number {
	return Math.sqrt((8 * Math.PI) / (Math.sqrt(3) * numRegions)) * EARTH_KM
}

function gather({ mesh, region, reachKm }: GatherDiscParams): DiscCell[] {
	const { adjOffset, adjList, r_xyz } = mesh
	const centre = VEC3.at({ xyz: r_xyz, cell: region })
	const seen = new Set([region])
	const queue = [region]
	const cells: DiscCell[] = []
	for (let head = 0; head < queue.length; head++) {
		const r = queue[head]
		const km = SWELLS.apartKm({
			a: centre,
			b: VEC3.at({ xyz: r_xyz, cell: r }),
		})
		if (km > reachKm) continue
		cells.push({ region: r, km })
		for (let k = adjOffset[r]; k < adjOffset[r + 1]; k++) {
			const nb = adjList[k]
			if (seen.has(nb)) continue
			seen.add(nb)
			queue.push(nb)
		}
	}
	return cells
}

function nearest(mesh: SphereMesh): (at: Vec3) => number {
	const index = MESH.buildRegionSpatialIndex(mesh)
	return (at) => {
		const { lonDeg, latDeg } = VEC3.lonLatDeg(at)
		return index.nearest(lonDeg, latDeg)
	}
}

function bump({ t, at, width }: BumpParams): number {
	return Math.exp(-0.5 * ((t - at) / width) ** 2)
}

function wobbles({ mesh, seed }: WobbleFieldParams): Wobble {
	const { r_xyz } = mesh
	const noise = new SimplexNoise(seed)
	return ({ region, km, key }) => {
		const f = EARTH_KM / km
		return noise.noise3D(
			r_xyz[3 * region] * f + 13.7 * key,
			r_xyz[3 * region + 1] * f,
			r_xyz[3 * region + 2] * f - 7.9 * key,
		)
	}
}

export const DISCS = { meshEdgeKm, gather, nearest, bump, wobbles }
