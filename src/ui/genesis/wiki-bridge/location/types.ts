import type { SerializedGenesisWorld } from "@/model/worker-protocol/types"
import type { LocationDisplay } from "@/ui/genesis/shared/location-display/types"
import type { UnitSystem } from "@/ui/genesis/shared/ui-format"

export interface LocationNaming {
	getProvinceName: (province: number) => string
	getLocationName: (params: { location: number; province: number }) => string
}

export interface LocationNameParams extends LocationNaming {
	display: LocationDisplay
	location: number
}

export interface ProvincePlacesParams extends LocationNaming {
	display: LocationDisplay | null
	province: number | null
	onSelectLocation: (location: number) => void
}

export interface DescribeLocationParams extends LocationNaming {
	display: LocationDisplay | null
	world: SerializedGenesisWorld | null
	location: number | null
	backLabel: string
	unitSystem: UnitSystem
	getRiverName: (river: number) => string
	onBack: () => void
	onFocus: (target: { province: number; region: number }) => void
	onSelectProvince: (province: number) => void
	onSelectNation: (id: number) => void
	onSelectCulture: (id: number) => void
	onSelectReligion: (id: number) => void
}

export interface FollowersParams {
	rows: readonly {
		id: number
		name: string
		color: readonly [number, number, number]
	}[]
	id: number
	onSelect: (id: number) => void
}
