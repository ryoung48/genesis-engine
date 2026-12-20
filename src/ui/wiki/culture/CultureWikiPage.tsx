import { FloatingTooltip } from "@/ui/components/composites/FloatingTooltip"
import { WikiPageHeader } from "@/ui/components/composites/WikiPageHeader"
import { Surface } from "@/ui/components/primitives/Surface"
import { uiTokens } from "@/ui/components/tokens"
import type { CultureWikiPageProps } from "@/ui/wiki/culture/types"
import { WikiDirectory } from "@/ui/wiki/shared/WikiDirectory"
import { WikiEmblem } from "@/ui/wiki/shared/WikiEmblem"
import { WikiHelpTermRow } from "@/ui/wiki/shared/WikiHelpTermRow"

export function CultureWikiPage({ culture }: CultureWikiPageProps) {
	const { language } = culture
	return (
		<article className={uiTokens.wiki.page}>
			<WikiPageHeader
				title={culture.name}
				accent={culture.color}
				crest={
					<WikiEmblem
						kind="culture"
						size="header"
						color={culture.color}
						name={culture.name}
					/>
				}
				back={{ label: culture.planetTitle, onClick: culture.onBack }}
				meta={<span>{culture.heritageName}</span>}
			/>
			<Surface tone="panelMuted" radius="xl" padding="sm">
				<div className="space-y-0.5">
					<WikiHelpTermRow title="Ethos" terms={culture.ethos} />
					{language.name ? (
						<section className={uiTokens.wiki.inlineGroup}>
							<h2 className={uiTokens.type.titleSm}>Language</h2>
							<p className={uiTokens.wiki.entityList}>
								<span className="inline-flex items-center gap-1">
									<WikiEmblem
										kind="language"
										size="inline"
										name={language.name}
										color={language.color}
									/>
									{language.adopted ? (
										<FloatingTooltip
											content={
												<span className={uiTokens.wiki.helpTooltip}>
													Adopted from the {language.name} heritage. The{" "}
													{culture.heritageName} has a language of its own.
												</span>
											}
										>
											<span
												className={`${uiTokens.wiki.adoptedMark} ${uiTokens.wiki.helpTerm}`}
												style={{ color: language.color }}
												role="img"
												aria-label="Adopted language"
											>
												≠
											</span>
										</FloatingTooltip>
									) : null}
									{language.name}
								</span>
							</p>
						</section>
					) : null}
					<WikiHelpTermRow title="Traditions" terms={culture.traditions} />
				</div>
			</Surface>
			<WikiDirectory
				emblem="culture"
				title="Related cultures"
				entries={culture.siblings}
				emptyMessage="No sibling cultures"
			/>
		</article>
	)
}
