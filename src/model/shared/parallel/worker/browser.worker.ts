/// <reference lib="webworker" />

import { KERNELS } from "@/model/shared/parallel/kernels"
import type { BrowserWorkerMessage } from "@/model/shared/parallel/types"

declare const self: DedicatedWorkerGlobalScope

self.onmessage = (event: MessageEvent<BrowserWorkerMessage>) => {
	if ("type" in event.data) {
		self.postMessage({ type: "ready" })
		return
	}
	const { task, payload, start, end, control } = event.data
	Atomics.add(control, 2, 1)
	try {
		KERNELS[task]({ ...(payload as object), start, end } as never)
	} catch {
		Atomics.add(control, 1, 1)
	} finally {
		Atomics.add(control, 0, 1)
		Atomics.notify(control, 0)
	}
}
