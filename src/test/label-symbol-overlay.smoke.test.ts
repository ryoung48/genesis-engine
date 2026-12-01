import * as THREE from "three"
import { describe, expect, it, vi } from "vitest"
import { LABEL_SYMBOL_OVERLAY } from "@/ui/genesis/renderer/label-symbol-overlay"

describe("label symbol resources", () => {
	it("shares a texture across labels and releases it when disabled", () => {
		const symbols = LABEL_SYMBOL_OVERLAY.create()
		const labels = [new THREE.Group(), new THREE.Group()]
		const texture = new THREE.Texture()
		const render = vi.fn(() => texture)
		const disposed = vi.fn()
		texture.addEventListener("dispose", disposed)
		symbols.prepare(new Set(["religion"]))
		for (const label of labels)
			symbols.attach({
				label,
				key: "religion",
				render,
				width: 2,
				height: 2,
				y: -1.35,
			})
		expect(render).toHaveBeenCalledTimes(1)
		const meshes = labels.map(
			(label) =>
				label.children[0] as THREE.Mesh<
					THREE.PlaneGeometry,
					THREE.MeshBasicMaterial
				>,
		)
		expect(meshes[0].material.map).toBe(meshes[1].material.map)
		expect(meshes[0].geometry).toBe(meshes[1].geometry)
		expect(meshes[0].position.y + meshes[0].scale.y / 2).toBeLessThan(0)
		symbols.prepare(new Set())
		expect(meshes.every((mesh) => !mesh.visible)).toBe(true)
		expect(disposed).toHaveBeenCalledTimes(1)
		symbols.dispose()
		expect(labels.every((label) => label.children.length === 0)).toBe(true)
		expect(disposed).toHaveBeenCalledTimes(1)
	})

	it("reuses an attachment when its pooled label changes identity", () => {
		const symbols = LABEL_SYMBOL_OVERLAY.create()
		const label = new THREE.Group()
		const first = new THREE.Texture()
		const second = new THREE.Texture()
		const firstDisposed = vi.fn()
		const secondDisposed = vi.fn()
		first.addEventListener("dispose", firstDisposed)
		second.addEventListener("dispose", secondDisposed)
		symbols.prepare(new Set(["first"]))
		symbols.attach({
			label,
			key: "first",
			render: () => first,
			width: 2,
			height: 2,
			y: -2,
		})
		const mesh = label.children[0] as THREE.Mesh<
			THREE.PlaneGeometry,
			THREE.MeshBasicMaterial
		>
		symbols.prepare(new Set(["second"]))
		symbols.attach({
			label,
			key: "second",
			render: () => second,
			width: 3,
			height: 1,
			y: -1,
		})
		expect(label.children).toHaveLength(1)
		expect(label.children[0]).toBe(mesh)
		expect(mesh.material.map).toBe(second)
		expect(mesh.visible).toBe(true)
		expect(mesh.scale.toArray()).toEqual([3, 1, 1])
		expect(firstDisposed).toHaveBeenCalledTimes(1)
		symbols.dispose()
		expect(secondDisposed).toHaveBeenCalledTimes(1)
	})
})
