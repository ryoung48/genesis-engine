import type { HistoryState } from "@/model/history/record/types"
import type {
	PlayAction,
	PlayRealm,
	PlayView,
} from "@/model/history/sim/engine/play/types"
import type { PersonKey } from "@/model/people/query/types"
import type { SerializedGenesisWorld } from "@/model/worker-protocol/types"

export interface PlayInput {
	workerRef: React.MutableRefObject<Worker | null>
	world: SerializedGenesisWorld | null
	playing: boolean
	setPlaying: (playing: boolean) => void
}

export interface PlaySpeed {
	label: string
	delayMs: number
}

export interface PlaySession {
	// The panel is open, whether or not a realm has been picked.
	open: boolean
	view: PlayView | null
	timeMs: number
	speed: PlaySpeed
	playing: boolean
	enter: () => void
	leave: () => void
	select: (province: number) => void
	act: (action: PlayAction) => void
	toggleClock: () => void
	setSpeed: (speed: PlaySpeed) => void
}

export interface PlayNaming {
	realm: (province: number) => string
	ruler: (realm: PlayRealm) => string
}

export interface PlayPanelProps {
	session: PlaySession
	world: SerializedGenesisWorld
	state: HistoryState
	dateLabel: string
	familyTimeMs: number
	onOpenPerson: (key: PersonKey) => void
}
