import { EntityChip } from "@/ui/components/composites/EntityChip"
import { WikiPageHeader } from "@/ui/components/composites/WikiPageHeader"
import { EmptyState } from "@/ui/components/primitives/EmptyState"
import { Surface } from "@/ui/components/primitives/Surface"
import { uiPalette, uiTokens } from "@/ui/components/tokens"
import type {
	ReligionWikiDirectoryProps,
	ReligionWikiPageProps,
} from "@/ui/wiki/religion/types"
import { WikiSection } from "@/ui/wiki/shared/WikiTimeline"

function ReligionWikiDirectory({
	title,
	entries,
	emptyMessage,
}: ReligionWikiDirectoryProps) {
	return (
		<WikiSection title={title} meta={entries.length || undefined}>
			{entries.length > 0 ? (
				<ul className={uiTokens.wiki.entityList}>
					{entries.map(({ key, ...entry }) => (
						<li key={key}>
							<EntityChip {...entry} />
						</li>
					))}
				</ul>
			) : (
				<EmptyState message={emptyMessage} centered={false} />
			)}
		</WikiSection>
	)
}

export function ReligionWikiPage({ religion }: ReligionWikiPageProps) {
	const hasFamilyVariants = religion.doctrineGroups.some(({ doctrines }) =>
		doctrines.some((doctrine) => doctrine.differsFromFamily),
	)
	return (
		<article className={uiTokens.wiki.page}>
			<WikiPageHeader
				title={religion.name}
				accent={religion.color}
				back={{ label: religion.planetTitle, onClick: religion.onBack }}
				meta={
					<>
						<span className={uiTokens.type.label}>{religion.typeName}</span>
						<span>{religion.familyName}</span>
					</>
				}
			/>

			<Surface tone="panelMuted" radius="xl" padding="sm">
				<div className="space-y-0.5">
					{[
						{
							label: "Virtues",
							traits: religion.virtues,
							color: uiPalette.person.trait.virtue,
						},
						{
							label: "Sins",
							traits: religion.sins,
							color: uiPalette.person.trait.vice,
						},
					].map(({ label, traits, color }) => (
						<section key={label} className={uiTokens.wiki.inlineGroup}>
							<h2 className={uiTokens.type.titleSm}>{label}</h2>
							<ul className={uiTokens.wiki.entityList}>
								{traits.map((trait) => (
									<li key={trait}>
										<EntityChip name={trait} color={color} />
									</li>
								))}
							</ul>
						</section>
					))}
				</div>
			</Surface>
			<WikiSection
				title="Doctrines"
				meta={
					hasFamilyVariants ? (
						<>
							<span className={uiTokens.wiki.variantMark} aria-hidden="true" />{" "}
							Family variant
						</>
					) : null
				}
			>
				<div className="space-y-1.5">
					{religion.doctrineGroups.map(({ title, doctrines }) => (
						<section key={title}>
							<h2 className={`mb-0.5 ${uiTokens.type.titleSm}`}>{title}</h2>
							<dl className={uiTokens.wiki.detailRows}>
								{doctrines.map(({ label, value, differsFromFamily }) => (
									<div key={label} className={uiTokens.wiki.detailRow}>
										<dt className={uiTokens.wiki.detailTerm}>{label}</dt>
										<dd className={uiTokens.wiki.detailValue}>
											{value}
											{differsFromFamily ? (
												<span className="ml-1.5 inline-block">
													<span
														className={uiTokens.wiki.variantMark}
														title="Differs from the family's doctrine"
														aria-hidden="true"
													/>
													<span className="sr-only"> (Family variant)</span>
												</span>
											) : null}
										</dd>
									</div>
								))}
							</dl>
						</section>
					))}
				</div>
			</WikiSection>
			<ReligionWikiDirectory
				title="Related religions"
				entries={religion.siblings}
				emptyMessage="No sibling religions"
			/>
			<ReligionWikiDirectory
				title="Nations"
				entries={religion.nations}
				emptyMessage="No nations hold this religion at the viewed date"
			/>
		</article>
	)
}
