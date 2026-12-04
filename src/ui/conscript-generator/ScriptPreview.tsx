import { cx } from "@/ui/components/lib"
import { uiTokens } from "@/ui/components/tokens"
import { GlyphSvg } from "@/ui/conscript-generator/GlyphSvg"
import type { ScriptPreviewProps } from "@/ui/conscript-generator/types"

export function ScriptPreview({ image, caption }: ScriptPreviewProps) {
	if (!image)
		return <p className={uiTokens.text.muted}>Enter text to preview.</p>
	return (
		<figure
			className={cx(
				uiTokens.generator.scriptPreview,
				uiTokens.radius.md,
				uiTokens.border.default,
				uiTokens.surface.panelMuted,
			)}
		>
			<GlyphSvg
				image={image}
				label="Script preview"
				className={uiTokens.generator.scriptPreviewText}
			/>
			<figcaption className={cx("font-mono", uiTokens.text.muted)}>
				{caption}
			</figcaption>
		</figure>
	)
}
