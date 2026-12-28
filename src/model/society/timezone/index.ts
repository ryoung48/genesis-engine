import { VEC3 } from "@/model/shared/math/vec3"
import type { LonLat } from "@/model/shared/math/vec3/types"
import { TIMEZONE_ASSIGNMENT } from "@/model/society/timezone/assignment"
import { TIMEZONE_PALETTE } from "@/model/society/timezone/palette"
import type {
	RegionMinutesParams,
	RegionTimezoneParams,
} from "@/model/society/timezone/types"
import type { SerializedGenesisWorld } from "@/model/worker-protocol/types"

const MIN_LEADING_TECH_LEVEL = 5

function isAvailable(world: SerializedGenesisWorld | null): boolean {
	return (world?.params.targetTechLevel ?? 0) >= MIN_LEADING_TECH_LEVEL
}

function regionLonLat({ world, region }: RegionTimezoneParams): LonLat {
	return VEC3.lonLatDeg(VEC3.at({ xyz: world.mesh.r_xyz, cell: region }))
}

function regionMinutes({ world, region, lonDeg }: RegionMinutesParams): number {
	const province = world.provinces?.regionProvince[region] ?? -1
	const minutes =
		province >= 0
			? TIMEZONE_ASSIGNMENT.provinceMinutes(world)?.[province]
			: null
	return minutes ?? TIMEZONE_ASSIGNMENT.oceanMinutes(lonDeg)
}

function regionOffsetMinutes(params: RegionTimezoneParams): number {
	return regionMinutes({ ...params, lonDeg: regionLonLat(params).lonDeg })
}

function regionTimezoneLabel(params: RegionTimezoneParams): string {
	const minutes = regionOffsetMinutes(params)
	const abs = Math.abs(minutes)
	const rest = abs % 60
	return `UTC${minutes >= 0 ? "+" : "-"}${Math.floor(abs / 60)}${
		rest ? `:${String(rest).padStart(2, "0")}` : ""
	}`
}

function regionColor(params: RegionTimezoneParams): [number, number, number] {
	const { world, region } = params
	const { lonDeg, latDeg } = regionLonLat(params)
	return TIMEZONE_PALETTE.color({
		land: (world.provinces?.regionProvince[region] ?? -1) >= 0,
		minutes: regionMinutes({ world, region, lonDeg }),
		lonDeg,
		latDeg,
	})
}

export const TIMEZONE = {
	isAvailable,
	regionOffsetMinutes,
	regionTimezoneLabel,
	regionColor,
}
