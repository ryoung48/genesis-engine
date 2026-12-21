import type { HoverTrigger } from "@/ui/starreach/kit/HoverCard"
import { FORMAT } from "@/ui/starreach/format"
import { ORBITS } from "./orbits"
import { FleetCard, StationCard } from "./UnitCards"
import type { FormationProps, OrbitalProps, ShipModelProps } from "./types"

function Ship({ kind }: ShipModelProps) {
	const heavy = ["battleship", "titan", "juggernaut", "colossus"].includes(kind)
	const broad = kind === "cruiser" || kind === "destroyer"
	return (
		<g stroke="#061325" strokeWidth=".85" strokeLinejoin="round" fill="#93a9be">
			<path d="M-2 4 L0 9 L2 4" fill="#61deff" stroke="none" />
			{kind === "survey" ? (
				<>
					<path d="M-2 6V-2H2V6ZM-6 -2Q0 5 6 -2Z" fill="currentColor" />
					<path d="M-6 -2L0 -7L6 -2M0 -7V0" fill="none" stroke="#e8ffff" />
				</>
			) : kind === "construction" ? (
				<>
					<path d="M-6 5V-6H-4V0H4V-6H6V5Z" fill="currentColor" />
					<rect x="-3" y="-3" width="6" height="10" rx="1" />
					<path d="M-2 3H2" stroke="#ffbd53" strokeWidth="2" />
				</>
			) : kind === "colony" || kind === "transport" ? (
				<>
					<path d="M0 -8L6 -1V5L0 7L-6 5V-1Z" fill="currentColor" />
					{kind === "colony" ? (
						<circle r="3.8" fill="#a2f9dd" />
					) : (
						<path d="M-4 -2H4M-4 1H4M-4 4H4" stroke="#d1eaff" />
					)}
				</>
			) : kind.includes("-") ? (
				<>
					<path
						d="M0 -8Q2 -2 6 -5Q7 3 1 6L0 3L-1 6Q-7 3 -6 -5Q-2 -2 0 -8"
						fill="currentColor"
					/>
					<ellipse rx="1.6" ry="4" fill="#ebeaff" />
				</>
			) : (
				<>
					<path
						fill="currentColor"
						d={
							heavy
								? "M0 -8L4 -5L4 -1L7 1V6L0 4L-7 6V1L-4 -1V-5Z"
								: broad
									? "M0 -8L3 -2L6 -4V5L0 4L-6 5V-4L-3 -2Z"
									: "M0 -8L6 6L0 4L-6 6Z"
						}
					/>
					<path d="M0 -7L2 2L0 6L-2 2Z" fill="#e2edf6" />
					{heavy && (
						<path
							d="M-5 1V5M5 1V5M-2 -4H2"
							stroke="#f5faff"
							strokeWidth="1.6"
						/>
					)}
				</>
			)}
		</g>
	)
}

function Formation({ fleet }: FormationProps) {
	const ships = ORBITS.formation(fleet)
	const rows = Math.ceil((Math.sqrt(8 * ships.length + 1) - 1) / 2)
	return (
		<g transform={"scale(" + 32 / (rows * 19) + ")"}>
			{ships.map(({ kind, x, y, scale }, i) => (
				<g
					key={i}
					transform={"translate(" + x + " " + y + ") scale(" + scale + ")"}
				>
					<Ship kind={kind} />
				</g>
			))}
		</g>
	)
}

const GATES = ["gateway", "abandoned-gateway", "l-gate", "hyper-relay", "quantum-catapult", "tunnel"]

