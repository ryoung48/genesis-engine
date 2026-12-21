import { CELLS } from "@/model/starreach/panels/cells"
import React from "react"
import { FORMAT } from "../format"
import { Icon } from "../icons/Icon"
import { ICONS } from "../icons/paths"
import { ActionButton } from "../kit/ActionButton"
import { PanelTable, Value } from "../panels/DataPanel"
import { ResearchTree } from "./ResearchTree"
import type { ReportProps } from "./types"

const NUMBERS = [
	"Settled worlds",
	"Pops",
	"Fleet power",
	"Empire size",
	"Naval capacity",
	"Claims held",
]

export function Report({ view, source, map, observer }: ReportProps) {
	const { tree, worlds: colonies = [] } = view
	const [research, setResearch] = React.useState(false)
	const [summary, ...sections] = view.sections
	const fields = new Map(
		summary?.rows.map((row) => [row.cells[0]!.text, row.cells[1]!]),
	)
	const tint = FORMAT.empireColor({ map, empire: view.empire })
	const details = Array.from(fields).filter(
		([key]) => !NUMBERS.includes(key) && key !== "Government",
	)
	const stock = sections.find(
		(section) => section.heading === "Stockpile and monthly net",
	)
	return (
		<article
			className="sr-report sr-empire-report"
			style={{ "--owner": tint } as React.CSSProperties}
		>
			<div className="sr-report-head">
				<svg className="sr-crest" viewBox="0 0 64 70" aria-hidden="true">
					<path
						d="M32 2 60 14 57 46 32 68 7 46 4 14Z"
						fill="currentColor"
						fillOpacity=".23"
						stroke="currentColor"
						strokeWidth="2"
					/>
					{Array.from({ length: 4 + (view.empire % 5) }, (_, i) => (
						<path
							key={i}
							transform={
								"rotate(" + (i * 360) / (4 + (view.empire % 5)) + " 32 32)"
							}
							d="M32 9 36 26 32 30 28 26Z"
							fill="currentColor"
						/>
					))}
					<circle cx="32" cy="32" r="5" fill="white" />
				</svg>
				<div className="sr-heading">
					<small>Empire</small>
					<h2>{view.title}</h2>
					<p>{fields.get("Government")?.text}</p>
				</div>
				<nav>
					<ActionButton selected={!research} onClick={() => setResearch(false)}>
						Overview
					</ActionButton>
					{tree && (
						<ActionButton selected={research} onClick={() => setResearch(true)}>
							Technology
						</ActionButton>
					)}
					<ActionButton
						disabled={observer.viewer === view.empire}
						selected={observer.viewer === view.empire}
						onClick={() => observer.setFog(true)}
					>
						{observer.viewer === view.empire ? "Current POV" : "View as"}
					</ActionButton>
					<ActionButton onClick={() => observer.openDock("diplomacy")}>
						Diplomacy
					</ActionButton>
					<ActionButton onClick={observer.closeDock}>Close</ActionButton>
				</nav>
			</div>
			{research && tree ? (
				<ResearchTree snapshot={tree} />
			) : (
				<div className="sr-report-scroll">
					<div className="sr-numbers">
						{NUMBERS.map((key) => {
							const cell = fields.get(key)
							return cell ? (
								<div key={key}>
									<span>{key}</span>
									<b>
										<Value cell={cell} source={source} />
									</b>
								</div>
							) : null
						})}
					</div>
					<div className="sr-columns">
						<div>
							<section>
								<h3>Government & society</h3>
								{details.map(([key, cell]) => (
									<div className="sr-field" key={key}>
										<span>{key}</span>
										<b>
											<Value cell={cell} source={source} />
										</b>
									</div>
								))}
							</section>
							{colonies.length > 0 && (
								<section className="sr-colonies">
									<h3>Settled worlds</h3>
									{colonies.map((row) => (
										<button
											key={row.id}
											onClick={() => observer.selectRow({ row })}
										>
											<Icon id="colony" />
											{row.label}
											<span>{row.detail}</span>
										</button>
									))}
								</section>
							)}
							{sections
								.filter((section) =>
									["Pop distribution", "Relics"].includes(section.heading),
								)
								.map((section) => (
									<section key={section.heading}>
										<h3>{section.heading}</h3>
										<PanelTable section={section} source={source} />
									</section>
								))}
						</div>
						<div>
							{stock && (
								<section>
									<h3>
										Stockpile <small>Monthly change</small>
									</h3>
									<div className="sr-stock">
										{stock.rows.map(({ cells }) => {
											const name = cells[0]!.text
											const icon = ICONS.forResource(CELLS.resourceId(name))
											const net = cells[2]!
											return (
												<div key={name}>
													<Icon id={icon ?? "strategic"} />
													<span>{name}</span>
													<b>{cells[1]!.text}</b>
													<span
														data-sign={
															net.text.startsWith("-")
																? -1
																: net.text.startsWith("+")
																	? 1
																	: 0
														}
													>
														<Value cell={net} source={source} />
													</span>
												</div>
											)
										})}
									</div>
								</section>
							)}
							{sections
								.filter(
									(section) =>
										section !== stock &&
										!["Pop distribution", "Relics"].includes(section.heading),
								)
								.map((section) => (
									<section key={section.heading}>
										<h3>{section.heading}</h3>
										<PanelTable section={section} source={source} />
									</section>
								))}
						</div>
					</div>
				</div>
			)}
		</article>
	)
}
