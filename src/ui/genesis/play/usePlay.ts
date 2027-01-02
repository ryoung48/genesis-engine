import { useCallback, useEffect, useRef, useState } from "react"
import type {
	PlayAction,
	PlayView,
} from "@/model/history/sim/engine/play/types"
import { STATE_CLOCK } from "@/model/history/sim/engine/state/clock"
import type {
	GenesisWorkerRequest,
	GenesisWorkerResponse,
} from "@/model/worker-protocol/types"
import type { PlayInput, PlaySession, PlaySpeed } from "@/ui/genesis/play/types"

const MONTH_MS = STATE_CLOCK.yearMs / 12

export const PLAY_SPEEDS: PlaySpeed[] = [
	{ label: "1×", delayMs: 900 },
	{ label: "2×", delayMs: 300 },
	{ label: "5×", delayMs: 60 },
]

export function usePlay({
	workerRef,
	world,
	playing,
	setPlaying,
}: PlayInput): PlaySession {
	const [open, setOpen] = useState(false)
	const [view, setView] = useState<PlayView | null>(null)
	const [timeMs, setTimeMs] = useState(0)
	const [speed, setSpeedState] = useState(PLAY_SPEEDS[0])
	const province = useRef(-1)
	const listening = useRef(new WeakSet<Worker>())
	// Set when an event stopped a running clock, so answering it starts it again.
	const resume = useRef(false)

	// A new world starts with no reign.
	// biome-ignore lint/correctness/useExhaustiveDependencies: the world only signals the reset.
	useEffect(() => {
		setOpen(false)
		setView(null)
		province.current = -1
	}, [world])

	const send = useCallback(
		(request: GenesisWorkerRequest) => {
			const worker = workerRef.current
			if (!worker) return
			if (!listening.current.has(worker)) {
				listening.current.add(worker)
				worker.addEventListener(
					"message",
					({ data }: MessageEvent<GenesisWorkerResponse>) => {
						if (data.type !== "play-view") return
						setTimeMs(data.timeMs)
						const { alerts } = data.view
						if (alerts.length > 0)
							resume.current = alerts.length === 1 && alerts[0].kind === "event"
						// A monthly tick keeps what the last event and action said.
						setView((previous) => {
							const quiet =
								data.view.alerts.length === 0 && data.view.message === ""
							return quiet && previous
								? {
										...data.view,
										alerts: previous.alerts,
										message: previous.message,
									}
								: data.view
						})
					},
				)
			}
			worker.postMessage(request)
		},
		[workerRef],
	)

	const request = useCallback(
		(action: PlayAction | null) =>
			send({ type: "play", action, province: province.current }),
		[send],
	)

	const pause = useCallback(() => {
		send({ type: "pause" })
		setPlaying(false)
	}, [send, setPlaying])

	const run = useCallback(
		(next: PlaySpeed) => {
			send({ type: "simulate", tickMs: MONTH_MS, delayMs: next.delayMs })
			setPlaying(true)
		},
		[send, setPlaying],
	)

	return {
		open,
		view,
		timeMs,
		speed,
		playing,
		enter: () => {
			pause()
			setView(null)
			province.current = -1
			setOpen(true)
			request(null)
		},
		leave: () => {
			pause()
			request({ kind: "quit" })
			setOpen(false)
		},
		select: (next) => {
			province.current = next
			request(null)
		},
		act: (action) => {
			request(action)
			if (action.kind === "answer" && resume.current) run(speed)
			resume.current = false
		},
		toggleClock: () => (playing ? pause() : run(speed)),
		setSpeed: (next) => {
			setSpeedState(next)
			if (!playing) return
			pause()
			run(next)
		},
	}
}
