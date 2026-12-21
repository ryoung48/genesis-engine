import { VIEWS } from "@/model/starreach/views"
import type { BodyView, NativeView, SiteView } from "@/model/starreach/fog/types"
import React, { useMemo, useState } from "react"
import { TEXT } from "@/model/shared/text"
import { NAMES } from "@/model/starreach/names"
import { CELLS } from "@/model/starreach/panels/cells"
import { FleetSpeeds } from "./FleetSpeeds"
import { uiStarreach } from "@/ui/components/tokens"
import { FORMAT } from "@/ui/starreach/format"
import { Icon } from "@/ui/starreach/icons/Icon"
import { ICONS } from "@/ui/starreach/icons/paths"
import { ActionButton } from "@/ui/starreach/kit/ActionButton"
import type { LabelBox } from "@/ui/starreach/map/labels/types"
import { LeaderName } from "@/ui/starreach/reports/LeaderName"
import { PlanetTraits } from "@/ui/starreach/reports/PlanetTraits"
import { orbitalYields } from "@/ui/starreach/reports/traits"
import { DIAGRAM } from "@/ui/starreach/system-view/layout"
import { SYSTEM_ART } from "./art"
import { OrbitalModels } from "./OrbitalModels"
import { ORBITS } from "./orbits"
import { FleetCard, ShipGroupCard, StationCard } from "./UnitCards"
import type { SystemDiagramProps } from "./types"
import "./system.css"

const STATUS_NAMES: Record<string, string> = {
	settled: "Settled",
	"pre-ftl": "Native civilization",
	unsettled: "Habitable, unsettled",
	terraform: "Terraforming candidate",
	anomaly: "Anomaly",
	archaeology: "Archaeological site",
	"anomaly-done": "Finished anomaly",
	"archaeology-done": "Finished dig site",
}
const SITE_BADGES = [
	{ key: "anomaly", kind: "anomaly", finished: false },
	{ key: "archaeology", kind: "archaeology", finished: false },
	{ key: "anomaly-done", kind: "anomaly", finished: true },
	{ key: "archaeology-done", kind: "archaeology", finished: true },
] as const
const siteTitle = (site: SiteView) =>
	(site.finished ? "Finished " : "") + (site.kind === "anomaly" ? "anomaly" : "dig site") + " · level " + site.level +
	(site.stages > 1 ? " · chapter " + site.chapter + " of " + site.stages : "") + " · " + site.status
const statusOf = (body: BodyView) =>
	body.colony >= 0 ? "settled" : body.native ? "pre-ftl" : body.colonizable ? "unsettled" : null

const nativeLabel = (native: NativeView) =>
	native.kind === "pre-ftl" ? "Pre-FTL civilization" : "Pre-sapient species"

