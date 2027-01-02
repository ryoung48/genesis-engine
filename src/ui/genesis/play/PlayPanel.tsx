import type React from "react"
import { DILEMMAS } from "@/model/history/sim/engine/play/dilemmas"
import type {
	PlayAlert,
	PlayNeighbor,
	PlayOption,
} from "@/model/history/sim/engine/play/types"
import { PERSON_QUERY } from "@/model/people/query"
import { FloatingPanel } from "@/ui/components/composites/FloatingPanel"
import { PanelHeader } from "@/ui/components/composites/PanelHeader"
import { cx } from "@/ui/components/lib"
import { Button } from "@/ui/components/primitives/Button"
import { uiTokens } from "@/ui/components/tokens"
import { PLAY_NAMING } from "@/ui/genesis/play/naming"
import type { PlayNaming, PlayPanelProps } from "@/ui/genesis/play/types"
import { PLAY_SPEEDS } from "@/ui/genesis/play/usePlay"
import { PEOPLE_CONTEXT } from "@/ui/genesis/shared/people-context"
import { PERSON_TRAITS } from "@/ui/genesis/shared/person-traits"

const Section: React.FC<{ title: string; children: React.ReactNode }> = ({
	title,
	children,
}) => (
	<section className="mt-3 space-y-1">
		<div className={cx(uiTokens.type.caption, uiTokens.text.inverseMuted)}>
			{title}
		</div>
		{children}
	</section>
)

const Link: React.FC<{ onClick: () => void; children: React.ReactNode }> = ({
	onClick,
	children,
}) => (
	<button
		type="button"
		onClick={onClick}
		className="text-left underline decoration-white/30 underline-offset-2 hover:decoration-white"
	>
		{children}
	</button>
)

const Action: React.FC<{
	label: string
	option: PlayOption
	onClick: () => void
}> = ({ label, option, onClick }) => (
	<Button
		tone="overlay"
		disabled={option.blocked !== ""}
		title={option.blocked || undefined}
		onClick={onClick}
	>
		{label}
		{option.blocked === "" && option.chance < 1
			? ` (${Math.round(option.chance * 100)}%)`
			: ""}
	</Button>
)

function provinceCount(count: number): string {
	return `${count} ${count === 1 ? "province" : "provinces"}`
}

function alertText({
	alert,
	names,
}: {
	alert: PlayAlert
	names: PlayNaming
}): string {
	const other = alert.realm >= 0 ? names.realm(alert.realm) : ""
	const text = {
		"war declared": `${other} has declared war on you.`,
		"war ended": `Your war with ${other} is over.`,
		"new ruler": "Your ruler is dead or deposed. A new one takes the throne.",
		vassalized: `You now answer to ${other}.`,
		freed: `You no longer answer to ${other}.`,
		"game over": "Your dynasty has lost its throne.",
		event: "",
	}
	return text[alert.kind]
}

const Neighbor: React.FC<{
	realm: PlayNeighbor
	names: PlayNaming
	act: PlayPanelProps["session"]["act"]
}> = ({ realm, names, act }) => (
	<Section title={names.realm(realm.realm)}>
		<div>
			{names.ruler(realm)}, {realm.age}
		</div>
		<div className={uiTokens.text.inverseMuted}>
			{provinceCount(realm.provinces)}, {realm.soldiers.toLocaleString()}{" "}
			soldiers, {realm.attitude.toLowerCase()}
			{realm.married ? ", married into your house" : ""}
		</div>
		<div className="flex flex-wrap gap-1">
			<Action
				label="Declare war"
				option={realm.war}
				onClick={() => act({ kind: "war", target: realm.realm })}
			/>
			<Action
				label="Propose marriage"
				option={realm.marriage}
				onClick={() => act({ kind: "marriage", target: realm.realm })}
			/>
			<Action
				label={`Send gift · ${realm.giftCost}`}
				option={realm.gift}
				onClick={() => act({ kind: "gift", target: realm.realm })}
			/>
			<Action
				label={`Stir revolt · ${realm.inciteCost}`}
				option={realm.incite}
				onClick={() => act({ kind: "incite", target: realm.realm })}
			/>
			<Action
				label={`Murder ruler · ${realm.murderCost}`}
				option={realm.murder}
				onClick={() => act({ kind: "murder", target: realm.realm })}
			/>
		</div>
	</Section>
)

