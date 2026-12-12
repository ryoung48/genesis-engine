import React from "react"
import { RadioGroup } from "@/ui/components/primitives/RadioGroup"
import type { DataVariant } from "@/ui/genesis/shared/data-variant"

const DATA_VARIANT_LABELS: Record<DataVariant, string> = {
	generated: "Model",
	observed: "Observed",
	diff: "Diff",
}

interface GeographySectionProps {
	availableVariants: DataVariant[]
	dataVariant: DataVariant
	setDataVariant: (v: DataVariant) => void
}

export const GeographySection: React.FC<GeographySectionProps> = ({
	availableVariants,
	dataVariant,
	setDataVariant,
}) => (
	<RadioGroup
		label="Data source"
		orientation="horizontal"
		options={availableVariants.map((value) => ({
			value,
			label: DATA_VARIANT_LABELS[value],
		}))}
		value={dataVariant}
		onChange={setDataVariant}
	/>
)
