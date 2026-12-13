import React from "react"
import { InlineTextButton } from "@/ui/components/primitives/InlineTextButton"
import { ChevronIcon } from "@/ui/components/primitives/icons/ChevronIcon"
import { Surface } from "@/ui/components/primitives/Surface"
import { uiTokens } from "@/ui/components/tokens"

interface WikiPageHeaderProps {
	title: React.ReactNode
	meta: React.ReactNode
	// [JUSTIFICATION] Only entities with a map color supply an accent.
	accent?: string | null
	// [JUSTIFICATION] Top-level pages have no parent to go back to.
	back?: { label: string; onClick: () => void }
	// [JUSTIFICATION] Some pages have no title-row controls.
	action?: React.ReactNode
	// [JUSTIFICATION] Some pages have no metadata-row controls.
	metaAction?: React.ReactNode
}

export const WikiPageHeader: React.FC<WikiPageHeaderProps> = ({
	title,
	meta,
	accent,
	back,
	action,
	metaAction,
}) => (
	<Surface
		tone="overlay"
		radius="md"
		padding="sm"
		className={`${uiTokens.wiki.featureHeader} ${uiTokens.border.inverseStrong}`}
		style={accent ? { borderTopColor: accent } : undefined}
	>
		<header className="min-w-0 space-y-0.5 [overflow-wrap:anywhere]">
			<div className="flex items-start gap-2">
				<h1 className={`min-w-0 flex-1 ${uiTokens.type.heroCompact}`}>
					{title}
				</h1>
				{action ? (
					<div className="flex items-center gap-1 pt-1">{action}</div>
				) : null}
			</div>
			<div
				className={`flex flex-wrap items-baseline gap-x-2 gap-y-0.5 ${uiTokens.text.inverseMuted} ${uiTokens.type.valueSm}`}
			>
				<div className={uiTokens.wiki.headerMeta}>{meta}</div>
				{back || metaAction ? (
					<div className="ml-auto flex min-w-0 max-w-full flex-wrap items-center justify-end gap-x-2 gap-y-0.5">
						{back ? (
							<InlineTextButton
								onClick={back.onClick}
								className={uiTokens.wiki.headerBack}
							>
								<ChevronIcon className="size-3 shrink-0 rotate-90" />
								<span className="min-w-0">{back.label}</span>
							</InlineTextButton>
						) : null}
						{metaAction}
					</div>
				) : null}
			</div>
		</header>
	</Surface>
)
