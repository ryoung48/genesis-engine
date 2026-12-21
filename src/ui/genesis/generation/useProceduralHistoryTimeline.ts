import { useEffect, useMemo, useRef, useState } from "react"
import { DATE } from "@/model/history/earth/date"
import { HISTORY } from "@/model/history/record"
import type { HistoryState } from "@/model/history/record/types"
import { STATE_CLOCK } from "@/model/history/sim/engine/state/clock"
import { SIM_RECORD } from "@/model/history/sim/record"
import { RELIGION } from "@/model/history/sim/religion"
import { FRAME } from "@/model/history/world-frame"
import type {
	PartitionRow,
	WorldFrame,
} from "@/model/history/world-frame/types"
import { INGEST } from "@/model/people/cast/ingest"
import type { HistoryTimelineInput } from "@/ui/genesis/generation/types"
import { PEOPLE_CONTEXT } from "@/ui/genesis/shared/people-context"

function nameMap(rows: PartitionRow[]): Map<string, string> {
	return new Map(rows.map((row) => [row.key, row.name]))
}

function colorMap(rows: PartitionRow[]): Map<string, [number, number, number]> {
	return new Map(
		rows.map((row) => [
			row.key,
			[row.color[0] / 255, row.color[1] / 255, row.color[2] / 255] as [
				number,
				number,
				number,
			],
		]),
	)
}

export function useProceduralHistoryTimeline({
	world,
	religionMode,
	journalTransactionsRef,
	journalVersion,
}: HistoryTimelineInput) {
	const isProcedural =
		!!world && !world.isEarthImport && !!world.provinces && !!world.nations

	const startYear = world?.population?.startYear ?? 0
	const engineStartTimeMs = startYear * STATE_CLOCK.yearMs
	const startTimeMs =
		(startYear - DATE.earthHistoryStartYear) * STATE_CLOCK.yearMs

	const [recordVersion, setRecordVersion] = useState(0)
	const session = useMemo(() => {
		if (!isProcedural || !world) return null
		const next = SIM_RECORD.buildProceduralState({
			world,
			startTimeMs: engineStartTimeMs,
		})
		return {
			state: next,
			translator: SIM_RECORD.createTranslator({ state: next, world }),
			progress: { journalVersion: -1 },
		}
	}, [isProcedural, world, engineStartTimeMs])
	const state = session?.state ?? null
	// biome-ignore lint/correctness/useExhaustiveDependencies: recordVersion signals in-place record appends the cast must ingest.
	useEffect(() => {
		if (!session || !world) return
		INGEST.open({
			record: session.state.record,
			context: PEOPLE_CONTEXT.of({ world, state: session.state }),
		})
	}, [session, world, recordVersion])
	useEffect(() => {
		if (!session) return
		const { state: sessionState, translator, progress } = session
		if (progress.journalVersion === journalVersion) return
		progress.journalVersion = journalVersion
		const transactions = journalTransactionsRef.current
		if (transactions.length === 0) return
		const previousMax = sessionState.record.maxTimeMs
		SIM_RECORD.consumeJournal({ translator, transactions })
		setSelectedTimeMs((time) =>
			time >= previousMax ? sessionState.record.maxTimeMs : time,
		)
		setRecordVersion((version) => version + 1)
	}, [session, journalTransactionsRef, journalVersion])

	const [selectedTimeMs, setSelectedTimeMs] = useState(startTimeMs)
	useEffect(() => {
		if (state) setSelectedTimeMs(state.record.minTimeMs)
	}, [state])

	// Each step reuses every part of the previous frame that did not change, so memos and scene setters keyed on a part skip the step.
	const shown = useRef<{
		state: HistoryState
		query: {
			frame: WorldFrame
			renderInputs: ReturnType<typeof FRAME.toRenderInputs>
		}
	} | null>(null)
	// biome-ignore lint/correctness/useExhaustiveDependencies: recordVersion signals in-place record appends that frameAt cannot observe.
	const query = useMemo(() => {
		if (!state) return null
		const built = HISTORY.frameAt({ state, timeMs: selectedTimeMs })
		const previous = shown.current?.state === state ? shown.current.query : null
		const frame = previous
			? FRAME.stabilize({ previous: previous.frame, next: built })
			: built
		if (previous && frame === previous.frame) return previous
		shown.current = {
			state,
			query: { frame, renderInputs: FRAME.toRenderInputs({ frame }) },
		}
		return shown.current.query
	}, [state, selectedTimeMs, recordVersion])

	const cultureNameById = useMemo(
		() => (state ? nameMap(state.record.cultures) : null),
		[state],
	)
	const religionNameById = useMemo(
		() => (state ? nameMap(state.record.religions) : null),
		[state],
	)
	const cultureColorById = useMemo(
		() => (state ? colorMap(state.record.cultures) : null),
		[state],
	)
	const religionColorById = useMemo(() => {
		if (!state) return null
		if (religionMode !== "types" || !world?.religionTypes) {
			return colorMap(state.record.religions)
		}
		// Types submode: swap in each religion's type-family colour, keyed by
		// the same PartitionRow.key, so the renderer stays mode-agnostic.
		const types = world.religionTypes
		return new Map(
			state.record.religions.map((row) => {
				const typeIdx = types[row.id] ?? -1
				const color =
					typeIdx >= 0
						? (RELIGION.religionTypeColors[typeIdx] ??
							RELIGION.religionTypeColors[0])
						: ([row.color[0] / 255, row.color[1] / 255, row.color[2] / 255] as [
								number,
								number,
								number,
							])
				return [
					row.key,
					[color[0], color[1], color[2]] as [number, number, number],
				]
			}),
		)
	}, [state, religionMode, world?.religionTypes])

	return {
		state,
		recordVersion,
		selectedTimeMs,
		setSelectedTimeMs,
		query,
		nations: state?.record.nations ?? null,
		minTimeMs: state?.record.minTimeMs ?? startTimeMs,
		maxTimeMs: state?.record.maxTimeMs ?? startTimeMs,
		cultureColorById,
		religionColorById,
		cultureNameById,
		religionNameById,
	}
}
