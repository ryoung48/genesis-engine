import type { PoolWorker } from "@/model/shared/parallel/types"

export type BrowserWorkerFactory = () => Worker

export interface BrowserPool {
	workers: PoolWorker[]
	ready: Promise<void>
	available: () => boolean
	dispose: () => void
}
