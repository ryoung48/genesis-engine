import { useEffect, useMemo, useState } from "react"
import { DISTRIBUTION_RECORD } from "@/model/history/distribution/record"
import { DATE } from "@/model/history/earth/date"
import { HISTORY } from "@/model/history/record"
import { PROCEDURAL_RECORD } from "@/model/history/record/procedural"
import { STATE_CLOCK } from "@/model/history/sim/engine/state/clock"
import { SIM_RECORD } from "@/model/history/sim/record"
import { RELIGION } from "@/model/history/sim/religion"
import { FRAME } from "@/model/history/world-frame"
import type { PartitionRow } from "@/model/history/world-frame/types"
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
	distributionStateRef,
	distributionBatchesRef,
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
		const distribution = world.params.historyPipeline === "distribution"
		const next = distribution
			? distributionStateRef.current
			: SIM_RECORD.buildProceduralState({
					world,
					startTimeMs: engineStartTimeMs,
				})
		if (!next) return null
		if (distribution)
			PROCEDURAL_RECORD.attachNames({ record: next.record, world })
		return {
			state: next,
			translator: distribution
				? null
				: SIM_RECORD.createTranslator({ state: next, world }),
			progress: { journalVersion: -1 },
		}
	}, [isProcedural, world, distributionStateRef, engineStartTimeMs])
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
		if (
			transactions.length === 0 &&
			distributionBatchesRef.current.length === 0
		)
			return
		const previousMax = sessionState.record.maxTimeMs
		if (translator) SIM_RECORD.consumeJournal({ translator, transactions })
		else {
			for (const batch of distributionBatchesRef.current)
				DISTRIBUTION_RECORD.consumeBatch({ state: sessionState, batch })
			distributionBatchesRef.current = []
		}
		setSelectedTimeMs((time) =>
			time >= previousMax ? sessionState.record.maxTimeMs : time,
		)
		setRecordVersion((version) => version + 1)
	}, [session, journalTransactionsRef, journalVersion, distributionBatchesRef])

	const [selectedTimeMs, setSelectedTimeMs] = useState(startTimeMs)
	useEffect(() => {
		if (state) setSelectedTimeMs(state.record.minTimeMs)
	}, [state])

	// biome-ignore lint/correctness/useExhaustiveDependencies: recordVersion signals in-place record appends that frameAt cannot observe.
	const query = useMemo(() => {
		if (!state) return null
		const frame = HISTORY.frameAt({ state, timeMs: selectedTimeMs })
		return { frame, renderInputs: FRAME.toRenderInputs({ frame }) }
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
