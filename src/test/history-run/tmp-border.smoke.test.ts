import { writeFileSync } from "node:fs"
import { it } from "vitest"
import { COLONIAL } from "@/model/history/sim/nations/colonial"
import { PLACEMENT } from "@/model/history/sim/nations/placement"
import { GENERATE_WORLD } from "@/model/pipelines/generate-world"
import { GOVERNMENT_TABLES } from "@/model/society/government/tables"
import { DEFAULT_WORLD_PARAMS } from "@/ui/genesis/generation/defaults"

const OUT =
	"C:/Users/rayou/AppData/Local/Temp/claude/e6762a12008c06db/a7bb57fd-9978-46e5-aac4-a9d77d24bcdd/scratchpad/border.json"

it("measures the land border rule", () => {
	const results: object[] = []
	for (const targetTechLevel of [5, 6.2]) {
		const { nations, provinces, population, waterAccess, mesh } =
			GENERATE_WORLD.generateGenesisWorld({
				params: {
					...DEFAULT_WORLD_PARAMS,
					seed: 14963991,
					targetTechLevel,
					tideLock: null,
				},
			})
		if (!nations?.nationColonizer || !provinces || !population || !waterAccess)
			throw new Error("missing")
		const unrestricted = new Int32Array(nations.count).fill(-1)
		COLONIAL.assignColonialRelations({
			nationColonizer: unrestricted,
			assignment: nations.assignment,
			regionProvince: provinces.regionProvince,
			regionAdjOffset: new Int32Array(provinces.regionProvince.length + 1),
			regionAdjList: new Int32Array(0),
			seeds: nations.seeds,
			size: nations.size,
			colonialFraction: GOVERNMENT_TABLES.colonialFraction({
				leadingTechLevel: targetTechLevel,
			}),
			waterAccess,
			techLevel: population.techLevel,
			provinceSeeds: provinces.seeds,
			r_xyz: mesh.r_xyz,
			maxSpreadRad: PLACEMENT.maxSpreadRad(DEFAULT_WORLD_PARAMS.planetRadiusKm),
		})
		const borders = new Set<string>()
		for (let r = 0; r < provinces.regionProvince.length; r++) {
			const p = provinces.regionProvince[r]
			if (p < 0) continue
			for (let i = mesh.adjOffset[r]; i < mesh.adjOffset[r + 1]; i++) {
				const q = provinces.regionProvince[mesh.adjList[i]]
				if (q >= 0)
					borders.add(`${nations.assignment[p]}:${nations.assignment[q]}`)
			}
		}
		const total = nations.size.reduce((sum, size) => sum + size, 0)
		const stats = (list: Int32Array) => {
			let colonies = 0
			let mass = 0
			let bordering = 0
			for (const [nation, overlord] of list.entries())
				if (overlord >= 0) {
					colonies++
					mass += nations.size[nation]
					if (borders.has(`${nation}:${overlord}`)) bordering++
				}
			return {
				colonies,
				provinceShare: Math.round((1000 * mass) / total) / 10,
				sharingALandBorder: bordering,
			}
		}
		results.push({
			targetTechLevel,
			withoutRule: stats(unrestricted),
			withRule: stats(nations.nationColonizer),
		})
		writeFileSync(OUT, JSON.stringify(results, null, 1))
	}
}, 900000)
