import React, { useState } from "react"
import type { BuildingZone, PanelSection, ResourceAmount } from "@/model/starreach/panels/types"
import { CELLS } from "@/model/starreach/panels/cells"
import { uiStarreach } from "@/ui/components/tokens"
import { EmptyState } from "@/ui/components/primitives/EmptyState"
import { Icon } from "@/ui/starreach/icons/Icon"
import { ICONS } from "@/ui/starreach/icons/paths"
import { Segmented } from "@/ui/starreach/kit/Segmented"
import { PanelTable, Value } from "@/ui/starreach/panels/DataPanel"
import type { AmountsProps, ColonySidebarProps, ResourceIconProps, StratumProps, ColonyTab, DistrictsProps, PairsProps, StrataProps, ZonesProps } from "@/ui/starreach/system-view/types"

const TABS: ReadonlyArray<{ value: ColonyTab; label: string }> = [
	{ value: "Summary", label: "Summary" },
	{ value: "Population", label: "Population" },
]
const STAT_BAR = "Planet status"

const isPairs = (section: PanelSection) => section.columns.every((column) => column === "")

const Pairs: React.FC<PairsProps> = ({ section, source, className }) => (
	<div className={className}>
		{section.rows.map(({ cells }) => (
			<div key={cells[0]!.text}>
				<span>{cells[0]!.text}</span>
				<b>
					<Value cell={cells[1]!} source={source} />
				</b>
			</div>
		))}
	</div>
)

const ZONE_NOTE: Record<BuildingZone["status"], string> = { zoned: "", queued: "zoning", open: "unzoned", locked: "locked" }

const Zones: React.FC<ZonesProps> = ({ zones }) => (
	<div className="sr-zones">
		{zones.map((zone) => (
			<div key={zone.slot} className="sr-zone" data-status={zone.status}>
				<div className="sr-zone-head">
					<b>{zone.zone}</b>
					<span>
						{ZONE_NOTE[zone.status]}
						{zone.status === "queued" ? ` · ${zone.days}d` : ""}
					</span>
				</div>
				{zone.tiles.length > 0 && (
					<div className="sr-zone-tiles">
						{zone.tiles.map((tile, index) => (
							<div key={index} className="sr-building-tile" data-status={tile.status} title={tile.status === "queued" ? `${tile.name}: ${tile.days} days left` : tile.name}>
								{tile.status === "empty" ? "" : tile.name}
								{tile.status === "queued" && <small>{tile.days}d</small>}
							</div>
						))}
					</div>
				)}
			</div>
		))}
	</div>
)

const Districts: React.FC<DistrictsProps> = ({ cards }) => (
	<div className="sr-district-cards">
		{cards.map((card) => (
			<div key={card.title} className="sr-district-card">
				<div className="sr-district-head">
					<div>
						<b>{card.title}</b>
						<span>{card.name}</span>
					</div>
					<em>
						{card.built}/{card.max}
					</em>
				</div>
				<div className="sr-district-squares">
					{[...Array(Math.max(card.max, card.built + card.queued)).keys()].map((index) => (
						<i key={index} data-status={index < card.built ? "built" : index < card.built + card.queued ? "queued" : "free"} />
					))}
				</div>
				<Zones zones={card.zones} />
			</div>
		))}
	</div>
)

const ResourceIcon: React.FC<ResourceIconProps> = ({ resource }) => {
	const icon = ICONS.forResource(resource)
	return icon === null ? <span>{CELLS.resource(resource).slice(0, 2)}</span> : <Icon id={icon} label={CELLS.resource(resource)} className={uiStarreach.icon.sizeSm} />
}

const Amounts: React.FC<AmountsProps> = ({ amounts }) => (
	<span className="sr-amounts">
		{amounts.map((entry: ResourceAmount) => (
			<span key={entry.resource} className={entry.amount < 0 ? uiStarreach.net.bad : uiStarreach.net.good}>
				<ResourceIcon resource={entry.resource} />
				{CELLS.signed(entry.amount)}
			</span>
		))}
	</span>
)

const Stratum: React.FC<StratumProps> = ({ stratum }) => (
	<div className="sr-stratum">
		<div className="sr-stratum-head">
			<svg viewBox="0 0 12 12" aria-hidden="true">
				<path d="M6 1 L11 11 H1 Z" fill="none" stroke={uiStarreach.stratumTone[stratum.name]} strokeWidth="1.6" strokeLinejoin="round" />
			</svg>
			<b>{stratum.name}</b>
			<span>
				{CELLS.number(stratum.filled)} / {CELLS.number(stratum.capacity)}
			</span>
		</div>
		<div className="sr-job-tiles">
			{stratum.jobs.map((job) => (
				<div key={job.name} className="sr-job-tile" title={`${job.name}: ${CELLS.number(job.filled)} / ${CELLS.number(job.capacity)}`}>
					{ICONS.forJob(job.icon) === null ? (
						<span className="sr-job-initials">{job.name.slice(0, 2)}</span>
					) : (
						<Icon id={ICONS.forJob(job.icon)!} label={job.name} className={uiStarreach.icon.sizeMd} />
					)}
					<b>{CELLS.number(job.filled)}</b>
					<i style={{ width: `${job.capacity > 0 ? (100 * job.filled) / job.capacity : 0}%` }} />
				</div>
			))}
		</div>
		{(stratum.upkeep.length > 0 || stratum.output.length > 0) && (
			<div className="sr-stratum-flows">
				<Amounts amounts={stratum.upkeep} />
				<span className="sr-stratum-arrow">→</span>
				<Amounts amounts={stratum.output} />
			</div>
		)}
	</div>
)

const Strata: React.FC<StrataProps> = ({ strata }) => (
	<div className="sr-strata">
		{strata.map((stratum) => (
			<Stratum key={stratum.name} stratum={stratum} />
		))}
	</div>
)

export const ColonySidebar: React.FC<ColonySidebarProps> = ({ view, source }) => {
	const [tab, setTab] = useState<ColonyTab>("Summary")
	if (view === null) return <EmptyState message="Loading" />
	const shown = view.sections.filter((section) => section.tab === tab && (section.rows.length > 0 || (section.districtCards?.length ?? 0) > 0 || (section.strata?.length ?? 0) > 0))
	return (
		<div className="sr-colony-sheet">
			<Segmented options={TABS} value={tab} onChange={setTab} />
			{shown.map((section) =>
				section.heading === STAT_BAR ? (
					<Pairs key={section.heading} section={section} source={source} className="sr-colony-stats" />
				) : (
					<section key={section.heading}>
						<h5>{section.heading}</h5>
						{section.strata !== undefined ? (
							<Strata strata={section.strata} />
						) : section.districtCards !== undefined ? (
							<Districts cards={section.districtCards} />
						) : isPairs(section) ? (
							<Pairs section={section} source={source} className="sr-colony-fields" />
						) : (
							<PanelTable section={section} source={source} />
						)}
					</section>
				),
			)}
		</div>
	)
}
