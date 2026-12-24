import type { SerializedGenesisWorld } from "@/model/worker-protocol/types"

export interface ProvinceEconomyDescribeParams {
	world: SerializedGenesisWorld | null
	province: number | null
	getProvinceName: (province: number) => string
	onSelectProvince: (province: number) => void
}

export interface ProvinceGoodsParams {
	world: SerializedGenesisWorld
	province: number
}
