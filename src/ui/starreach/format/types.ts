import type { LogEntry } from "@/model/starreach/history/log/types"
import type { ExplainLine } from "@/model/starreach/modifiers/types"
import type { MapSnapshot } from "@/model/starreach/worker-protocol/types"

export type ColorParams = {
	map: MapSnapshot
	empire: number
}

export type LogLineParams = {
	map: MapSnapshot
	entry: LogEntry
}

export type ExplainLineParams = {
	line: ExplainLine
}

export type WarNameParams = {
	map: MapSnapshot
	war: { attacker: number; defender: number; start: number }
}

export type NameParams = {
	map: MapSnapshot
	empire: number
}

export type NetTone = "good" | "bad" | "flat"

export type NetToneParams = {
	value: number
}

export type FleetTitleParams = {
	role: import("@/model/starreach/fleets/types").FleetRole
	title: string | null
}
