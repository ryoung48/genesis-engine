/// <reference lib="webworker" />

import { HERALDRY_DRAWING } from "@/ui/genesis/renderer/heraldry-overlay/drawing"
import type { HeraldryArms } from "@/ui/genesis/renderer/heraldry-overlay/drawing/types"

declare const self: DedicatedWorkerGlobalScope

const ctx = new OffscreenCanvas(1, 1).getContext(
	"2d",
	HERALDRY_DRAWING.contextSettings,
)

self.onmessage = ({ data: batch }: MessageEvent<readonly HeraldryArms[]>) => {
	if (!ctx) throw new Error("No canvas to draw heraldry on")
	self.postMessage(batch.map((arms) => HERALDRY_DRAWING.draw({ ctx, arms })))
}
