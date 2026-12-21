import { describe, expect, it } from "vitest"
import { CELLS } from "@/model/starreach/panels/cells"
import type { ResearchSnapshot } from "@/model/starreach/panels/types"
import { TREE } from "@/model/starreach/research/tree"
import { identity } from "@/ui/starreach/reports/government"
import { researchNodes } from "@/ui/starreach/reports/research"

const snapshot: ResearchSnapshot = {
	known: ["thrusters-1"], factor: 1.2,
	research: {
		areas: {
			physics: { current: "", progress: 0, offers: [] },
			society: { current: "", progress: 0, offers: ["adaptive-bureaucracy"] },
			engineering: { current: "afterburners-1", progress: 50, offers: [] },
		},
		repeatables: { "repeatable-command-limit": 2 }, options: [], banked: {},
	},
}

describe("empire research tree", () => {
	it("connects every technology and repeatable to its direct prerequisites", () => {
		const nodes = researchNodes(snapshot)
		expect(nodes.size).toBe(TREE.techs.length + TREE.repeatables.length)
		for (const node of nodes.values()) {
			expect(node.name, node.id).toBeTruthy()
			expect(node.path, node.id).toMatch(/^M/)
			for (const id of node.requires) expect(nodes.get(id)?.next).toContain(node.id)
		}
	})
	it("keeps levels, status and modified research cost specific to the empire", () => {
		const nodes = researchNodes(snapshot)
		expect(nodes.get("afterburners-1")).toMatchObject({ known: false, active: true, progress: "50 / 1,500" })
		expect(nodes.get("repeatable-command-limit")).toMatchObject({ known: true, cost: "72,000 research for next level" })
		expect(nodes.get("adaptive-bureaucracy")?.status).toBe("Offered")
		expect(nodes.get("thrusters-1")?.known).toBe(true)
		expect(researchNodes({ ...snapshot, known: [] }).get("thrusters-1")?.known).toBe(false)
	})
	it("formats signed and zero species trait costs", () => {
		const items = CELLS.traitCell(["adaptive", "weak", "lithoid"]).items!
		expect(items.map((item) => identity(item)?.cost)).toEqual(["+2", "-1", "0"])
	})
})
