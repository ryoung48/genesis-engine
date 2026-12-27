import * as THREE from "three"
import { beforeEach, describe, expect, it, vi } from "vitest"
import { HERALDRY_OVERLAY } from "@/ui/genesis/renderer/heraldry-overlay"
import type { HeraldryArms } from "@/ui/genesis/renderer/heraldry-overlay/drawing/types"
import type { HeraldryOverlayUpdate } from "@/ui/genesis/renderer/heraldry-overlay/types"

interface PendingBatch {
	batch: readonly HeraldryArms[]
	deliver: () => Promise<void>
}

const pending: PendingBatch[] = []
const terminate = vi.fn()

vi.mock("@/ui/genesis/renderer/heraldry-overlay/painter", () => ({
	HERALDRY_PAINTER: {
		create: () => ({
			paint: (batch: readonly HeraldryArms[]) =>
				new Promise((resolve) => {
					pending.push({
						batch,
						deliver: async () => {
							resolve(batch.map((arms) => ({ ...arms, width: 1, height: 1 })))
							await new Promise((done) => setTimeout(done, 0))
						},
					})
				}),
			terminate,
		}),
	},
}))

function labelsFor(sizes: readonly number[]): THREE.Group {
	const group = new THREE.Group()
	for (const [nationIdx, heraldryFontSize] of sizes.entries()) {
		const label = Object.assign(new THREE.Object3D(), {
			fontSize: 1,
			text: "",
			sync: vi.fn(),
		})
		label.userData = { nationIdx, heraldryFontSize }
		group.add(label)
	}
	return group
}

function shownOn(group: THREE.Group): (HeraldryArms | null)[] {
	return group.children.map((label) => {
		const mesh = label.children[0] as
			| THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>
			| undefined
		return mesh?.visible ? (mesh.material.map?.image as HeraldryArms) : null
	})
}

const namesOn = (group: THREE.Group) =>
	shownOn(group).map((arms) => arms?.name ?? null)

function updateFor(
	changes: Partial<HeraldryOverlayUpdate>,
): HeraldryOverlayUpdate {
	return {
		groups: [],
		names: [],
		colors: null,
		shape: "shield",
		showHeraldry: true,
		showNames: true,
		showScript: false,
		parchment: true,
		...changes,
	}
}

describe("heraldry overlay", () => {
	const requestRender = vi.fn()

	beforeEach(() => {
		pending.length = 0
		terminate.mockClear()
		requestRender.mockClear()
	})

	it("shows shields batch by batch, largest first, and finishes after the last", async () => {
		const overlay = HERALDRY_OVERLAY.create({ requestRender })
		const names = Array.from({ length: 30 }, (_, index) => `Nation ${index}`)
		const group = labelsFor(names.map((_, index) => index + 1))
		overlay.update(updateFor({ groups: [group], names }))
		const finished = vi.fn()
		void overlay.finish().then(finished)
		expect(namesOn(group).every((name) => name === null)).toBe(true)
		expect(pending[0].batch[0].name).toBe("Nation 29")
		await pending[0].deliver()
		expect(namesOn(group)[29]).toBe("Nation 29")
		expect(namesOn(group)[0]).toBeNull()
		expect(requestRender).toHaveBeenCalledTimes(1)
		expect(finished).not.toHaveBeenCalled()
		await pending[1].deliver()
		expect(namesOn(group)).toEqual(names)
		expect(finished).toHaveBeenCalled()
		expect(pending).toHaveLength(2)
	})

	it("drops shields that are no longer wanted and never puts one on another nation", async () => {
		const overlay = HERALDRY_OVERLAY.create({ requestRender })
		const group = labelsFor([2, 1])
		overlay.update(updateFor({ groups: [group], names: ["Old", "Kept"] }))
		overlay.update(updateFor({ groups: [group], names: ["New", "Kept"] }))
		await pending[0].deliver()
		expect(namesOn(group)).toEqual([null, "Kept"])
		expect(pending[1].batch.map((arms) => arms.name)).toEqual(["New"])
		await pending[1].deliver()
		expect(namesOn(group)).toEqual(["New", "Kept"])
	})

	it("keeps the last shield of a nation until its new look is ready", async () => {
		const overlay = HERALDRY_OVERLAY.create({ requestRender })
		const group = labelsFor([1])
		const shown = { groups: [group], names: ["Nation"] }
		overlay.update(updateFor({ ...shown, parchment: false }))
		await pending[0].deliver()
		overlay.update(updateFor({ ...shown, parchment: true }))
		expect(shownOn(group)[0]?.parchment).toBe(false)
		await pending[1].deliver()
		expect(shownOn(group)[0]?.parchment).toBe(true)
	})

	it("stops when heraldry is switched off or disposed", async () => {
		const overlay = HERALDRY_OVERLAY.create({ requestRender })
		const names = Array.from({ length: 60 }, (_, index) => `Nation ${index}`)
		const group = labelsFor(names.map(() => 1))
		const shown = { groups: [group], names }
		overlay.update(updateFor(shown))
		overlay.update(updateFor({ ...shown, showHeraldry: false }))
		await pending[0].deliver()
		expect(pending).toHaveLength(1)
		expect(namesOn(group).every((name) => name === null)).toBe(true)
		overlay.update(updateFor(shown))
		expect(namesOn(group).filter(Boolean)).toHaveLength(24)
		overlay.dispose()
		await pending[1].deliver()
		expect(pending).toHaveLength(2)
		expect(terminate).toHaveBeenCalledTimes(1)
		expect(group.children.every((label) => label.children.length === 0)).toBe(
			true,
		)
	})
})
