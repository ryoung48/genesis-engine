import type { Surface } from "@/model/starreach/colonies/features/types"
import { Icon } from "@/ui/starreach/icons/Icon"
import { ICONS } from "@/ui/starreach/icons/paths"
import { planetTraits } from "./traits"
import "./reports.css"

export function PlanetTraits({ surface }: { surface: Surface }) {
	const sections = planetTraits(surface)
	if (!sections.length)
		return <p className="sr-no-traits">No recorded planetary features</p>
	return sections.map(({ label, rows }) => (
		<details className="sr-surface" key={label}>
			<summary>
				{label} ({rows.length})
			</summary>
			<div className="sr-traits">
				{(
					[
						"Drawback",
						"Mixed",
						"Benefit",
						"Other",
						"Blocker",
						"Deposit",
					] as const
				).map((tone) => {
					const group = rows.filter((row) => row.tone === tone)
					if (!group.length) return null
					const sign = tone === "Benefit" ? 1 : tone === "Mixed" ? 0 : -1
					return (
						<div key={tone} data-tone={tone}>
							{tone !== "Blocker" && tone !== "Deposit" && (
								<strong>
									{tone !== "Other" && (
										<Icon id={ICONS.forFeature({ sign })} className="size-4" />
									)}
									{tone}
									{group.length > 1 &&
									(tone === "Benefit" || tone === "Drawback")
										? "s"
										: ""}{" "}
									({group.length})
								</strong>
							)}
							{group.map((row, index) => (
								<div className="sr-trait" key={index}>
									<span>{row.name}</span>
									<div>
										{row.effects.map((effect, i) => (
											<div data-sign={Math.sign(effect.sign)} key={i}>
												{effect.text}
											</div>
										))}
									</div>
								</div>
							))}
						</div>
					)
				})}
			</div>
		</details>
	))
}
