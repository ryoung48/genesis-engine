import { TEXT } from "@/model/shared/text"
import { CELLS } from "@/model/starreach/panels/cells"
import { FORMAT } from "@/ui/starreach/format"
import { HoverCard } from "@/ui/starreach/kit/HoverCard"
import type { FleetCardProps, ShipGroupCardProps, StationCardProps } from "./types"
import { UnitSheet } from "./UnitSheet"

const heading = "text-sm capitalize text-white"

export function ShipGroupCard({ group, trigger }: ShipGroupCardProps) {
	const { name } = group
	return (
		<HoverCard label={name} hint="Click the ship class to pin" trigger={trigger} heading={
			<>
				<strong className={heading}>{name}</strong>
				<p className="text-cyan-200">{group.count} {group.count === 1 ? "ship" : "ships"}</p>
			</>
		}>
			{(card) => <UnitSheet card={card} condition={group.condition} stats={group.stats} sections={group.parts.length ? [{ heading: "Components", parts: group.parts }] : []} />}
		</HoverCard>
	)
}

export function FleetCard({ fleet, owner, trigger }: FleetCardProps) {
	const name = FORMAT.fleetTitle(fleet) + " #" + fleet.id
	const { details } = fleet
	return (
		<HoverCard label={name} hint="Click the fleet for details" trigger={trigger} heading={
			<>
				<strong className={heading}>{name}</strong>
				<p className="text-cyan-200">
					{owner} · {fleet.ships} {fleet.ships === 1 ? "ship" : "ships"}
					{fleet.power > 0 && " · " + CELLS.number(fleet.power) + " power"}
				</p>
			</>
		}>
			{() => details ? (
				<ul className="flex flex-col gap-1 border-y border-slate-700 py-2 capitalize">
					{details.groups.map((group) => <li key={group.key}>{group.count} × {group.name}</li>)}
				</ul>
			) : <span>Limited intelligence on foreign fleet.</span>}
		</HoverCard>
	)
}

export function StationCard({ station, owner, place, trigger }: StationCardProps) {
	const name = TEXT.words(station.kind)
	const { details } = station
	return (
		<HoverCard label={name} hint={station.empire < 0 ? "" : "Hover a module or weapon for its statistics"} trigger={trigger} heading={
			<>
				<strong className={heading}>{name}</strong>
				<p className="text-cyan-200">{station.empire < 0 ? place : owner + " · " + place}</p>
			</>
		}>
			{(card) => details ? <UnitSheet card={card} {...details} /> : <span>Limited intelligence on foreign station.</span>}
		</HoverCard>
	)
}
