import { useCallback, useEffect, useRef, useState } from "react"
import type {
	MapSnapshot,
	SpeedIndex,
	StarreachRequest,
	StarreachResponse,
	StarreachSnapshot,
} from "@/model/starreach/worker-protocol/types"
import type { Outliner } from "@/model/starreach/outliner/types"
import type { EmpireSummary, JumpProgress } from "@/model/starreach/worker-protocol/types"
import type {
	DeltaListener,
	Replies,
	SimPhase,
	StarreachSim,
	StartParams,
} from "@/ui/starreach/types"

const INITIAL_SPEED: SpeedIndex = 1

export function useStarreachSim(): StarreachSim {
	const workerRef = useRef<Worker | null>(null)
	const [phase, setPhase] = useState<SimPhase>("idle")
	const [map, setMap] = useState<MapSnapshot | null>(null)
	const [snapshot, setSnapshot] = useState<StarreachSnapshot | null>(null)
	const [outliner, setOutliner] = useState<Outliner | null>(null)
	const [summary, setSummary] = useState<EmpireSummary | null>(null)
	const [jump, setJump] = useState<JumpProgress | null>(null)
	const [replies, setReplies] = useState<Replies>({})
	const [error, setError] = useState<string | null>(null)
	const speedRef = useRef<SpeedIndex>(INITIAL_SPEED)
	const changedMapRef = useRef<MapSnapshot | null>(null)
	const listenersRef = useRef(new Set<DeltaListener>())

	const subscribe = useCallback((listener: DeltaListener) => {
		listenersRef.current.add(listener)
		return () => {
			listenersRef.current.delete(listener)
		}
	}, [])

	const send = useCallback((request: StarreachRequest) => {
		workerRef.current?.postMessage(request)
	}, [])

	const start = useCallback(
		({ seed, shape }: StartParams) => {
			workerRef.current?.terminate()
			const worker = new Worker(
				new URL("../../model/starreach/starreach.worker.ts", import.meta.url),
				{ type: "module" },
			)
			workerRef.current = worker
			let started = false
			changedMapRef.current = null
			worker.onmessage = (event: MessageEvent<StarreachResponse>) => {
				const response = event.data
				switch (response.type) {
					case "map":
						if (started) {
							changedMapRef.current = response.map
							return
						}
						started = true
						setMap(response.map)
						setPhase("running")
						send({
							type: "set-speed",
							speedIndex: INITIAL_SPEED,
							paused: false,
						})
						return
					case "snapshot":
						speedRef.current = response.snapshot.speedIndex
						setJump((current) => (current !== null && response.snapshot.day >= current.target ? null : current))
						if (changedMapRef.current !== null) setMap(changedMapRef.current)
						changedMapRef.current = null
						setSnapshot(response.snapshot)
						return
					case "delta":
						for (const listener of listenersRef.current) listener(response.delta)
						setSnapshot((current) =>
							current
								? {
										...current,
										day: response.delta.day,
										date: response.delta.date,
									}
								: current,
						)
						return
					case "error":
						setError(response.message)
						return
					case "outliner":
						setOutliner(response.outliner)
						return
					case "empire-summary":
						setSummary(response.summary)
						return
					case "jump":
						setJump(response.progress.day < response.progress.target ? response.progress : null)
						return
					case "history":
					case "explain":
					case "event-log":
					case "wars":
					case "war":
					case "score":
					case "system":
					case "monthly-series":
					case "panel":
						setReplies((current) => ({ ...current, [response.type]: response }))
						return
				}
			}
			worker.onerror = (event) => setError(event.message)
			setError(null)
			setMap(null)
			setSnapshot(null)
			setOutliner(null)
			setSummary(null)
			setJump(null)
			setReplies({})
			setPhase("starting")
			send({ type: "start", seed, shape })
		},
		[send],
	)

	const setSpeed = useCallback(
		(speedIndex: SpeedIndex) =>
			send({ type: "set-speed", speedIndex, paused: false }),
		[send],
	)

	const setPaused = useCallback(
		(paused: boolean) =>
			send({ type: "set-speed", speedIndex: speedRef.current, paused }),
		[send],
	)

	useEffect(() => () => workerRef.current?.terminate(), [])

	return { phase, map, snapshot, outliner, summary, jump, replies, error, start, setSpeed, setPaused, send, subscribe }
}
