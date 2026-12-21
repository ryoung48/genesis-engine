import { mdiFlaskOutline, mdiShieldSwordOutline, mdiBankOutline } from "@mdi/js"
import { ReportIcon } from "./ReportIcon"
import { TEXT } from "@/model/shared/text"
import { FloatingTooltip } from "@/ui/components/composites/FloatingTooltip"
import { CELLS } from "@/model/starreach/panels/cells"
import { HoverCard } from "@/ui/starreach/kit/HoverCard"
import { modifier } from "./traits"
import type { LeaderNameProps } from "./types"

const classes = {
	commander: { path: mdiShieldSwordOutline, color: "text-orange-300" },
	official: { path: mdiBankOutline, color: "text-amber-200" },
	scientist: { path: mdiFlaskOutline, color: "text-sky-300" },
}

export function LeaderName({ leader }: LeaderNameProps) {
	return (
		<HoverCard
			label={leader.name}
			hint="Click the leader’s name to pin"
			heading={
				<>
					<strong className="text-sm text-white">{leader.name}</strong>
					<p className="text-cyan-200">{leader.isHeir ? "Heir · " : ""}{TEXT.capitalize(leader.role)} · Level {leader.level} · {CELLS.number(leader.xp)} XP</p>
				</>
			}
			trigger={(props) => (
				<button type="button" {...props}
					className="inline-flex items-center gap-1 cursor-pointer text-left text-cyan-200 underline decoration-dotted underline-offset-4 hover:text-white">
					<ReportIcon {...classes[leader.role]} />
					<span className="sr-only">{leader.role} </span>{leader.name}{leader.isHeir && <span className="ml-1 text-[0.75em] text-amber-200 no-underline">(heir)</span>}
				</button>
			)}
		>
			{(card) => (
				<>
					<dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 border-y border-slate-700 py-2 [&_dd]:text-right [&_dt]:text-slate-400">
						<dt>Age</dt><dd>{leader.age} years</dd>
						{leader.ethic && <><dt>Ethic</dt><dd>{leader.ethic}</dd></>}
						<dt>Assignment</dt><dd className="capitalize">{leader.assignment}</dd>
					</dl>
					<strong>Traits</strong>
					<div className="flex flex-wrap gap-1.5">
						{!leader.traits.length && "None"}
						{leader.traits.map((trait) => (
							<FloatingTooltip beside={card} key={trait.name} content={
								<div className="flex w-56 max-w-[80vw] flex-col gap-1 text-xs text-slate-700">
									<strong>{trait.name}</strong>
									<span className="capitalize">{trait.tier} · Rank {trait.rank}</span>
									{trait.effects.map((effect, index) => (
										<span key={index}>{effect.scope} · {modifier([effect.key, effect.value]).text}{!effect.active && " (condition unmet)"}</span>
									))}
									{!trait.effects.length && "No direct modifiers for this class"}
								</div>
							}>
								<button type="button" className="cursor-help rounded-md bg-slate-800 px-2 py-1 text-sky-200 hover:bg-slate-700">{trait.name}</button>
							</FloatingTooltip>
						))}
					</div>
				</>
			)}
		</HoverCard>
	)
}
