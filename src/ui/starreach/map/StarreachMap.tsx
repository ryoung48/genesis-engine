import { FloatingPanel } from "@/ui/components/composites/FloatingPanel"
import { PanelHeader } from "@/ui/components/composites/PanelHeader"
import { Button } from "@/ui/components/primitives/Button"
import { IconButton } from "@/ui/components/primitives/IconButton"
import { GearIcon } from "@/ui/components/primitives/icons/GearIcon"
import { ToggleRow } from "@/ui/components/primitives/ToggleRow"
import { Tooltip } from "@/ui/components/primitives/Tooltip"
import { Sky } from "../kit/Sky"
import React, { useEffect, useRef } from "react"
import type { MapSnapshot } from "@/model/starreach/worker-protocol/types"
import { uiStarreach } from "@/ui/components/tokens"
import { createStarreachScene } from "@/ui/starreach/map/scene"
import type { CameraPose, Focus, SceneHandle, ViewInput } from "@/ui/starreach/map/types"
import type { PaceSource } from "@/ui/starreach/map/overlay/types"
import type { DeltaSubscribe } from "@/ui/starreach/types"

interface StarreachMapProps {
	map: MapSnapshot
	view: ViewInput
	pace: PaceSource
	focus: Focus | null
	subscribe: DeltaSubscribe
	onPick: (system: number) => void
}

export const StarreachMap: React.FC<StarreachMapProps> = ({
	map,
	view,
	pace,
	focus,
	subscribe,
	onPick,
}) => {
	const [colonies, setColonies] = React.useState(true)
	const [deposits, setDeposits] = React.useState(true)
	const [expanded, setExpanded] = React.useState(false)
	const canvasRef = useRef<HTMLCanvasElement | null>(null)
	const overlayRef = useRef<HTMLCanvasElement | null>(null)
	const sceneRef = useRef<SceneHandle | null>(null)
	const poseRef = useRef<CameraPose | null>(null)
	const latest = useRef({ view, pace, onPick })
	latest.current = { view, pace, onPick }

	useEffect(() => {
		const canvas = canvasRef.current
		const overlay = overlayRef.current
		if (!canvas || !overlay) return
		const scene = createStarreachScene({
			canvas,
			overlay,
			map,
			view: latest.current.view,
			onPick: (system) => latest.current.onPick(system),
		})
		scene.setPace(latest.current.pace)
		sceneRef.current = scene
		if (poseRef.current !== null) scene.setPose(poseRef.current)
		scene.setHighlights({ colonies, deposits })
		const observer = new ResizeObserver(() => scene.resize())
		observer.observe(canvas)
		const unsubscribe = subscribe((delta) =>
			scene.pushDelta({
				day: delta.day,
				battles: delta.battles,
				tracks: delta.tracks ?? null,
			}),
		)
		return () => {
			unsubscribe()
			observer.disconnect()
			poseRef.current = scene.pose()
			scene.dispose()
			sceneRef.current = null
		}
	}, [map, subscribe])

	useEffect(() => {
		sceneRef.current?.setHighlights({ colonies, deposits })
	}, [colonies, deposits])

	useEffect(() => {
		sceneRef.current?.setView(view)
	}, [view])

	useEffect(() => {
		sceneRef.current?.setPace(pace)
	}, [pace.speedIndex, pace.paused])

	useEffect(() => {
		if (focus) sceneRef.current?.centerOn(focus)
	}, [focus])

	return (
		<>
			<Sky />
			<canvas ref={canvasRef} className={uiStarreach.canvas} />
			<canvas ref={overlayRef} className={uiStarreach.map.overlay} />
			<div className="sr-reset">
				{expanded && (
					<FloatingPanel className="w-52" padding="md">
						<PanelHeader title="Display" tone="overlay" />
						<div className="space-y-2">
							<ToggleRow
								label="Deposits"
								checked={deposits}
								onChange={setDeposits}
								labelClassName="text-slate-200"
							/>
							<ToggleRow
								label="System details"
								checked={colonies}
								onChange={setColonies}
								labelClassName="text-slate-200"
							/>
							<Button
								size="sm"
								tone="overlay"
								className="w-full"
								onClick={() => sceneRef.current?.resetCamera()}
							>
								Reset view
							</Button>
						</div>
					</FloatingPanel>
				)}
				<Tooltip content={expanded ? "Hide settings" : "Show settings"} position="top">
					<IconButton
						onClick={() => setExpanded(!expanded)}
						tone="overlay"
						selected={expanded}
						shape="rounded"
						size="sm"
						className="shadow-lg backdrop-blur-md"
					>
						<GearIcon className="h-4 w-4" />
					</IconButton>
				</Tooltip>
			</div>
		</>
	)
}
