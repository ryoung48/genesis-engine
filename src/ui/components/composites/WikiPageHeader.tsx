import React, { useContext } from "react"
import {
	WikiCloseButton,
	WikiCloseContext,
} from "@/ui/components/composites/WikiCloseButton"
import { InlineTextButton } from "@/ui/components/primitives/InlineTextButton"
import { Surface } from "@/ui/components/primitives/Surface"
import { uiTokens } from "@/ui/components/tokens"

interface WikiPageHeaderProps {
	title: React.ReactNode
	meta: React.ReactNode
	// [JUSTIFICATION] Only entities with a map color supply an accent.
	accent?: string | null
	// [JUSTIFICATION] Only realms have arms to show beside the name.
	crest?: React.ReactNode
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
	crest,
	back,
	action,
	metaAction,
}) => {
	const close = useContext(WikiCloseContext)
	return (
		<Surface
			tone="overlay"
			radius="md"
			padding="sm"
			className={`${uiTokens.wiki.featureHeader} ${uiTokens.border.inverseStrong}`}
			style={accent ? { borderTopColor: accent } : undefined}
		>
			<header className="flex min-w-0 items-center gap-2 [overflow-wrap:anywhere]">
				{crest}
				<div className="min-w-0 flex-1 space-y-0.5">
					<div className="flex items-start gap-2">
						<h1 className={`min-w-0 flex-1 ${uiTokens.type.heroCompact}`}>
							{title}
						</h1>
						{action || close ? (
							<div className="flex items-center gap-1 pt-1">
								{action}
								{close ? <WikiCloseButton onClick={close} /> : null}
							</div>
						) : null}
					</div>
					<div
						className={`flex flex-wrap items-baseline gap-x-2 gap-y-0.5 ${uiTokens.text.inverseMuted} ${uiTokens.type.valueSm}`}
					>
						<div className={uiTokens.wiki.headerMeta}>
							{meta}
							{back ? (
								<>
									<span aria-hidden="true">·</span>
									<InlineTextButton
										onClick={back.onClick}
										className={uiTokens.wiki.headerBack}
									>
										{back.label}
									</InlineTextButton>
								</>
							) : null}
						</div>
						{metaAction ? (
							<div className="ml-auto flex min-w-0 max-w-full flex-wrap items-center justify-end gap-x-2 gap-y-0.5">
								{metaAction}
							</div>
						) : null}
					</div>
				</div>
			</header>
		</Surface>
	)
}
