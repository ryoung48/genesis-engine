import { cx } from "@/ui/components/lib"
import { Button } from "@/ui/components/primitives/Button"
import { uiTokens } from "@/ui/components/tokens"
import { ScriptLetters } from "@/ui/conscript-generator/ScriptLetters"
import { ScriptPreview } from "@/ui/conscript-generator/ScriptPreview"
import { useConscriptGenerator } from "@/ui/conscript-generator/useConscriptGenerator"
import { CONSCRIPT } from "@/ui/conscripts"

export function ConscriptGenerator() {
	const {
		seed,
		style,
		script,
		text,
		preview,
		caption,
		setSeed,
		randomize,
		setStyle,
		setText,
	} = useConscriptGenerator()
	return (
		<main className={uiTokens.generator.page}>
			<div className={uiTokens.generator.scriptLayout}>
				<h1 className={uiTokens.generator.scriptTitle}>Fictional scripts</h1>
				<div
					className={cx(
						uiTokens.generator.scriptPanel,
						uiTokens.radius.lg,
						uiTokens.border.default,
						uiTokens.surface.panel,
					)}
				>
					<div className={uiTokens.generator.toolbar}>
						<label className={uiTokens.generator.field}>
							Seed
							<input
								className={uiTokens.generator.input}
								value={seed}
								onChange={(event) => setSeed(event.target.value)}
							/>
						</label>
						<label className={uiTokens.generator.field}>
							Family
							<select
								className={uiTokens.generator.input}
								value={style}
								onChange={(event) => setStyle(event.target.value)}
							>
								<option value="all">Any family</option>
								{CONSCRIPT.styles.map((entry) => (
									<option key={entry.value} value={entry.value}>
										{entry.label}
									</option>
								))}
							</select>
						</label>
						<Button size="md" selected onClick={randomize}>
							Randomize
						</Button>
					</div>
					<div className={uiTokens.generator.field}>
						<p className={uiTokens.type.title}>
							{script.name} · {script.label}
						</p>
						<p className={cx(uiTokens.type.valueSm, uiTokens.text.muted)}>
							Cues: {script.cues} · {script.traits.join(" · ")}
						</p>
					</div>
					<ScriptLetters letters={script.letters} />
					<label className={uiTokens.generator.field}>
						Text
						<input
							className={uiTokens.generator.input}
							value={text}
							maxLength={400}
							onChange={(event) => setText(event.target.value)}
						/>
					</label>
					<ScriptPreview image={preview} caption={caption} />
				</div>
			</div>
		</main>
	)
}
