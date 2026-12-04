import { cx } from "@/ui/components/lib"
import { uiTokens } from "@/ui/components/tokens"
import { GlyphSvg } from "@/ui/conscript-generator/GlyphSvg"
import type { ScriptLettersProps } from "@/ui/conscript-generator/types"

export function ScriptLetters({ letters }: ScriptLettersProps) {
	return (
		<div
			aria-label="Script letters"
			className={cx(
				uiTokens.generator.scriptAlphabet,
				uiTokens.radius.md,
				uiTokens.border.default,
				uiTokens.surface.panelMuted,
			)}
		>
			{letters.map((letter) => (
				<div
					key={letter.label}
					className={uiTokens.generator.scriptGlyphCell}
					title={letter.label}
				>
					<GlyphSvg
						image={letter.image}
						label={`glyph ${letter.label}`}
						className={uiTokens.generator.scriptGlyph}
					/>
					<span
						aria-hidden="true"
						className={cx(
							"font-mono",
							uiTokens.type.controlSm,
							uiTokens.text.muted,
						)}
					>
						{letter.label}
					</span>
				</div>
			))}
		</div>
	)
}
