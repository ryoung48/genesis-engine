import React, { useEffect } from "react"
import { TEXT } from "@/model/shared/text"
import type { SystemView } from "@/model/starreach/fog/types"
import type {
	MapSnapshot,
	StarreachRequest,
} from "@/model/starreach/worker-protocol/types"
import { EmptyState } from "@/ui/components/primitives/EmptyState"
import { uiStarreach } from "@/ui/components/tokens"
import { FORMAT } from "@/ui/starreach/format"
import { ActionButton } from "@/ui/starreach/kit/ActionButton"
import { Sky } from "@/ui/starreach/kit/Sky"
import { SystemDiagram } from "@/ui/starreach/system-view/SystemDiagram"

interface SystemPanelProps {
	onClose: () => void
	map: MapSnapshot
	system: number
	view: SystemView | null
	dayMs: number
	dayKey: number
	fogKey: string
	send: (request: StarreachRequest) => void
	renderColony: (colony: number) => React.ReactNode
	colony: number
}

export const SystemPanel: React.FC<SystemPanelProps> = ({
	map,
	system,
	view,
	dayMs,
	dayKey,
	fogKey,
	send,
	renderColony,
	colony,
	onClose,
}) => {
	useEffect(() => {
		send({ type: "system-request", system })
	}, [send, system, dayKey, fogKey])
	const current = view?.system === system ? view : null
	return (
		<div className="sr-system">
			<Sky />
			<div className="sr-system-head">
				<ActionButton onClick={onClose} title="Return to galaxy (Esc)">
					← Galaxy map
				</ActionButton>
				<h2>{map.systemNames[system]}</h2>
				<span>{TEXT.words(map.starClass[system]!)}</span>
				{current && !current.surveyed && current.bodies.length > 0 && (
					<span>
						{current.completed.length} / {current.bodies.length} surveyed
					</span>
				)}
				{current?.surveyed && (
					<span className={uiStarreach.dock.note}>
						{current.owner < 0
							? "Unclaimed"
							: FORMAT.empireName({ map, empire: current.owner })}
					</span>
				)}
			</div>
			{current && (current.surveyed || current.bodies.length > 0) ? (
				<SystemDiagram
					view={current}
					dayMs={dayMs}
					nameOf={(empire) => current.owners[empire] ?? FORMAT.empireName({ map, empire })}
					colorOf={(empire) => empire < 0 ? uiStarreach.map.textColor : FORMAT.empireColor({ map, empire })}
					renderColony={renderColony}
					focusColony={colony}
				/>
			) : (
				<EmptyState message={current ? "Not surveyed" : "Loading system…"} />
			)}
		</div>
	)
}
