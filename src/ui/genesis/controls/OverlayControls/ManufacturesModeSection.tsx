import type React from "react"
import { SwatchDropdown } from "./SwatchDropdown"
import type { ManufacturesModeSectionProps } from "./types"

export const ManufacturesModeSection: React.FC<
	ManufacturesModeSectionProps
> = ({ label, manufacturesView, setManufacturesView, options }) => (
	<SwatchDropdown
		label={label}
		options={options}
		value={manufacturesView}
		onChange={setManufacturesView}
	/>
)
