import type { CrustRaster } from "@/model/geography/tectonics/crust/types"

export interface RecordLidCrustParams {
	crust: CrustRaster
	land: Uint8Array
	cratonFlags: number
	cratonExhumKm: number
	lavaMyr: number
	lavaKm: number
}
