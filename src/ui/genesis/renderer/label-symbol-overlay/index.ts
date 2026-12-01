import * as THREE from "three"
import type { LabelSymbolParams } from "@/ui/genesis/renderer/label-symbol-overlay/types"
import { LABEL_RENDER_ORDER } from "@/ui/genesis/renderer/nation-label-overlay/constants"

function create() {
	const attachments = new Map<
		THREE.Object3D,
		THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>
	>()
	const textures = new Map<string, THREE.Texture>()
	const geometry = new THREE.PlaneGeometry(1, 1)
	function prepare(activeKeys: ReadonlySet<string>) {
		for (const [key, texture] of textures) {
			if (activeKeys.has(key)) continue
			texture.dispose()
			textures.delete(key)
		}
		for (const mesh of attachments.values()) mesh.visible = false
	}
	function attach({ label, key, render, width, height, y }: LabelSymbolParams) {
		let texture = textures.get(key)
		if (!texture) {
			const rendered = render()
			if (!rendered) return
			texture = rendered
			textures.set(key, texture)
		}
		let mesh = attachments.get(label)
		if (!mesh) {
			mesh = new THREE.Mesh(
				geometry,
				new THREE.MeshBasicMaterial({
					transparent: true,
					depthWrite: false,
					toneMapped: false,
				}),
			)
			mesh.renderOrder = LABEL_RENDER_ORDER
			attachments.set(label, mesh)
			label.add(mesh)
		}
		if (mesh.material.map !== texture) {
			mesh.material.map = texture
			mesh.material.needsUpdate = true
		}
		mesh.scale.set(width, height, 1)
		mesh.position.set(0, y, 0)
		mesh.visible = true
	}
	function dispose() {
		for (const [label, mesh] of attachments) {
			label.remove(mesh)
			mesh.material.dispose()
		}
		attachments.clear()
		for (const texture of textures.values()) texture.dispose()
		textures.clear()
		geometry.dispose()
	}
	return { prepare, attach, dispose }
}

export const LABEL_SYMBOL_OVERLAY = { create }
