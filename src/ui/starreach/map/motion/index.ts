import { TRAFFIC } from "@/model/starreach/views/traffic"
import type {
	PaceParams,
	Placement,
	PowerParams,
	TrackPlaceParams,
} from "@/ui/starreach/map/motion/types"

const POWER_SCALE = 100
const SIZE_BASE = 10
const SIZE_LOG_FACTOR = 5

function markerPx({ power, min, max }: PowerParams): number {
	return Math.min(
		max,
		Math.max(
			min,
			SIZE_BASE + SIZE_LOG_FACTOR * Math.log10(1 + power / POWER_SCALE),
		),
	)
}

function powerStars(power: number): string {
	return power > 0 ? "★".repeat(power >= 10000 ? 3 : power >= 1000 ? 2 : 1) : ""
}

function elapsedDays({ daysPerSecond, elapsedMs }: PaceParams): number {
	return Math.min(1, (daysPerSecond * elapsedMs) / 1000)
}

function count({ tracks }: Pick<TrackPlaceParams, "tracks">): number {
	return tracks.length / TRAFFIC.TRACK_STRIDE
}

function place({
	tracks,
	index,
	positions,
	elapsedDays: days,
}: TrackPlaceParams): Placement {
	const at = index * TRAFFIC.TRACK_STRIDE
	const from = tracks[at]!
	const to = tracks[at + 1]!
	const fx = positions[2 * from]!
	const fy = positions[2 * from + 1]!
	const base = {
		empire: tracks[at + 4]!,
		power: tracks[at + 5]!,
		role: TRAFFIC.roles[tracks[at + 6]!]!,
		id: tracks[at + 7]!,
		ships: tracks[at + 8]!,
		workPercent: tracks[at + 9]!,
		to,
		system: from,
	}
	if (to < 0) return { x: fx, y: fy, angle: 0, moving: false, ...base }
	const tx = positions[2 * to]!
	const ty = positions[2 * to + 1]!
	const progress = Math.min(1, tracks[at + 2]! + tracks[at + 3]! * days)
	return {
		x: fx + (tx - fx) * progress,
		y: fy + (ty - fy) * progress,
		angle: Math.atan2(ty - fy, tx - fx),
		moving: true,
		...base,
	}
}

export const FLEET_MOTION = { powerStars, markerPx, elapsedDays, count, place }