export const SystemDiagram: React.FC<SystemDiagramProps> = ({
	view,
	dayMs,
	nameOf,
	colorOf,
	renderColony,
	focusColony,
}) => {
	const diagram = useMemo(() => DIAGRAM.build({ view }), [view])
	const bodies = useMemo(
		() => (diagram.star ? [diagram.star, ...diagram.placed] : diagram.placed),
		[diagram],
	)
	const focused = view.bodies.find((body) => focusColony >= 0 && body.colony === focusColony)
	const [selected, select] = useState(
		(focused ?? view.bodies.find((body) => body.home))?.body,
	)
	const [roster, setRoster] = useState<"fleet" | "starbase" | "colony" | null>(
		focused === undefined ? null : "colony",
	)
	const [fleetId, setFleetId] = useState<number | null>(null)
	const [filter, setFilter] = useState("")
	const [zoom, setZoom] = useState(1)
	const [pan, setPan] = useState({ x: 0, y: 0 })
	const drag = React.useRef<{ x: number; y: number } | null>(null)
	const plot = React.useRef<HTMLDivElement>(null)
	const [size, setSize] = useState({ width: 600, height: 600 })
	const pixels = Math.max(1, Math.min(size.width, size.height))
	React.useEffect(() => {
		if (!plot.current) return
		const observer = new ResizeObserver(([entry]) => setSize(entry.contentRect))
		observer.observe(plot.current)
		return () => observer.disconnect()
	}, [])
	const active =
		bodies.find((entry) => entry.body.body === selected) ?? bodies[0]

	const range = diagram.extent / zoom
	const canvas = React.useRef<HTMLCanvasElement>(null)
	const portrait = React.useRef<HTMLCanvasElement>(null)
	React.useLayoutEffect(() => {
		if (canvas.current && active)
			SYSTEM_ART.paint({
				canvas: canvas.current,
				diagram,
				bodies,
				active,
				range,
				pan,
				size,
			})
	}, [diagram, bodies, active, range, pan, size])
	React.useLayoutEffect(() => {
		const ctx = portrait.current?.getContext("2d")
		if (!ctx || !active || roster) return
		const half = ctx.canvas.width / 2
		const scale = half / 2
		ctx.resetTransform()
		ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height)
		ctx.setTransform(scale, 0, 0, scale, half, half)
		SYSTEM_ART.disc({
			portrait: true,
			ctx,
			entry: active,
			light: DIAGRAM.lightAngle({ entry: active, bodies }),
		})
	}, [active, bodies, roster])
	if (!active) return <p>No known bodies</p>
	const { body } = active
	const settlement = NAMES.settlement(body.home)
	const host = bodies.find((entry) => entry.body.body === body.parent)
	const unit = (range * 2) / pixels
	const totals = orbitalYields(view.bodies.flatMap((item) => item.deposits))
	const colonies = bodies.filter((entry) => entry.body.colony >= 0)
	const natives = bodies.filter((entry) => entry.body.native !== null)
	const rows = bodies.map((entry) => {
		const info = orbitalYields(entry.body.deposits)
		const colony = entry.body.colony >= 0
		const matches =
			filter === "" ||
			(filter === "colonies"
				? colony
				: filter === "natives"
					? entry.body.native !== null
				: filter === "surface"
					? info.surface.length > 0
					: filter === "orbital"
						? info.count > 0
						: info.totals.has(filter))
		return { entry, info, colony, matches }
	})
	const current = rows.find((row) => row.entry === active)!.info
	const tagged = rows
		.filter((row) => row.matches)
		.sort(
			(a, b) =>
				Number(b.entry === active) - Number(a.entry === active) ||
				Number(b.colony) - Number(a.colony),
		)
	const objects = ORBITS.layout({ view, bodies, extent: diagram.extent })
	const sited = objects.flatMap((object) =>
		object.station ? [{ ...object, station: object.station }] : [],
	)
	const stations = sited.filter((object) => object.empire >= 0)
	const bypasses = sited.filter((object) => object.empire < 0)
	const surveyLabel = (id: number) => {
		if (view.surveyed) return ""
		if (view.completed.includes(id)) return "Surveyed"
		const scout = view.fleets.find(
			(fleet) => fleet.role === "survey" && fleet.details?.target === id,
		)
		return scout?.details?.status ?? "Unsurveyed"
	}
	const fleetCount = view.fleets.length
	const selectedFleet = view.fleets.find((fleet) => fleet.id === fleetId)
	const details = selectedFleet?.details
	const targetName = bodies.find((entry) => entry.body.body === details?.target)
		?.body.name
	const occupied: LabelBox[] = []
	for (const entry of bodies) {
		const size = 2 * entry.plan.radius
		occupied.push({
			priority: 0,
			id: entry.body.body,
			x: entry.x,
			y: entry.y,
			width: size,
			height: size,
		})
	}
	for (const object of objects) {
		const size = ORBITS.span({ object, unit })
		const bar = (object.fleet?.details?.progress ?? -1) >= 0 ? 11 * unit : 0
		occupied.push({
			id: -1,
			priority: 0,
			x: object.x,
			y: object.y + bar / 2,
			width: bar ? Math.max(size, 32 * unit) : size,
			height: size + bar,
		})
	}
	const {
		yieldIconPx,
		yieldHeightPx,
		yieldTextPx,
		yieldGapPx,
		markerInk,
		textColor,
	} = uiStarreach.map
	const badges: LabelBox[] = []
	const yields = tagged.flatMap(({ entry, info }) => {
		const status = statusOf(entry.body)
				const row = ICONS.yieldRow({
			amounts: [
				...(status === null ? [] : [[status, 1] as [string, number]]),
				["terraform", Number(entry.body.features.some((feature) => feature.endsWith(VIEWS.TERRAFORM_FEATURE)))] as [string, number],
				...SITE_BADGES.map(({ key, kind, finished }) => [key, entry.body.sites.filter((site) => site.kind === kind && site.finished === finished).length] as [string, number]),
				...info.totals,
			],
			plain: [],
		})
		if (row.width === 0) return []
		const placement = { entry, occupied: badges, unit, width: row.width * unit }
		const box = DIAGRAM.placeTag({ ...placement, side: "below" }) ?? DIAGRAM.placeTag({ ...placement, side: "above" })
		if (!box) return []
		badges.push(box)
		occupied.push(box)
		return [{ ...box, row, name: entry.body.name, sites: entry.body.sites }]
	})
	const labels = tagged.flatMap(({ entry, colony }) => {
		const name = entry.body.name + (entry.body.native ? " · " + nativeLabel(entry.body.native) : "")
		const box = DIAGRAM.placeTag({
			entry,
			occupied,
			unit,
			side: "above",
			width: (name.length * 7 + 8) * unit,
		})
		if (!box) return []
		occupied.push(box)
		return [{ ...box, name, colony: colony || entry.body.native !== null }]
	})
	const adjust = (factor: number) =>
		setZoom((old) => Math.max(1, Math.min(36, old * factor)))
	const reset = () => {
		setZoom(1)
		setPan({ x: 0, y: 0 })
	}
	const toggle = (key: string) => {
		const next = key === filter ? "" : key
		setRoster(null)
		setFilter(next)
		reset()
		const first = rows.find((row) =>
			next === "colonies"
				? row.colony
				: next === "surface"
					? row.info.surface.length > 0
					: next === "orbital"
						? row.info.count > 0
						: row.info.totals.has(next),
		)
		if (first) select(first.entry.body.body)
	}
	const inspect = (id: number) => {
		setRoster(null)
		const target = bodies.find((entry) => entry.body.body === id)!
		select(id)
		setZoom(
			Math.max(1, Math.min(36, diagram.extent / (target.plan.radius * 6))),
		)
		setPan({ x: target.x, y: target.y })
	}
	return (
		<>
			<div className="sr-sites" aria-label="System overview">
				{(["starbase", "fleet"] as const).map((icon) => {
					const count = icon === "fleet" ? fleetCount : stations.length
					if (!count) return null
					return (
						<ActionButton
							key={icon}
							selected={roster === icon}
							onClick={() => {
								setFleetId(null)
								setRoster(roster === icon ? null : icon)
								reset()
								setFilter("")
							}}
						>
							<Icon id={icon} tint={uiStarreach.map.textColor} />
							{count} {icon === "fleet" ? "fleet" : "station"}
							{count === 1 ? "" : "s"}
						</ActionButton>
					)
				})}
				{bypasses.map((object) => (
					<StationCard
						key={object.key}
						station={object.station}
						owner={nameOf(object.empire)}
						place={object.host.body.name}
						trigger={(props) => (
							<ActionButton {...props} onClick={() => inspect(object.host.body.body)}>
								<Icon id="wormhole" tint={uiStarreach.map.yieldColors["dark-flux"]} />
								{TEXT.capitalize(TEXT.words(object.kind))}
							</ActionButton>
						)}
					/>
				))}
				{view.nebula && (
					<span>
						<Icon id="nebula" tint={uiStarreach.scene.nebulaTint} /> Nebula
					</span>
				)}
				{colonies.length > 0 && (
					<ActionButton
						selected={filter === "colonies"}
						onClick={() => toggle("colonies")}
					>
						<Icon id="colony" tint={uiStarreach.map.colonyTint} />
						{colonies.length}{" "}
						{colonies.length === 1 ? "settled world" : "settled worlds"}
					</ActionButton>
				)}
				{natives.length > 0 && (
					<ActionButton
						selected={filter === "natives"}
						onClick={() => toggle("natives")}
					>
						<Icon id="colony" tint={uiStarreach.map.colonyTint} />
						{natives.length}{" "}
						{natives.length === 1 ? "native world" : "native worlds"}
					</ActionButton>
				)}
				{totals.surface.length > 0 && (
					<ActionButton
						selected={filter === "surface"}
						onClick={() => toggle("surface")}
					>
						{totals.surface.length} surface {totals.surface.length === 1 ? "deposit" : "deposits"}
					</ActionButton>
				)}
				{totals.count > 0 && <span>Base yields</span>}
				{Array.from(totals.totals, ([key, value]) => (
					<ActionButton
						key={key}
						selected={filter === key}
						onClick={() => toggle(key)}
					>
						<Icon
							id={ICONS.yieldIcon(key).icon}
							tint={ICONS.yieldIcon(key).color}
						/>
						{CELLS.resource(key)} {CELLS.number(value)}
					</ActionButton>
				))}
			</div>
			<div className="sr-orbits">
				<div className="sr-plot" ref={plot}>
					<canvas ref={canvas} aria-hidden="true" />
					<svg
						aria-label="System orbit diagram"
						viewBox={[pan.x - range, pan.y - range, 2 * range, 2 * range].join(
							" ",
						)}
						onWheel={(event) => adjust(Math.exp(-event.deltaY * 0.0015))}
						onPointerDown={(event) => {
							if ((event.target as Element).closest("[data-body]")) return
							event.currentTarget.setPointerCapture(event.pointerId)
							drag.current = { x: event.clientX, y: event.clientY }
						}}
						onLostPointerCapture={() => {
							drag.current = null
						}}
						onPointerMove={(event) => {
							if (!drag.current) return
							const scale =
								(2 * range) /
								Math.min(
									event.currentTarget.clientWidth,
									event.currentTarget.clientHeight,
								)
							const dx = event.clientX - drag.current.x
							const dy = event.clientY - drag.current.y
							setPan((old) => ({
								x: old.x - dx * scale,
								y: old.y - dy * scale,
							}))
							drag.current = { x: event.clientX, y: event.clientY }
						}}
					>
						{view.nebula && (
							<>
								<defs>
									<radialGradient id="sr-nebula-haze">
										<stop offset="0" stopColor={uiStarreach.scene.nebulaColor} stopOpacity={uiStarreach.scene.nebulaHazeOpacity} />
										<stop offset="0.6" stopColor={uiStarreach.scene.nebulaColor} stopOpacity={uiStarreach.scene.nebulaHazeOpacity / 2} />
										<stop offset="1" stopColor={uiStarreach.scene.nebulaColor} stopOpacity="0" />
									</radialGradient>
								</defs>
								<circle r={diagram.extent * 1.4} fill="url(#sr-nebula-haze)" pointerEvents="none" />
							</>
						)}
						{bodies.map((entry) => (
							<g
								key={entry.body.body}
								data-body=""
								id={"body-" + entry.body.body}
								onClick={() => {
									setRoster(null)
									select(entry.body.body)
								}}
								onDoubleClick={() => inspect(entry.body.body)}
							>
								<title>{DIAGRAM.labelOf({ body: entry.body })}</title>
								{entry.body.colonyEmpire >= 0 && (
									<circle
										cx={entry.x}
										cy={entry.y}
										r={entry.plan.radius + uiStarreach.disc.colonyRingPx}
										fill="none"
										stroke={colorOf(entry.body.colonyEmpire)}
										strokeWidth={uiStarreach.disc.colonyRingPx}
									/>
								)}
								<circle
									cx={entry.x}
									cy={entry.y}
									r={Math.max(entry.plan.radius + 5, range * 0.025)}
									fill="transparent"
									className={entry === active ? "sr-target" : "sr-hit"}
								/>
							</g>
						))}
						{labels.map((label) => (
							<text
								key={label.id}
								x={label.x}
								y={label.y}
								textAnchor="middle"
								fontSize={12 * unit}
								dominantBaseline="central"
								fill={label.colony ? uiStarreach.map.colonyTint : textColor}
								stroke="#050a18"
								strokeWidth={3.5 * unit}
								paintOrder="stroke"
								pointerEvents="none"
							>
								{label.name}
							</text>
						))}
						<OrbitalModels
							dayMs={dayMs}
							objects={objects}
							unit={unit}
							colorOf={colorOf}
							nameOf={nameOf}
							open={(object) => {
								const { fleet, host } = object
								if (fleet) {
									setFleetId(fleet.id)
									setRoster("fleet")
								} else {
									select(host.body.body)
									if (object.empire >= 0) setRoster("starbase")
								}
							}}
						/>
						{yields.map(({ id, x, y, width, height, row, name, sites }) => (
							<g
								key={id}
								data-body=""
								onClick={() => {
									setRoster(null)
									select(id)
								}}
								onDoubleClick={() => inspect(id)}
							>
								<title>
									{name +
										" · " +
										row.items
											.map(
												(item) => (STATUS_NAMES[item.key] ?? CELLS.resource(item.key)) + " " + item.value,
											)
											.join(" · ") +
										sites.map((site) => "\n" + siteTitle(site)).join("")}
								</title>
								<g
									transform={`translate(${x - width / 2} ${y - height / 2}) scale(${unit})`}
								>
									<rect
										width={row.width}
										height={yieldHeightPx}
										rx={yieldGapPx}
										fill={markerInk}
									/>
									{row.items.map((item) => (
										<g key={item.key}>
											<path
												d={ICONS.PATHS[item.icon]}
												transform={`translate(${item.x} ${(yieldHeightPx - yieldIconPx) / 2}) scale(${yieldIconPx / uiStarreach.icon.grid})`}
												fill="none"
												stroke={item.color}
												strokeWidth={uiStarreach.icon.strokeWidth}
												strokeLinecap="round"
												strokeLinejoin="round"
											/>
											<text
												x={item.center}
												y={yieldHeightPx / 2}
												dominantBaseline="central"
												textAnchor="middle"
												fill={textColor}
												fontSize={yieldTextPx}
												fontWeight="600"
											>
												{item.value}
											</text>
										</g>
									))}
								</g>
							</g>
						))}
					</svg>
					<div className="sr-zoom">
						<ActionButton
							aria-label="Zoom out of system"
							disabled={zoom <= 1}
							onClick={() => adjust(0.67)}
						>
							−
						</ActionButton>
						<ActionButton onClick={reset}>Fit system</ActionButton>
						<ActionButton
							aria-label="Zoom into system"
							disabled={zoom >= 36}
							onClick={() => adjust(1.5)}
						>
							+
						</ActionButton>
					</div>
				</div>
				<aside
					key={roster === "fleet" ? "fleet-" + fleetId : (roster ?? "bodies")}
				>
					{roster === "colony" ? (
						<>
							<h4>
								{settlement}
								<button onClick={() => setRoster(null)}>Back to bodies</button>
							</h4>
							<div className="sr-colony">
								{body.colony >= 0
									? renderColony(body.colony)
									: `${settlement} unavailable`}
							</div>
						</>
					) : roster === "fleet" && selectedFleet ? (
						<>
							<h4>
								Fleet details
								<button onClick={() => setFleetId(null)}>All fleets</button>
							</h4>
							<div className="sr-inspect sr-fleet-info">
								<div className="sr-identity">
									<Icon
										id={ICONS.fleetIcon(selectedFleet.role)}
										tint={colorOf(selectedFleet.empire)}
									/>
									<div>
										<h3>
											{FORMAT.fleetTitle(selectedFleet)} #
											{selectedFleet.id}
										</h3>
										<span>{nameOf(selectedFleet.empire)}</span>
									</div>
								</div>
								<dl>
									<dt>Ships</dt>
									<dd>{selectedFleet.ships}</dd>
									{selectedFleet.role === "military" && (
										<>
											<dt>Fleet power</dt>
											<dd>{CELLS.number(selectedFleet.power)}</dd>
										</>
									)}
									{details && (
										<>
											{selectedFleet.speeds && <FleetSpeeds stats={selectedFleet.speeds} />}
											<dt>Status</dt>
											<dd>{details.status}</dd>
											{targetName && (
												<>
													<dt>Target</dt>
													<dd>{targetName}</dd>
												</>
											)}
											{details.destination && (
												<>
													<dt>Destination</dt>
													<dd>{details.destination}</dd>
												</>
											)}
											<dt>
												{selectedFleet.role === "survey"
													? "Scientist"
													: "Commander"}
											</dt>
											<dd>
												{selectedFleet.leader ? (
													<LeaderName leader={selectedFleet.leader} />
												) : (
													"Unassigned"
												)}
											</dd>
											{details.condition.map(({ layer, percent }) => (
												<React.Fragment key={layer}>
													<dt>
														{layer === "shield" ? "Shields" : TEXT.words(layer)}
													</dt>
													<dd>
														<meter
															min="0"
															max="100"
															value={percent}
															aria-label={layer}
														/>{" "}
														{percent}%
													</dd>
												</React.Fragment>
											))}
										</>
									)}
								</dl>
								{details ? (
									<>
										<h4>Composition</h4>
										<dl>
											{details.groups.map((group) => (
												<React.Fragment key={group.key}>
													<dt>
														<ShipGroupCard
															group={group}
															trigger={(props) => (
																<button
																	type="button"
																	{...props}
																	className={uiStarreach.tooltip.explained}
																>
																	{group.name}
																</button>
															)}
														/>
													</dt>
													<dd>{group.count}</dd>
												</React.Fragment>
											))}
										</dl>
									</>
								) : (
									<p>Limited intelligence on foreign fleet.</p>
								)}
								<ActionButton onClick={() => setRoster(null)}>
									Back to bodies
								</ActionButton>
							</div>
						</>
					) : roster ? (
						<>
							<h4>
								{roster === "fleet"
									? "Fleets · " + fleetCount
									: "Stations · " + stations.length}
								<button onClick={() => setRoster(null)}>Back to bodies</button>
							</h4>
							<div className="sr-bodies sr-roster">
								{roster === "fleet" ? (
									<>
										{!fleetCount && <p>No fleets in system</p>}
										{view.fleets.map((fleet) => (
											<FleetCard
												key={fleet.id}
												fleet={fleet}
												owner={nameOf(fleet.empire)}
												trigger={(props) => (
													<button
														{...props}
														className="sr-ship"
														onClick={() => setFleetId(fleet.id)}
													>
														<Icon
															id={ICONS.fleetIcon(fleet.role)}
															tint={colorOf(fleet.empire)}
														/>
														<div>
															{FORMAT.fleetTitle(fleet)} #{fleet.id}
															<small>{nameOf(fleet.empire)}</small>
														</div>
														<span>
															{fleet.ships} {fleet.ships === 1 ? "ship" : "ships"}
															{fleet.power > 0 && (
																<small>{CELLS.number(fleet.power)} power</small>
															)}
														</span>
													</button>
												)}
											/>
										))}
									</>
								) : (
									stations.map(({ key, kind, host, empire, station }) => (
										<StationCard
											key={key}
											station={station}
											owner={nameOf(empire)}
											place={host.body.name}
											trigger={(props) => (
												<button {...props} onClick={() => inspect(host.body.body)}>
													<Icon id="starbase" tint={colorOf(empire)} />
													<div>
														{TEXT.words(kind)}
														<small>
															{host.body.name} · {nameOf(empire)}
														</small>
													</div>
													<span>Focus ↗</span>
												</button>
											)}
										/>
									))
								)}
							</div>
						</>
					) : (
						<>
							<div className="sr-inspect">
								<div className="sr-identity">
									<canvas
										aria-hidden="true"
										ref={portrait}
										width={192}
										height={192}
									/>
									<div>
										<h3>{body.name}</h3>
										<span>
											{NAMES.planetClass(body.classId)}
											{body.colony >= 0 && ` · ${settlement}`}
											{body.native && ` · ${nativeLabel(body.native)}`}
										</span>
									</div>
								</div>
								{body.native && (
									<>
										<div className="sr-yields">
											{body.native.name} · {nativeLabel(body.native)}
										</div>
										<dl>
											{Object.entries({
												Species: body.native.species,
												...(body.native.kind === "pre-ftl"
													? {
															Age: TEXT.capitalize(body.native.age),
															Awareness: TEXT.capitalize(body.native.awareness),
														}
													: {}),
												Pops: CELLS.number(body.native.pops),
											}).map(([label, value]) => (
												<div key={label}>
													<dt>{label}</dt>
													<dd>{value}</dd>
												</div>
											))}
										</dl>
									</>
								)}
								{bypasses
									.filter((object) => object.host === active)
									.map((object) => (
										<StationCard
											key={object.key}
											station={object.station}
											owner={nameOf(object.empire)}
											place={object.host.body.name}
											trigger={(props) => (
												<button {...props} className="sr-host">
													<Icon id="wormhole" /> {TEXT.capitalize(TEXT.words(object.kind))}
												</button>
											)}
										/>
									))}
								{stations
									.filter((station) => station.host === active)
									.map((object) => (
										<StationCard
											key={object.key}
											station={object.station}
											owner={nameOf(object.empire)}
											place={object.host.body.name}
											trigger={(props) => (
												<button
													{...props}
													className="sr-host"
													onClick={() => setRoster("starbase")}
												>
													<Icon id="starbase" /> {TEXT.words(object.kind)} ·{" "}
													{nameOf(object.empire)} ↗
												</button>
											)}
										/>
									))}
								{current.count > 0 && (
									<div className="sr-yields">
										Orbital base yield · {current.label}
									</div>
								)}
								<dl>
									{Object.entries({
										Size: body.size,
										Orbit: CELLS.number(body.orbit),
										Moons: body.moons,
										...(!view.surveyed
											? { Survey: surveyLabel(body.body) }
											: {}),
										...(view.surveyed || view.completed.includes(body.body)
											? {
													Habitability:
														Math.round(body.habitability * 100) + "%",
												}
											: {}),
									}).map(([label, value]) => (
										<div key={label}>
											<dt>{label}</dt>
											<dd>{value}</dd>
										</div>
									))}
								</dl>
								{body.sites.length > 0 && (
									<div className="sr-site-list">
										{body.sites.map((site, index) => (
											<details key={index} className={site.finished ? "sr-site-done" : undefined}>
												<summary>{siteTitle(site)}</summary>
												{site.lines.length ? site.lines.map((line, at) => <p key={at}>{line}</p>) : <p>No outcome yet</p>}
											</details>
										))}
									</div>
								)}
								{host && (
									<button
										className="sr-host"
										onClick={() => inspect(host.body.body)}
									>
										Orbits {host.body.name} ↗
									</button>
								)}
								<ActionButton onClick={() => inspect(body.body)}>
									Focus body
								</ActionButton>
								{body.colony >= 0 && (
									<ActionButton
										variant="primary"
										onClick={() => setRoster("colony")}
									>
										Open {settlement.toLowerCase()}
									</ActionButton>
								)}
								{current.surface.length +
									body.features.length +
									body.blockers.length >
									0 && (
									<PlanetTraits
										key={body.body}
										surface={{ ...body, deposits: current.surface }}
									/>
								)}
							</div>
							<h4>
								System bodies · {rows.filter((row) => row.matches).length}/
								{bodies.length}
								{filter && (
									<button onClick={() => toggle(filter)}>Show all</button>
								)}
							</h4>
							<div className="sr-bodies" key={filter}>
								{rows
									.filter((row) => row.matches)
									.map(({ entry, colony, info }) => (
										<button
											key={entry.body.body}
											aria-pressed={active === entry}
											onClick={() => inspect(entry.body.body)}
										>
											<i style={{ background: entry.plan.center }} />
											<div>
												{entry.body.name}
												{colony && (
													<strong>
														<Icon
															id="colony"
															tint={uiStarreach.map.colonyTint}
														/>{" "}
														{NAMES.settlement(entry.body.home)}
													</strong>
												)}
												{entry.body.native && (
													<strong>
														<Icon
															id="colony"
															tint={uiStarreach.map.colonyTint}
														/>{" "}
														{nativeLabel(entry.body.native)}
													</strong>
												)}
												{info.label && <small>{info.label}</small>}
												{info.surface.length > 0 && (
													<small>
														{info.surface.length} surface{" "}
														{info.surface.length === 1 ? "deposit" : "deposits"}
													</small>
												)}
											</div>
											<span>
												{surveyLabel(entry.body.body) ||
													NAMES.planetClass(entry.body.classId)}
											</span>
										</button>
									))}
							</div>
						</>
					)}
				</aside>
			</div>
		</>
	)
}
