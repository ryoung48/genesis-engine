import { writeFileSync } from "node:fs"
import { expect, it, vi } from "vitest"
import { COLONIAL } from "@/model/history/sim/nations/colonial"
import type { AssignColonialRelationsParams } from "@/model/history/sim/nations/colonial/types"
import { GENERATE_WORLD } from "@/model/pipelines/generate-world"
import { GOVERNMENT_CATALOG } from "@/model/society/government"
import { DEFAULT_WORLD_PARAMS } from "@/ui/genesis/generation/defaults"

const OUT =
	"C:/Users/rayou/AppData/Local/Temp/claude/3a10aa87ea8d4a91/f4b63caf-1f94-49a6-9b32-d72ae3cd4597/scratchpad/colonies.txt"

function build(targetTechLevel: number) {
	const real = COLONIAL.assignColonialRelations
	let captured: AssignColonialRelationsParams | undefined
	const spy = vi
		.spyOn(COLONIAL, "assignColonialRelations")
		.mockImplementation((params) => {
			captured = params
			real(params)
		})
	const world = GENERATE_WORLD.generateGenesisWorld({
		params: {
			...DEFAULT_WORLD_PARAMS,
			seed: 14963991,
			targetTechLevel,
			tideLock: null,
		},
	})
	spy.mockRestore()
	return { world, captured }
}

it("measures colony placement on the verification world", () => {
	const early = build(3.3).world.nations
	if (!early) throw new Error("Missing 1066 nations")
	const lines: string[] = []
	for (const leading of [4.21, 4.66, 6.2]) {
		const { world, captured } = build(leading)
		const { nations, waterAccess } = world
		if (!nations || !waterAccess || !captured)
			throw new Error("Missing society")
		const { nationColonizer, colonyRoot } = captured
		const total = nations.size.reduce((sum, size) => sum + size, 0)
		const budget = Math.round(total * captured.colonialFraction)
		let colony = 0
		let colonyNew = 0
		let inlandProvinces = 0
		for (let p = 0; p < nations.assignment.length; p++) {
			const nation = nations.assignment[p]
			if (nation < 0 || nationColonizer[nation] < 0) continue
			colony++
			if (early.assignment[p] < 0) colonyNew++
			if (colonyRoot[nation] >= 0) inlandProvinces++
		}
		let realms = 0
		let inland = 0
		let overlordMismatch = 0
		let typeMismatch = 0
		const types: Record<string, number> = {}
		for (const [nation, capital] of nations.seeds.entries()) {
			if (nationColonizer[nation] < 0) continue
			realms++
			const index = nations.governmentType?.[capital] ?? 0
			const type = GOVERNMENT_CATALOG.types[index]
			types[type] = (types[type] ?? 0) + 1
			const root = colonyRoot[nation]
			if (root < 0) continue
			inland++
			if (nationColonizer[nation] !== nationColonizer[root]) overlordMismatch++
			if (index !== nations.governmentType?.[nations.seeds[root]])
				typeMismatch++
		}
		lines.push(
			`\nleading TL ${leading}: state-held ${total}, budget ${budget} (${(100 * captured.colonialFraction).toFixed(1)}%), older share ${captured.olderColonyShare}, newest land share ${captured.newestLandShare.toFixed(3)}`,
			`${realms} colonies, ${colony} provinces (${((100 * colony) / budget).toFixed(0)}% of budget), new since 1066 ${((100 * colonyNew) / colony).toFixed(0)}%`,
			`inland ${inland} colonies, ${inlandProvinces} provinces; overlord mismatches ${overlordMismatch}, government mismatches ${typeMismatch}`,
			`colony types ${JSON.stringify(types)}`,
		)
		writeFileSync(OUT, lines.join("\n"))
	}
	expect(lines.length).toBeGreaterThan(0)
}, 900_000)
