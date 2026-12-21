import React, { useEffect, useState } from "react"
import type {
	DiscoveryPage,
	DiscoveryRow,
	LogPage,
} from "@/model/starreach/history/log/types"
import type {
	MapSnapshot,
	StarreachRequest,
} from "@/model/starreach/worker-protocol/types"
import { EmptyState } from "@/ui/components/primitives/EmptyState"
import { uiStarreach } from "@/ui/components/tokens"
import { FORMAT } from "@/ui/starreach/format"
import { Icon } from "@/ui/starreach/icons/Icon"
import { ActionButton } from "@/ui/starreach/kit/ActionButton"
import { Table } from "@/ui/starreach/kit/Table"

interface EventLogPanelProps {
	map: MapSnapshot
	page: DiscoveryPage | null
	viewer: number
	day: number
	send: (request: StarreachRequest) => void
}

export const EventLogPanel: React.FC<EventLogPanelProps> = ({
	map,
	page: response,
	viewer,
	day,
	send,
}) => {
	const page = response?.viewer === viewer ? response : null
	const [jobs, setJobs] = useState(true)
	const [befores, setBefores] = useState<number[]>([])
	const before =
		befores.length === 0
			? Number.MAX_SAFE_INTEGER
			: befores[befores.length - 1]!
	// biome-ignore lint/correctness/useExhaustiveDependencies: the worker owns the clock and viewpoint, so both invalidate the response.
	useEffect(() => {
		send({ type: "event-log-request", before })
	}, [send, before, day, viewer])
	const oldest = page?.entries.length
		? page.entries[page.entries.length - 1]!.day
		: 0
	return (
		<div>
			<div className={uiStarreach.dock.toolbar}>
				<ActionButton selected={jobs} onClick={() => setJobs(true)}>
					Discoveries ({page?.discoveryRows.length ?? 0})
				</ActionButton>
				<ActionButton selected={!jobs} onClick={() => setJobs(false)}>
					Event log ({page?.total ?? 0})
				</ActionButton>
			</div>
			{jobs ? (
				page === null ? (
					<EmptyState message="Loading" />
				) : (
					<Table<DiscoveryRow>
						columns={[
							{
								id: "where",
								header: "Discovery",
								cell: (row) => (
									<>
										<div className={uiStarreach.dock.toolbar}>
											<Icon id={row.kind} />
											{row.location}
										</div>
										<div className={uiStarreach.dock.note}>
											{FORMAT.empireName({ map, empire: row.empire })}
										</div>
										{row.rewards.length > 0 && (
											<details>
												<summary>Rewards ({row.rewards.length})</summary>
												{row.rewards.map((line) => (
													<div key={line}>{line}</div>
												))}
											</details>
										)}
									</>
								),
							},
							{
								id: "stage",
								header: "Difficulty",
								cell: (row) => (
									<>
										{row.kind === "anomaly" ? "Anomaly" : "Dig"} &middot;{" "}
										{row.level}
										{row.kind === "archaeology" && (
											<div>
												Chapter {row.chapter}/{row.stages} &middot; {row.clues}{" "}
												clues
											</div>
										)}
									</>
								),
							},
							{
								id: "progress",
								header: "Progress",
								cell: (row) => (
									<>
										{row.status} {row.percent}%<div>{row.scientist}</div>
										<div className={uiStarreach.dock.note}>
											{row.days} workdays
											{row.remaining >= 0 && (
												<>
													{" "}
													&middot; {row.remaining}d to{" "}
													{row.kind === "anomaly" ? "completion" : "next roll"}
												</>
											)}
										</div>
									</>
								),
							},
						]}
						rows={page.discoveryRows}
						rowKey={(row) => String(row.id)}
						empty="No active discoveries. Completed discoveries appear in the event log."
					/>
				)
			) : (
				<>
					<div className={uiStarreach.dock.toolbar}>
						<ActionButton
							disabled={befores.length === 0}
							onClick={() => setBefores(befores.slice(0, -1))}
						>
							Newer
						</ActionButton>
						<ActionButton
							disabled={!page?.more}
							onClick={() => setBefores([...befores, oldest])}
						>
							Older
						</ActionButton>
					</div>
					{page === null ? (
						<EmptyState message="Loading" />
					) : (
						<Table<LogPage["entries"][number]>
							columns={[
								{
									id: "day",
									header: "Date",
									cell: (row) => FORMAT.day(row.day),
								},
								{
									id: "text",
									header: "Event",
									cell: (row) => FORMAT.logLine({ map, entry: row }),
								},
							]}
							rows={page.entries}
							rowKey={(row) =>
								`${row.day}-${row.kind}-${row.empire}-${row.other}-${row.ref}-${row.detail}`
							}
							empty="Nothing has happened yet"
						/>
					)}
				</>
			)}
		</div>
	)
}
