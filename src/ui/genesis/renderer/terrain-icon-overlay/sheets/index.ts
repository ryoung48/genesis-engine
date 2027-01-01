import * as THREE from "three"
import type { GlyphSheet } from "@/ui/genesis/renderer/terrain-icon-overlay/glyphs/types"
import type {
	GlyphAtlas,
	PaintedSheet,
} from "@/ui/genesis/renderer/terrain-icon-overlay/sheets/types"

/** A clear pixel, which shows nothing until the painted sheet takes its place. */
function blank(): THREE.Texture {
	const canvas = document.createElement("canvas")
	canvas.width = 1
	canvas.height = 1
	const texture = new THREE.CanvasTexture(canvas)
	texture.colorSpace = THREE.SRGBColorSpace
	texture.flipY = false
	return texture
}

/** The sheets of drawings, which a worker paints one after another, so that the page stays free meanwhile. */
function create(onPainted: () => void): GlyphAtlas {
	const textures: Record<GlyphSheet, THREE.Texture> = {
		far: blank(),
		near: blank(),
		peaks: blank(),
		lush: blank(),
	}
	const worker = new Worker(new URL("./paint.worker.ts", import.meta.url), {
		type: "module",
	})
	const waiting = new Set(Object.keys(textures))
	let farDone: () => void
	let allDone: () => void
	let failed: (error: Error) => void
	const farPainted = new Promise<void>((resolve, reject) => {
		farDone = resolve
		failed = reject
	})
	const painted = new Promise<void>((resolve, reject) => {
		allDone = resolve
		farPainted.catch(reject)
		worker.onerror = ({ message }) => {
			failed(new Error(message))
			reject(new Error(message))
		}
	})
	worker.onmessage = ({ data }: MessageEvent<PaintedSheet>) => {
		const texture = textures[data.sheet]
		// The sheet is larger than what it replaces, so the old storage goes.
		texture.dispose()
		texture.image = data.bitmap
		texture.needsUpdate = true
		waiting.delete(data.sheet)
		if (data.sheet === "far") farDone()
		if (!waiting.size) {
			worker.terminate()
			allDone()
		}
		onPainted()
	}
	const closeUpPainted = () => !waiting.size
	function dispose() {
		worker.terminate()
		for (const texture of Object.values(textures)) texture.dispose()
	}
	return { ...textures, farPainted, painted, closeUpPainted, dispose }
}

export const TERRAIN_SHEETS = { create }
