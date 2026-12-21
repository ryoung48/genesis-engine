import { useEffect } from "react"
import type { SpeedIndex } from "@/model/starreach/worker-protocol/types"
import type { SpeedKeysParams } from "@/ui/starreach/observer/types"

const SPEED_KEYS: Record<string, SpeedIndex> = { "1": 0, "2": 1, "3": 2, "4": 3, "5": 4 }

export function useSpeedKeys({ paused, onSpeed, onPaused }: SpeedKeysParams): void {
	useEffect(() => {
		function onKey(event: KeyboardEvent): void {
			const target = event.target as HTMLElement
			if (target.tagName === "SELECT" || target.tagName === "INPUT" || target.tagName === "TEXTAREA" || event.ctrlKey || event.metaKey) return
			if (event.key === " ") {
				event.preventDefault()
				onPaused(!paused)
				return
			}
			const speed = SPEED_KEYS[event.key]
			if (speed !== undefined) onSpeed(speed)
		}
		window.addEventListener("keydown", onKey)
		return () => window.removeEventListener("keydown", onKey)
	}, [paused, onSpeed, onPaused])
}
