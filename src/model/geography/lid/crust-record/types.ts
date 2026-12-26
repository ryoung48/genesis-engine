import type { LaySedimentParams } from "@/model/geography/lid/sediment/types"

export interface RecordLidCrustParams extends LaySedimentParams {
	cratonFlags: number
	cratonExhumKm: number
	lavaMyr: number
	lavaKm: number
}
