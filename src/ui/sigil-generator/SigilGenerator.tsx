import { Link } from "react-router-dom"
import { APP_PATHS } from "@/app-routes"
import { cx } from "@/ui/components/lib"
import { Button } from "@/ui/components/primitives/Button"
import { Surface } from "@/ui/components/primitives/Surface"
import { uiTokens } from "@/ui/components/tokens"
import { SIGIL_GENERATOR } from "@/ui/heraldry/sigil/generator"
import { useSigilGenerator } from "@/ui/sigil-generator/useSigilGenerator"

export function SigilGenerator() {
	const {
		seed,
		family,
		complexity,
		root,
		count,
		stroke,
		previews,
		updateQuery,
		resample,
	} = useSigilGenerator()
	return (
		<main className={cx(uiTokens.generator.page, uiTokens.surface.canvas)}>
			<header className={uiTokens.generator.header}>
				<div>
					<h1 className={uiTokens.type.hero}>Sigil generator</h1>
					<p className={cx(uiTokens.type.value, uiTokens.text.muted)}>
						Explore symbols for religions, assembled from branching geometric
						shapes.
					</p>
				</div>
				<Link
					to={APP_PATHS.tectonicLab}
					className={cx(uiTokens.type.control, uiTokens.text.muted)}
				>
					Back to map
				</Link>
			</header>
			<Surface
				padding="lg"
				borderTone="default"
				className={uiTokens.generator.toolbar}
			>
				<label className={uiTokens.generator.field}>
					<span className={uiTokens.type.label}>Seed</span>
					<input
						aria-label="Seed"
						value={seed}
						onChange={(event) =>
							updateQuery({ key: "seed", value: event.target.value })
						}
						className={cx(uiTokens.generator.input, uiTokens.type.value)}
					/>
				</label>
				<label className={uiTokens.generator.field}>
					<span className={uiTokens.type.label}>Family seed (optional)</span>
					<input
						aria-label="Family seed"
						value={family}
						onChange={(event) =>
							updateQuery({ key: "family", value: event.target.value })
						}
						className={cx(uiTokens.generator.input, uiTokens.type.value)}
					/>
				</label>
				<label className={uiTokens.generator.field}>
					<span className={uiTokens.type.label}>Complexity</span>
					<select
						aria-label="Complexity"
						value={complexity}
						onChange={(event) =>
							updateQuery({ key: "complexity", value: event.target.value })
						}
						className={cx(uiTokens.generator.input, uiTokens.type.value)}
					>
						<option value="simple">Simple</option>
						<option value="regular">Regular</option>
						<option value="complex">Complex</option>
					</select>
				</label>
				<label className={uiTokens.generator.field}>
					<span className={uiTokens.type.label}>Base shape</span>
					<select
						aria-label="Base shape"
						value={root}
						onChange={(event) =>
							updateQuery({ key: "root", value: event.target.value })
						}
						className={cx(uiTokens.generator.input, uiTokens.type.value)}
					>
						<option value="mixed">Mixed shapes</option>
						{SIGIL_GENERATOR.motifs.map((motif) => (
							<option key={motif.id} value={motif.id}>
								{motif.label}
							</option>
						))}
					</select>
				</label>
				<label className={uiTokens.generator.field}>
					<span className={uiTokens.type.label}>Preview</span>
					<select
						aria-label="Preview"
						value={count}
						onChange={(event) =>
							updateQuery({ key: "count", value: event.target.value })
						}
						className={cx(uiTokens.generator.input, uiTokens.type.value)}
					>
						<option value="1">Single sigil</option>
						<option value="9">9 sigils</option>
						<option value="49">49 sigils</option>
					</select>
				</label>
				<label className={uiTokens.generator.field}>
					<span className={uiTokens.type.label}>Line weight</span>
					<select
						aria-label="Line weight"
						value={stroke}
						onChange={(event) =>
							updateQuery({ key: "stroke", value: event.target.value })
						}
						className={cx(uiTokens.generator.input, uiTokens.type.value)}
					>
						<option value="0.025">Fine</option>
						<option value="0.04">Regular</option>
						<option value="0.06">Bold</option>
					</select>
				</label>
				<Button size="md" selected onClick={resample}>
					Resample sigils
				</Button>
			</Surface>
			<p
				role="status"
				className={cx(uiTokens.type.valueSm, uiTokens.text.muted)}
			>
				{count} {count === 1 ? "sample" : "samples"} · Same seed and settings
				reproduce the same sigils. Save the URL to return to this batch.
			</p>
			<section
				className={
					count === 1 ? uiTokens.generator.singleGrid : uiTokens.generator.grid
				}
				aria-label="Generated sigils"
			>
				{previews.map(({ design, imageUrl }, index) => (
					<Surface
						key={design.seed}
						padding="lg"
						borderTone="default"
						className={uiTokens.generator.card}
					>
						<img
							src={imageUrl}
							alt={`${design.root} sigil, sample ${index + 1}`}
							className={
								count === 1
									? uiTokens.generator.largePreview
									: uiTokens.generator.preview
							}
						/>
						<div className={uiTokens.generator.caption}>
							<p className={uiTokens.type.title}>
								{
									SIGIL_GENERATOR.motifs.find(
										(motif) => motif.id === design.root,
									)?.label
								}
							</p>
							<p className={cx(uiTokens.type.valueSm, uiTokens.text.muted)}>
								Sample {index + 1} · {design.parts.length} parts
							</p>
							<a
								href={imageUrl}
								download={`sigil-${design.root}-${index + 1}.svg`}
								className={cx(uiTokens.type.control, uiTokens.text.muted)}
							>
								Download SVG
							</a>
						</div>
					</Surface>
				))}
			</section>
			<p className={cx(uiTokens.type.valueSm, uiTokens.text.muted)}>
				Based on the recursive shape-composition method in{" "}
				<a href="https://watabou.itch.io/sigil-generator">
					Watabou’s Sigil Generator
				</a>
				.
			</p>
		</main>
	)
}
