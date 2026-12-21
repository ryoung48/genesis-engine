import React, { useState } from "react"
import type { GalaxyShapeId } from "@/model/starreach/generation/placement/types"
import { Sky } from "../kit/Sky"
import { ActionButton } from "@/ui/starreach/kit/ActionButton"
import { Preview } from "./Preview"
import type { StartScreenProps } from "./types"
import "./start.css"

const labels: Record<GalaxyShapeId, string> = {
	spiral_2: "2 arms",
	spiral_3: "3 arms",
	spiral_4: "4 arms",
	spiral_6: "6 arms",
	elliptical: "Elliptical",
	ring: "Ring",
	bar: "Barred",
	cartwheel: "Cartwheel",
	spoked: "Spoked",
	starburst: "Starburst",
}
const shapes = Object.keys(labels) as GalaxyShapeId[]
export const StartScreen: React.FC<StartScreenProps> = ({
	starting,
	error,
	onStart,
}) => {
	const [seed, setSeed] = useState("starreach")
	const [shape, setShape] = useState<GalaxyShapeId>("spiral_2")
	const cycle = (step: number) =>
		setShape(
			shapes[(shapes.indexOf(shape) + step + shapes.length) % shapes.length]!,
		)
	const busy = starting && !error
	return (
		<main className="sr-start">
			<Sky />
			<header>
				<div className="sr-brand">
					<svg viewBox="0 0 44 44" aria-hidden="true">
						<path
							fill="currentColor"
							d="M22 0l4 17 15 5-15 4-4 18-4-18L3 22l15-5z"
						/>
						<ellipse
							cx="22"
							cy="22"
							rx="22"
							ry="10"
							transform="rotate(-42 22 22)"
							stroke="currentColor"
							strokeWidth="1.6"
							fill="none"
						/>
					</svg>
					Starreach
				</div>
				<details>
					<summary>
						Controls <span>?</span>
					</summary>
					<div>
						{[
							["Pan map", "Drag"],
							["Zoom", "Scroll"],
							["Inspect system", "Click star"],
							["Pause or resume", "Space"],
							["Speed", "1 – 4"],
							["Back", "Esc"],
						].map(([label, key]) => (
							<p key={label}>
								{label}
								<kbd>{key}</kbd>
							</p>
						))}
					</div>
				</details>
			</header>
			<form
				onSubmit={(event) => {
					event.preventDefault()
					if (!busy && seed.trim()) onStart({ seed: seed.trim(), shape })
				}}
			>
				<fieldset disabled={busy}>
					<div className="sr-kicker">Observer mode</div>
					<h1>New galaxy</h1>
					<p>Watch AI empires expand, form alliances and go to war.</p>
					<h2 id="shape-title">Galaxy shape</h2>
					<div className="sr-shapes" role="group" aria-labelledby="shape-title">
						{shapes.map((id) => (
							<ActionButton
								key={id}
								aria-pressed={id === shape}
								selected={id === shape}
								onClick={() => setShape(id)}
							>
								<Preview compact shape={id} seed="thumbnail" />
								{labels[id]}
							</ActionButton>
						))}
					</div>
					<label htmlFor="galaxy-seed">Galaxy seed</label>
					<div className="sr-seed">
						<input
							id="galaxy-seed"
							value={seed}
							onChange={(event) => setSeed(event.target.value)}
							autoComplete="off"
							spellCheck={false}
						/>
						<ActionButton
							variant="ghost"
							title="Randomize seed"
							aria-label="Randomize seed"
							onClick={() => setSeed(crypto.randomUUID().slice(0, 8))}
						>
							<svg viewBox="0 0 24 24" aria-hidden="true">
								<path d="M3 6h3c5 0 6 12 11 12h4m-3-3 3 3-3 3M3 18h3q2 0 4-3m4-6q1.5-3 3-3h4m-3-3 3 3-3 3" />
							</svg>
						</ActionButton>
					</div>
					{error && <p role="alert">{error}</p>}
					<ActionButton
						type="submit"
						variant="primary"
						className="sr-launch"
						disabled={busy || !seed.trim()}
					>
						{busy ? "Generating galaxy…" : "Start simulation"}
						<svg viewBox="0 0 24 24" aria-hidden="true">
							<path d="M3 12h17m-7-7 7 7-7 7" />
						</svg>
					</ActionButton>
				</fieldset>
			</form>
			<figure>
				<div className="sr-disc" key={shape}>
					<Preview compact={false} shape={shape} seed={seed.trim()} />
				</div>
				<figcaption>
					<ActionButton
						disabled={busy}
						aria-label="Previous shape"
						onClick={() => cycle(-1)}
					>
						‹
					</ActionButton>
					<div aria-live="polite">
						<small>Galaxy preview</small>
						{shape.startsWith("spiral")
							? labels[shape].replace(" arms", "-arm spiral")
							: labels[shape]}
					</div>
					<ActionButton
						disabled={busy}
						aria-label="Next shape"
						onClick={() => cycle(1)}
					>
						›
					</ActionButton>
				</figcaption>
			</figure>
		</main>
	)
}

