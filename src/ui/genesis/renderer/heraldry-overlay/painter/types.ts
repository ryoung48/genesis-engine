import type { HeraldryArms } from "@/ui/genesis/renderer/heraldry-overlay/drawing/types"

export interface PaintInWorkerParams {
	worker: Worker
	batch: readonly HeraldryArms[]
}