export const PlayPanel: React.FC<PlayPanelProps> = ({
	session,
	world,
	state,
	dateLabel,
	familyTimeMs,
	onOpenPerson,
}) => {
	const { view, act, select, playing, speed } = session
	const names = PLAY_NAMING.of(state)
	const self = view?.self ?? null
	const dilemma = view?.dilemma ?? null
	const card = dilemma ? DILEMMAS.cards[dilemma.id] : null
	const outcome =
		self?.ruler && state
			? PERSON_QUERY.page({
					record: state.record,
					context: PEOPLE_CONTEXT.of({ world, state }),
					key: `ruler:${self.ruler.rulerId}`,
					timeMs: familyTimeMs,
				})
			: null
	const person = outcome?.kind === "page" ? outcome.page : null
	const selected = view?.selected ?? null
	const other = selected && selected.realm !== self?.realm ? selected : null
	return (
		<FloatingPanel
			className={cx(
				"absolute top-3 left-3 z-20 max-h-[calc(100%-11rem)] w-80 overflow-y-auto text-slate-100",
				uiTokens.type.valueSm,
			)}
		>
			<PanelHeader
				tone="overlay"
				title={self ? names.realm(self.realm) : "Play a ruler"}
				action={
					<Button tone="overlay" onClick={session.leave}>
						Leave
					</Button>
				}
			/>
			{view?.alerts.map((alert, index) => (
				<p key={`${alert.kind}-${index}`}>{alertText({ alert, names })}</p>
			))}
			{view?.message && <p>{view.message}</p>}
			{!self && (
				<>
					<p>Click a realm on the map, then play it.</p>
					{selected && (
						<Section title={names.realm(selected.realm)}>
							<div>
								{names.ruler(selected)}, {selected.age}
							</div>
							<div className={uiTokens.text.inverseMuted}>
								{provinceCount(selected.provinces)},{" "}
								{selected.soldiers.toLocaleString()} soldiers
							</div>
							<Button
								tone="overlay"
								onClick={() => act({ kind: "start", realm: selected.realm })}
							>
								Play as this ruler
							</Button>
						</Section>
					)}
				</>
			)}
			{self && (
				<>
					<div className="flex items-center gap-1">
						<Button
							tone="overlay"
							selected={playing}
							disabled={!!card}
							onClick={session.toggleClock}
						>
							{playing ? "Pause" : "Play"}
						</Button>
						{PLAY_SPEEDS.map((option) => (
							<Button
								key={option.label}
								tone="overlay"
								selected={option.label === speed.label}
								onClick={() => session.setSpeed(option)}
							>
								{option.label}
							</Button>
						))}
						<span className="ml-auto">{dateLabel}</span>
					</div>
					{card && dilemma && (
						<Section title={card.title}>
							<p>
								{card.text.replace(
									"{other}",
									dilemma.other >= 0 ? names.realm(dilemma.other) : "",
								)}
							</p>
							<div className="flex flex-wrap gap-1">
								{card.choices.map((choice, index) => (
									<Button
										key={choice.label}
										tone="overlay"
										onClick={() => act({ kind: "answer", choice: index })}
									>
										{choice.label}
									</Button>
								))}
							</div>
						</Section>
					)}
					<Section title="You">
						<div>
							{person ? (
								<Link onClick={() => onOpenPerson(person.key)}>
									{names.ruler(self)}
								</Link>
							) : (
								names.ruler(self)
							)}
							, {self.age}
						</div>
						{person && (
							<div className={uiTokens.text.inverseMuted}>
								{person.personality
									.map((trait) => PERSON_TRAITS.personality(trait).name)
									.join(", ")}
							</div>
						)}
						<div className={uiTokens.text.inverseMuted}>
							{provinceCount(self.provinces)}, {self.soldiers.toLocaleString()}{" "}
							soldiers, {self.treasury.toLocaleString()} in the treasury
						</div>
						{self.overlord >= 0 && (
							<div className="flex items-center gap-2">
								<span className="flex-1">
									Liege: {names.realm(self.overlord)}
								</span>
								<Button
									tone="overlay"
									onClick={() => act({ kind: "independence" })}
								>
									Renounce
								</Button>
							</div>
						)}
					</Section>
					{view && view.wars.length > 0 && (
						<Section title="Wars">
							{view.wars.map((war) => (
								<div key={war.war} className="flex items-center gap-2">
									<span className="flex-1">
										{war.attacking ? "Against" : "Defending from"}{" "}
										{names.realm(war.enemy)}: {war.score}
									</span>
									<Action
										label="Offer peace"
										option={war.peace}
										onClick={() => act({ kind: "peace", war: war.war })}
									/>
								</div>
							))}
						</Section>
					)}
					{other && <Neighbor realm={other} names={names} act={act} />}
					<Section title="Neighbors">
						{view?.neighbors.map((neighbor) => (
							<div key={neighbor.realm}>
								<Link onClick={() => select(neighbor.realm)}>
									{names.realm(neighbor.realm)}
								</Link>
								<span className={uiTokens.text.inverseMuted}>
									{" "}
									{neighbor.soldiers.toLocaleString()},{" "}
									{neighbor.attitude.toLowerCase()}
								</span>
							</div>
						))}
					</Section>
					{person?.groups.map((group) => {
						const living = group.members.filter(
							(member) => member.status !== "Dead",
						)
						return living.length === 0 ? null : (
							<Section key={group.label} title={group.label}>
								{living.map((member) => (
									<div key={member.key}>
										<Link onClick={() => onOpenPerson(member.key)}>
											{member.name}
										</Link>
										, {Math.floor(member.ageYears)}
										{member.opinion ? `, opinion ${member.opinion.total}` : ""}
									</div>
								))}
							</Section>
						)
					})}
				</>
			)}
		</FloatingPanel>
	)
}
