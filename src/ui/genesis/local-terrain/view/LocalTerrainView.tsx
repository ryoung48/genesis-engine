import React, { useEffect, useRef, useState } from "react"
import type { Vec3 } from "@/model/shared/math/vec3/types"
import { Button } from "@/ui/components/primitives/Button"
import { ProgressBar } from "@/ui/components/primitives/ProgressBar"
import { Surface } from "@/ui/components/primitives/Surface"
import { uiTokens } from "@/ui/components/tokens"
import { TRAVEL } from "@/ui/genesis/local-terrain/travel"
import type { CompassPoint } from "@/ui/genesis/local-terrain/travel/types"
import type { LocalTerrainViewProps } from "@/ui/genesis/local-terrain/view/types"
import { useLocalTerrain } from "@/ui/genesis/local-terrain/view/useLocalTerrain"
import { formatDistance } from "@/ui/genesis/shared/ui-format"

// Neighbouring areas share a quarter of their ground, so one keeps one's bearings
const STEP_SHARE = 0.75

const COMPASS_CELL: Record<CompassPoint, string> = {
	north: "col-start-2 row-start-1",
	west: "col-start-1 row-start-2",
	east: "col-start-3 row-start-2",
	south: "col-start-2 row-start-3",
}

const LocalTerrainView: React.FC<LocalTerrainViewProps> = ({
	world,
	place,
	unitSystem,
	onClose,
}) => {
	const canvasRef = useRef<HTMLCanvasElement>(null)
	const [center, setCenter] = useState<Vec3>(place.center)
	useEffect(() => setCenter(place.center), [place])
	const { progress, error, acrossKm } = useLocalTerrain({
		world,
		center,
		canvasRef,
	})
	const moved = center !== place.center
	const go = (toward: CompassPoint) =>
		setCenter(
			TRAVEL.to({
				from: center,
				toward,
				km: (acrossKm ?? 0) * STEP_SHARE,
				radiusKm: world.params.planetRadiusKm,
			}),
		)

	return (
		<section
			className={`absolute inset-0 z-30 bg-slate-950 ${uiTokens.text.inverse}`}
			aria-label={`Local terrain of ${place.name}`}
		>
			<canvas ref={canvasRef} className="block h-full w-full touch-none" />
			<Surface
				tone="overlay"
				radius="xl"
				blur="md"
				padding="sm"
				className="absolute left-3 top-3 flex max-w-[calc(100%-1.5rem)] flex-wrap items-center gap-3"
			>
				<Button tone="overlay" onClick={onClose}>
					Back to globe
				</Button>
				<div>
					<div className={uiTokens.type.title}>
						{moved ? `Near ${place.name}` : place.name}
					</div>
					{acrossKm === null ? null : (
						<div className={`${uiTokens.type.valueSm} opacity-70`}>
							{formatDistance(acrossKm, unitSystem, {
								over100Digits: 0,
								under100Digits: 0,
							})}{" "}
							across
						</div>
					)}
				</div>
			</Surface>
			{acrossKm === null ? null : (
				<Surface
					tone="overlay"
					radius="xl"
					blur="md"
					padding="sm"
					className="absolute bottom-3 right-3 grid grid-cols-3 gap-1"
				>
					{TRAVEL.points.map((toward) => (
						<Button
							key={toward}
							tone="overlay"
							className={COMPASS_CELL[toward]}
							disabled={progress !== null}
							onClick={() => go(toward)}
							aria-label={`Go ${toward}`}
						>
							{toward[0]}
						</Button>
					))}
				</Surface>
			)}
			{acrossKm === null || progress !== null ? null : (
				<Surface
					tone="overlaySubtle"
					padding="sm"
					className={`pointer-events-none absolute bottom-3 left-3 max-w-[60%] ${uiTokens.type.valueSm}`}
				>
					Drag to move, right-drag or two fingers to turn, scroll or pinch to
					zoom
				</Surface>
			)}
			{progress === null && !error ? null : (
				<Surface
					tone="panel"
					radius="xl"
					shadow="md"
					padding="md"
					className="absolute left-1/2 top-1/2 w-64 -translate-x-1/2 -translate-y-1/2"
				>
					{error ? (
						<p role="alert" className={uiTokens.text.primary}>
							This terrain could not be made. {error}
						</p>
					) : (
						<ProgressBar
							label="Shaping the ground"
							percent={100 * (progress ?? 0)}
						/>
					)}
				</Surface>
			)}
		</section>
	)
}

export default LocalTerrainView
