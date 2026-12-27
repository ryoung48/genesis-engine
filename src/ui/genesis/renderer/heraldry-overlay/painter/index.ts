import { HERALDRY_DRAWING } from "@/ui/genesis/renderer/heraldry-overlay/drawing"
import type { HeraldryArms } from "@/ui/genesis/renderer/heraldry-overlay/drawing/types"
import type { PaintInWorkerParams } from "@/ui/genesis/renderer/heraldry-overlay/painter/types"

function paintInWorker({
	worker,
	batch,
}: PaintInWorkerParams): Promise<ImageData[]> {
	return new Promise((resolve, reject) => {
		worker.onmessage = ({ data }: MessageEvent<ImageData[]>) => resolve(data)
		worker.onerror = ({ message }) => reject(new Error(message))
		worker.postMessage(batch)
	})
}

const SLICE_SIZE = 8

// Browsers without a worker canvas draw on the main thread, in short slices.
function create() {
	let worker =
		typeof OffscreenCanvas === "undefined"
			? null
			: new Worker(new URL("./heraldry.worker.ts", import.meta.url), {
					type: "module",
				})
	let ctx: CanvasRenderingContext2D | null = null

	function terminate() {
		worker?.terminate()
		worker = null
	}

	async function paintHere(
		batch: readonly HeraldryArms[],
	): Promise<ImageData[]> {
		ctx ??= document
			.createElement("canvas")
			.getContext("2d", HERALDRY_DRAWING.contextSettings)
		if (!ctx) throw new Error("No canvas to draw heraldry on")
		const images: ImageData[] = []
		for (const [index, arms] of batch.entries()) {
			if (index % SLICE_SIZE === 0)
				await new Promise((resolve) => window.setTimeout(resolve, 0))
			images.push(HERALDRY_DRAWING.draw({ ctx, arms }))
		}
		return images
	}

	async function paint(batch: readonly HeraldryArms[]): Promise<ImageData[]> {
		if (worker) {
			try {
				return await paintInWorker({ worker, batch })
			} catch (error) {
				console.warn("Heraldry worker failed, drawing without it", error)
				terminate()
			}
		}
		return paintHere(batch)
	}

	return { paint, terminate }
}

export const HERALDRY_PAINTER = { create }
