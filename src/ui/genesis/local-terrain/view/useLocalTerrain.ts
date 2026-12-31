import { useCallback, useEffect, useRef, useState } from "react"
import { TERRAIN_CLIENT } from "@/ui/genesis/local-terrain/client"
import type { TerrainClient } from "@/ui/genesis/local-terrain/client/types"
import { DEVICE } from "@/ui/genesis/local-terrain/device"
import { LOCAL_SCENE } from "@/ui/genesis/local-terrain/scene"
import type { LocalScene } from "@/ui/genesis/local-terrain/scene/types"
import type {
	LocalTerrain,
	LocalTerrainStatus,
	UseLocalTerrainParams,
} from "@/ui/genesis/local-terrain/view/types"

// Lattice steps across an area, about 100 km
const AREA_STEPS = 512

const messageOf = (error: unknown) =>
	error instanceof Error ? error.message : String(error)

export function useLocalTerrain({
	world,
	center,
	canvasRef,
}: UseLocalTerrainParams): LocalTerrain {
	const [status, setStatus] = useState<LocalTerrainStatus>({
		progress: 0,
		error: null,
		acrossKm: null,
	})
	const client = useRef<TerrainClient | null>(null)
	const scene = useRef<LocalScene | null>(null)

	useEffect(() => {
		const canvas = canvasRef.current
		if (!canvas) return
		let watcher: ResizeObserver | null = null
		try {
			const made = LOCAL_SCENE.create({ canvas, light: DEVICE.light() })
			scene.current = made
			watcher = new ResizeObserver(made.resize)
			watcher.observe(canvas)
		} catch (error) {
			setStatus({ progress: null, error: messageOf(error), acrossKm: null })
		}
		return () => {
			watcher?.disconnect()
			scene.current?.dispose()
			scene.current = null
		}
	}, [canvasRef])

	useEffect(() => {
		client.current = TERRAIN_CLIENT.create(world)
		return () => {
			client.current?.dispose()
			client.current = null
		}
	}, [world])

	useEffect(() => {
		const maker = client.current
		if (!maker || !scene.current) return
		let current = true
		async function open(source: TerrainClient) {
			try {
				const scenery = await source.make({
					request: { center, size: AREA_STEPS },
					onProgress: (progress) => {
						if (current)
							setStatus((before) => ({ ...before, progress, error: null }))
					},
				})
				if (!current) return
				scene.current?.show({ world, scenery })
				setStatus({
					progress: null,
					error: null,
					acrossKm: scenery.area.spacingKm * AREA_STEPS,
				})
			} catch (error) {
				if (current)
					setStatus((before) => ({
						...before,
						progress: null,
						error: messageOf(error),
					}))
			}
		}
		void open(maker)
		return () => {
			current = false
		}
	}, [world, center])

	const look = useCallback<LocalScene["look"]>(
		(from) => scene.current?.look(from),
		[],
	)
	const hold = useCallback<LocalScene["hold"]>(
		(params) => scene.current?.hold(params),
		[],
	)
	return { ...status, look, hold }
}
