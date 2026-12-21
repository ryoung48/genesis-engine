import { drawCore, galaxySprites, palette } from "../galaxy-light"
import * as THREE from "three"
import { RNG } from "@/model/shared/random/rng"
import type { MapSnapshot } from "@/model/starreach/worker-protocol/types"

export function buildDust(map: MapSnapshot) {
	const canvas = document.createElement("canvas")
	const size = 2048
	canvas.width = canvas.height = size
	const ctx = canvas.getContext("2d")!
	const random = RNG.createStringRng({ seed: "galaxy-dust" }).random
	const span = map.radius * 2.4
	const scale = size / span
	const sprites = galaxySprites()
	ctx.globalCompositeOperation = "lighter"
	for (let i = 0; i < map.systemCount; i++) {
		const x = size / 2 + map.positions[i * 2]! * scale
		const y = size / 2 - map.positions[i * 2 + 1]! * scale
		const color = Math.floor(random() ** 1.7 * 4)
		const sprite = sprites[color]!
		for (let j = 0; j < 14; j++) {
			const d = 16 + random() ** 3 * 235
			ctx.globalAlpha = 0.026
			ctx.drawImage(
				sprite,
				x - d / 2 + (random() - 0.5) * 100,
				y - d / 2 + (random() - 0.5) * 100,
				d,
				d,
			)
		}
		ctx.fillStyle = palette[6]!
		for (let j = 0; j < 85; j++) {
			const r = random() ** 1.5 * 137
			const angle = random() * Math.PI * 2
			const dot = 0.45 + random() ** 6 * 1.8
			ctx.globalAlpha = random() * 0.6
			ctx.fillRect(x + Math.sin(angle) * r, y + Math.cos(angle) * r, dot, dot)
		}
	}
	const core = size / 2
	ctx.translate(core, core)
	ctx.rotate(-0.38)
	ctx.scale(1, 0.84)
	drawCore({ ctx, scale: size })
	for (let i = 0; i < 34000; i++) {
		const r = random() ** 1.8 * size * 0.145
		const angle = random() * Math.PI * 2
		const dot = 0.6 + random() ** 6 * 2
		ctx.globalAlpha = (1 - r / (size * 0.145)) * random() * 0.83
		ctx.fillStyle = palette[random() < 0.72 ? 4 : 5]!
		ctx.fillRect(Math.cos(angle) * r, Math.sin(angle) * r, dot, dot)
	}
	const texture = new THREE.CanvasTexture(canvas)
	texture.colorSpace = THREE.SRGBColorSpace
	const material = new THREE.MeshBasicMaterial({
		map: texture,
		transparent: true,
		depthWrite: false,
		blending: THREE.AdditiveBlending,
	})
	const mesh = new THREE.Mesh(new THREE.PlaneGeometry(span, span), material)
	mesh.position.z = -20
	mesh.renderOrder = -2
	return mesh
}