function Station({ kind }: ShipModelProps) {
	const research = kind === "research-station"
	const mine = kind === "mining-station"
	if (kind === "wormhole")
		return (
			<g fill="none" strokeLinecap="round">
				<circle r="13" fill="#0a0620" stroke="#b79bff" strokeWidth="1.5" />
				<path d="M0 -10A10 10 0 0 1 10 0M0 10A10 10 0 0 1 -10 0" stroke="#d9c9ff" strokeWidth="2" />
				<path d="M-6 0A6 6 0 0 1 0 -6M6 0A6 6 0 0 1 0 6" stroke="#8f6cff" strokeWidth="2" />
				<circle r="2.5" fill="#f1eaff" />
			</g>
		)
	if (GATES.includes(kind)) {
		const lit = kind === "gateway" || kind === "hyper-relay" || kind === "quantum-catapult"
		return (
			<g stroke="#071627" strokeWidth="1.3" strokeLinejoin="round" fill="#92abc1">
				<circle r="12" fill={lit ? "#1c6f8f" : "#0b1522"} stroke="#071627" strokeWidth="6" />
				<circle r="12" fill="none" stroke={lit ? "#9ff6ff" : "#6f8496"} strokeWidth="3" strokeDasharray={lit ? undefined : "5 3"} />
				{[45, 135, 225, 315].map((a) => (
					<rect key={a} transform={"rotate(" + a + ")"} x="-3" y="-16" width="6" height="7" rx="1.5" />
				))}
				{lit && <circle r="5" fill="#d9faff" stroke="none" />}
			</g>
		)
	}
	return (
		<g stroke="#071627" strokeWidth="1.3" strokeLinejoin="round" fill="#92abc1">
			{mine || research ? (
				<>
					<path d="M-14 -3H14V3H-14Z" />
					{[-1, 1].map((side) => (
						<g key={side} transform={"translate(" + side * 11 + " 0)"}>
							<rect
								x="-4"
								y="-8"
								width="8"
								height="16"
								fill="currentColor"
								rx="1"
							/>
							<path d="M0 -8V8M-4 -3H4M-4 3H4" stroke="#193145" />
						</g>
					))}
					<path d="M-5 -8H5V6L0 13L-5 6Z" />
					{research ? (
						<path d="M-8 -10Q0 3 8 -10ZM0 -10V-15" fill="#a7e8ff" />
					) : (
						<path d="M-5 4L0 12L5 4ZM-4 -6H4V0H-4Z" fill="#ffc165" />
					)}
				</>
			) : (
				<>
					<circle r="12" fill="none" stroke="#071627" strokeWidth="6" />
					<circle r="12" fill="none" stroke="#a4bfd1" strokeWidth="3" />
					{[0, 90, 180, 270].map((a) => (
						<g key={a} transform={"rotate(" + a + ")"}>
							<path d="M-2 0V-13H2V0Z" />
							<rect
								x="-5"
								y="-16"
								width="10"
								height="6"
								rx="1.5"
								fill="currentColor"
							/>
							<path d="M-3 -14H3" stroke="#d9faff" />
						</g>
					))}
					<path d="M0 -8L7 -4V4L0 8L-7 4V-4Z" fill="#526b82" />
					<circle r="4" fill="#9ff6ff" />
				</>
			)}
		</g>
	)
}

export function OrbitalModels({
	objects,
	dayMs,
	unit,
	colorOf,
	nameOf,
	open,
}: OrbitalProps) {
	return (
		<>
			{objects.map((object) => {
				const { key, host, x, y, angle, radius, fleet, station, title, kind, empire } =
					object
				const place = radius ? host.body.name : "In system"
				const size = ORBITS.span({ object, unit })
				const progress = fleet?.details?.progress ?? -1
				const label =
					title +
					" · " +
					nameOf(empire) +
					" · " +
					place +
					(fleet
						? " · " + fleet.ships + (fleet.ships === 1 ? " ship" : " ships")
						: "") +
					(progress >= 0 ? " - " + progress + "%" : "")
				return (
					<g
						key={key}
						data-body=""
						className={
							"sr-marker sr-orbiter " + (fleet ? "sr-fleet" : "sr-starbase")
						}
						style={{ color: colorOf(empire) }}
					>
						<circle
							className="sr-flight-path"
							cx={host.x}
							cy={host.y}
							r={radius}
							fill="none"
							pointerEvents="none"
							stroke="currentColor"
							strokeWidth={unit}
							strokeDasharray={3 * unit + " " + 4 * unit}
						/>
						{(() => {
							const marker = (trigger: HoverTrigger) => (
						<g
							style={{
								transform: "translate(" + x + "px, " + y + "px)",
								transition: fleet && dayMs ? "transform " + dayMs + "ms linear" : "none",
							}}
							role="button"
							tabIndex={0}
							aria-label={label}
							{...trigger}
							onClick={() => open(object)}
							onKeyDown={(event) => {
								if (event.key === "Enter" || event.key === " ") {
									event.preventDefault()
									open(object)
								} else trigger.onKeyDown(event)
							}}
						>
							<circle r={Math.max(11 * unit, size * 0.58)} fill="transparent" />
							<g
								transform={
									"rotate(" +
									(fleet ? angle + 180 : angle + 90) +
									") scale(" +
									size / 32 +
									")"
								}
								pointerEvents="none"
							>
								{fleet ? <Formation fleet={fleet} /> : <Station kind={kind} />}
							</g>
							{fleet && progress >= 0 && (
								<g
									pointerEvents="none"
									transform={
										"translate(0 " +
										(size * 0.55 + unit * 3) +
										") scale(" +
										unit +
										")"
									}
								>
									<rect
										x="-15"
										width="30"
										height="6"
										rx="2"
										fill="#344661"
										stroke="#071627"
										strokeWidth="1.5"
									/>
									<rect
										x="-14"
										y="1"
										width={(28 * progress) / 100}
										height="4"
										rx="1"
										fill={FORMAT.workColor(fleet.role)}
									/>
								</g>
							)}
							{fleet && fleet.ships > 1 && (
								<text
									x={size * 0.38}
									y={size * 0.54}
									fill="#effaff"
									stroke="#061325"
									strokeWidth={3 * unit}
									paintOrder="stroke"
									fontSize={11 * unit}
									fontWeight={700}
								>
									{fleet.ships}
								</text>
							)}
						</g>
							)
							return fleet
								? <FleetCard fleet={fleet} owner={nameOf(empire)} trigger={marker} />
								: station && <StationCard station={station} owner={nameOf(empire)} place={place} trigger={marker} />
						})()}
					</g>
				)
			})}
		</>
	)
}
