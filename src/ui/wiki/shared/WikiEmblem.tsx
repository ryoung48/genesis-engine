import { toSvg } from "jdenticon"
import { Color, SRGBColorSpace } from "three"
import { uiTokens } from "@/ui/components/tokens"
import { IDENTICON_HERALDRY } from "@/ui/heraldry/identicon"
import type { WikiEmblemProps } from "@/ui/wiki/shared/types"

export function WikiEmblem({ kind, name, color, size }: WikiEmblemProps) {
	const seed = `${kind}:${name}`
	const config = IDENTICON_HERALDRY.configuration({
		name: seed,
		forcedHue:
			new Color(color).getHSL({ h: 0, s: 0, l: 0 }, SRGBColorSpace).h * 360,
	})
	const svg = toSvg(seed, 100, config)
	const radius = kind === "religion" ? uiTokens.radius.pill : uiTokens.radius.sm
	return (
		<img
			alt=""
			style={{ borderColor: color }}
			className={`${size === "header" ? uiTokens.wiki.headerArms : kind === "language" ? uiTokens.wiki.inlineEmblem : uiTokens.wiki.relatedEmblem} ${radius} border`}
			src={`data:image/svg+xml,${encodeURIComponent(svg)}`}
		/>
	)
}
