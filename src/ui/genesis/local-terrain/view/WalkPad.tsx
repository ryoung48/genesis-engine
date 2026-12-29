import type React from "react"
import { Button } from "@/ui/components/primitives/Button"
import { Surface } from "@/ui/components/primitives/Surface"
import type { WalkWay } from "@/ui/genesis/local-terrain/scene/walk/types"
import type { WalkPadProps } from "@/ui/genesis/local-terrain/view/types"

const WAYS: { way: WalkWay; sign: string; label: string; cell: string }[] = [
	{
		way: "ahead",
		sign: "↑",
		label: "Walk ahead",
		cell: "col-start-2 row-start-1",
	},
	{
		way: "left",
		sign: "←",
		label: "Walk left",
		cell: "col-start-1 row-start-2",
	},
	{
		way: "back",
		sign: "↓",
		label: "Walk back",
		cell: "col-start-2 row-start-2",
	},
	{
		way: "right",
		sign: "→",
		label: "Walk right",
		cell: "col-start-3 row-start-2",
	},
]

export const WalkPad: React.FC<WalkPadProps> = ({ hold }) => (
	<Surface
		tone="overlay"
		radius="xl"
		blur="md"
		padding="sm"
		className="absolute bottom-3 right-3 grid grid-cols-3 gap-1"
	>
		{WAYS.map(({ way, sign, label, cell }) => {
			const release = () => hold({ way, on: false })
			return (
				<Button
					key={way}
					tone="overlay"
					size="md"
					className={`${cell} touch-none select-none`}
					aria-label={label}
					onPointerDown={(event) => {
						event.currentTarget.setPointerCapture(event.pointerId)
						hold({ way, on: true })
					}}
					onPointerUp={release}
					onPointerCancel={release}
					onContextMenu={(event) => event.preventDefault()}
				>
					{sign}
				</Button>
			)
		})}
	</Surface>
)
