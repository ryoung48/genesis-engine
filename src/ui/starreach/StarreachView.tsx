import "./observer.css"
import { ActionButton } from "@/ui/starreach/kit/ActionButton"
import React, { useMemo, useState } from "react"
import type { MapMode } from "@/model/starreach/views/types"
import { uiStarreach } from "@/ui/components/tokens"
import { cx } from "@/ui/components/lib"
import { EMPIRES } from "@/ui/starreach/empires"
import { MapLegend } from "@/ui/starreach/map/MapLegend"
import { MapModeBar } from "@/ui/starreach/map/MapModeBar"
import { StarreachMap } from "@/ui/starreach/map/StarreachMap"
import { useSpeedKeys } from "@/ui/starreach/observer/useSpeedKeys"
import { useObserver } from "@/ui/starreach/observer/useObserver"
import { Dock } from "@/ui/starreach/panels/Dock"
import { EmpireList } from "@/ui/starreach/panels/EmpireList"
import { Outliner } from "@/ui/starreach/panels/Outliner"
import { TopBar } from "@/ui/starreach/panels/TopBar"
import { StartScreen } from "@/ui/starreach/start/StartScreen"
import type { ExplainSource } from "@/ui/starreach/types"
import { useStarreachSim } from "@/ui/starreach/useStarreachSim"

export const StarreachView: React.FC = () => {
	const sim = useStarreachSim()
	const { map, snapshot, send } = sim
	if (!map || !snapshot) {
		return (
			<StartScreen
				starting={sim.phase === "starting"}
				error={sim.error}
				onStart={sim.start}
			/>
		)
	}
	return <ObserverView sim={sim} map={map} snapshot={snapshot} send={send} />
}

type ObserverViewProps = {
	sim: ReturnType<typeof useStarreachSim>
	map: NonNullable<ReturnType<typeof useStarreachSim>["map"]>
	snapshot: NonNullable<ReturnType<typeof useStarreachSim>["snapshot"]>
	send: ReturnType<typeof useStarreachSim>["send"]
}

const ObserverView: React.FC<ObserverViewProps> = ({
	sim,
	map: initialMap,
	snapshot,
	send,
}) => {
	const { identity } = snapshot
	const map = useMemo(
		() => ({
			...initialMap,
			empireNames: identity.names,
			empireColors: identity.colors,
			homes: identity.homes,
			empireListed: identity.listed,
			empireFleetNames: identity.fleetNames,
		}),
		[initialMap, identity.names.length],
	)
	const observer = useObserver({ map, send })
	useSpeedKeys({
		paused: snapshot.paused,
		onSpeed: sim.setSpeed,
		onPaused: sim.setPaused,
	})
	const [drawer, setDrawer] = useState<"overview" | "empires" | null>(null)
	const [mode, setMode] = useState<MapMode>(snapshot.mapView.mode)
	const chooseMode = React.useCallback(
		(next: MapMode) => {
			setMode(next)
			send({ type: "set-map-mode", mode: next })
		},
		[send],
	)
	const mapInput = useMemo(
		() => ({
			mapView: snapshot.mapView,
			systemOwner: snapshot.systemOwner,
			surveyed: snapshot.surveyed,
			badges: snapshot.badges,
		}),
		[
			snapshot.mapView,
			snapshot.systemOwner,
			snapshot.surveyed,
			snapshot.badges,
		],
	)
	const monthKey = snapshot.date.year * 12 + snapshot.date.month
	React.useEffect(() => {
		send({ type: "score-request" })
	}, [send, monthKey])
	const empires = useMemo(
		() => EMPIRES.ranked({ map, score: sim.replies.score?.score ?? null }),
		[map, sim.replies.score],
	)
	const source = useMemo<ExplainSource>(
		() => ({
			answer: sim.replies.explain?.answer ?? null,
			ask: (request) => send({ type: "explain", request }),
		}),
		[sim.replies.explain, send],
	)
	return (
		<div
			className={cx(uiStarreach.page, "sr-observer")}
			data-fogged={observer.fogged}
			data-system={observer.dock === "system" && observer.system >= 0}
			data-drawer={drawer}
			data-panel={observer.dock !== null}
		>
			<nav className="sr-tools">
				{observer.fogged && (
					<ActionButton
						selected={drawer === "overview"}
						onClick={() => setDrawer(drawer === "overview" ? null : "overview")}
					>
						Outliner
					</ActionButton>
				)}
				<ActionButton
					selected={drawer === "empires"}
					onClick={() => setDrawer(drawer === "empires" ? null : "empires")}
				>
					Empires & panels
				</ActionButton>
			</nav>
			<StarreachMap
				map={map}
				view={mapInput}
				pace={{ speedIndex: snapshot.speedIndex, paused: snapshot.paused }}
				focus={observer.focus}
				subscribe={sim.subscribe}
				onPick={(system) => {
					observer.selectSystem(system)
					setDrawer(null)
				}}
			/>
			<MapLegend map={map} mapView={snapshot.mapView} />
			<MapModeBar mode={mode} hasViewer={observer.fogged} onMode={chooseMode} />
			<TopBar
				date={snapshot.date}
				speedIndex={snapshot.speedIndex}
				paused={snapshot.paused}
				summary={sim.summary}
				fogged={observer.fogged}
				jump={sim.jump}
				source={source}
				onSpeed={sim.setSpeed}
				onPaused={sim.setPaused}
				onFog={(fogged) => {
					observer.setFog(fogged)
					if (observer.dock !== "empire") setDrawer(null)
					if (!fogged && (mode === "wars" || mode === "diplomacy")) chooseMode("ownership")
				}}
			/>
			<div
				className={cx(uiStarreach.column, uiStarreach.columnLeft, "sr-left")}
			>
				{observer.viewer !== null && (
					<Outliner
						viewerName={map.empireNames[observer.viewer] ?? "Outliner"}
						outliner={sim.outliner}
						selectedRow={observer.selectedRow}
						onSelect={(params) => {
							observer.selectRow(params)
							setDrawer("empires")
						}}
					/>
				)}
			</div>
			<div
				className={cx(uiStarreach.column, uiStarreach.columnRight, "sr-right")}
			>
				<EmpireList
					rows={empires}
					selected={observer.dock === "empire" ? observer.empire : observer.viewer ?? -1}
					onSelect={observer.selectEmpire}
				/>
				<Dock
					map={map}
					snapshot={snapshot}
					observer={{
						...observer,
						closeDock: () => {
							if (observer.dock === "system") setDrawer(null)
							observer.closeDock()
						},
					}}
					replies={sim.replies}
					source={source}
					send={send}
				/>
			</div>
		</div>
	)
}
