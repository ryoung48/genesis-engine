import { useEffect, useMemo, useState } from "react"
import { DATE } from "@/model/history/earth/date"
import { HISTORY } from "@/model/history/record"
import { PROCEDURAL_RECORD } from "@/model/history/record/procedural"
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
	record,
}: HistoryTimelineInput) {
	const isProcedural =
		!!world && !world.isEarthImport && !!world.provinces && !!world.nations

	const state = useMemo(
		() =>
			isProcedural && world && record
				? PROCEDURAL_RECORD.stateFromRecord({ world, record })
				: null,
		[isProcedural, world, record],
	)
	useEffect(() => {
		if (!state || !world) return
		INGEST.open({
			record: state.record,
			context: PEOPLE_CONTEXT.of({ world, state }),
		})
	}, [state, world])

	const startTimeMs = DATE.historyYearMs * (world?.population?.startYear ?? 0)
	const [selectedTimeMs, setSelectedTimeMs] = useState(startTimeMs)
	useEffect(() => {
		if (state) setSelectedTimeMs(state.record.maxTimeMs)
	}, [state])

	const query = useMemo(() => {
		if (!state) return null
		const frame = HISTORY.frameAt({ state, timeMs: selectedTimeMs })
		return { frame, renderInputs: FRAME.toRenderInputs({ frame }) }
	}, [state, selectedTimeMs])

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
