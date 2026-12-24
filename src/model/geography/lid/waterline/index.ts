import { SWELLS } from "@/model/geography/lid/swells"
import type {
	DrainParams,
	SettleParams,
	SiltParams,
} from "@/model/geography/lid/waterline/types"
import { DRAINAGE } from "@/model/geography/terrain/drainage"
import { INLETS } from "@/model/geography/terrain/sea-level/inlets"

function settle({
	mesh,
	heightKm,
	landCoverage,
	touched,
	narrowShare,
	dryKm,
}: SettleParams): void {
	if (landCoverage <= 0 || landCoverage >= 1) return
	const shoreKm = SWELLS.shoreLevel({ mesh, inlandKm: heightKm, landCoverage })
	const { adjOffset, adjList } = mesh
	const drowned: number[] = []
	for (let r = 0; r < mesh.numRegions; r++) {
		const dry = heightKm[r] > 0
		heightKm[r] -= shoreKm
		if (!dry || heightKm[r] > 0) continue
		drowned.push(r)
		touched[r] = 1
	}
	const narrow = drowned.filter((r) => {
		const around = adjList.subarray(adjOffset[r], adjOffset[r + 1])
		const wet = around.filter((nb) => heightKm[nb] <= 0).length
		return wet <= narrowShare * around.length
	})
	for (const r of narrow) heightKm[r] = dryKm
}

function drain({ mesh, heightKm, touched, dryKm }: DrainParams): void {
	const isLand = Uint8Array.from(heightKm, (km) => (km > 0 ? 1 : 0))
	const { label, size } = INLETS.waterComponents({ mesh, isLand })
	const open = new Int32Array(size.length)
	for (let r = 0; r < mesh.numRegions; r++)
		if (!isLand[r] && !touched[r]) open[label[r]]++
	const least = INLETS.maxPocketRegions(isLand)
	for (let r = 0; r < mesh.numRegions; r++)
		if (!isLand[r] && touched[r] && open[label[r]] < least) heightKm[r] = dryKm
}

function silt({ mesh, heightKm }: SiltParams): void {
	const { waterLevel } = DRAINAGE.order({
		mesh,
		elevation: heightKm,
		isLand: Uint8Array.from(heightKm, (km) => (km > 0 ? 1 : 0)),
		sinks: new Uint8Array(mesh.numRegions),
	})
	for (let r = 0; r < mesh.numRegions; r++)
		if (heightKm[r] > 0) heightKm[r] = Math.max(heightKm[r], waterLevel[r])
}

export const WATERLINE = { settle, drain, silt }
