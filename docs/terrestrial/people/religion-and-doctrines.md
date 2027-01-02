# Religions and doctrines

Doctrines are generated lazily, outside the history simulation, from the world's religion types and families (`RELIGION_DOCTRINE.of` in `src/model/people/doctrine`, memoized on the type array). They do not change culture gender systems or any simulation statistic; the world's `religionGender` preference is separate. People read the `marriage_type` option.

## Placement and types

Faiths are placed per province from founding cities and cradles, with forager provinces Animistic until their people [convert](../population/religions.md#placement-and-types) at later tech levels, and folk faiths covering the remaining inhabited land. Each religion has its own type (Animistic, Polytheistic, Dualistic, Monotheistic or Non-theistic) steered so world type shares follow the leading tech level's odds, and every family holds a single type. See [religion placement and types](../population/religions.md#placement-and-types) for the rules and odds. Doctrines do not influence placement.

Faith names use the source province's culture language, so a faith is named in the speech of the place that founded it.

## Family doctrines and religion variation

Each family draws one option in each of fifteen groups, at its dominant type (most members; ties go to the first member's type). Since every family holds one type, that is the type of all its members. Every member shares that baseline:

- Marriage type, divorce, bastardry and consanguinity.
- Homosexuality, adultery, witchcraft and kinslaying.
- Gender and pluralism.
- Head of faith and clerical tradition.
- Pilgrimage, funeral and monasticism.

The source tables are CK3 1.19.0.6 faith counts. An option's probability is `(type count + pooled share) / (type faith total + 1)`: one pseudo-faith distributed according to the pooled frequencies. A shared quantile is used with probability 0.55 for each of adultery, homosexuality and witchcraft, in strict-to-lax order. This preserves each group's marginal distribution while making family conduct doctrines lean together.

In procedural worlds the head of faith has a place on the map: a spiritual head sits at one of the religion's holy sites in its own land, and a temporal head is held by the realm with most of the religion's provinces (see [religions](../population/religions.md#religious-seats)). A religion with no head has neither.

### Head of faith share

After doctrines are rolled, `RELIGION_DOCTRINE.assign` steers `head_of_faith` so exactly `round(0.22 x religions)` religions have a head (spiritual or temporal) and the rest have none. 0.22 is CK3 1.19's 23 of 104 faiths with a head: 21 `religious_head` plus the Papacy and Ecumenical Patriarchate through `head_of_rite`. Religions are ranked by their head weight, the spiritual plus temporal probability of the religion's type from the same smoothed counts as the rolls; ties go first to religions that already rolled a head, then by a seeded hash, then index, so the steering keeps rolled heads wherever the share allows. The top ones keep or take a head, and the rest take none. A religion that gains a head is spiritual or temporal in proportion to its own two weights, drawn from a seeded hash. A religion that gains a temporal head takes lay clergy, and one that loses it redraws clerical tradition from the non-temporal counts. The result is cached in `RELIGION_DOCTRINE.of`, so the people model, the UI and generation see the same doctrine. Forager-only religions count as heads here but get no seat.

Forager religions (those with no settled inhabited province, `HolySites.forager`) always have monasticism Absent, in both `options` and `baselineOptions`. Monasteries need a settled surplus to support people who do not work the land, and 38 of CK3's 39 Animistic faiths already have monasticism Absent. The override runs after the draws, so it does not shift any other religion's rolls; every `RELIGION_DOCTRINE.of` caller passes the forager flags.

Head of faith is resolved before clerical tradition. A temporal head always requires lay clergy. Families without a temporal head draw clerical tradition from counts excluding temporal-head faiths. This constraint also applies after a religion changes its head.

Each religion copies its group's options and independently attempts changes at CK3's per-group rates. A changed option is drawn from the same type's smoothed distribution with the original option removed. Funeral has a zero change rate. A temporal head can force a clerical change or suppress an attempted one. Final differences therefore differ slightly from attempted changes.

`religionDoctrine.options` is a flat religion-by-group `Uint8Array`. `familyOptions` preserves each group's original choices. Both use `RELIGION_DOCTRINE.groups` order. The worker transfers both buffers; the trait lists use structured cloning.

## Virtues and sins

Each family draws three distinct virtues, at its dominant type, from type-specific CK3 religion counts. Each draw excludes the trait and its entire existing personality opposition group. Families then draw three distinct sins, excluding their virtues. With probability 0.82, each sin comes from the corresponding virtue's eligible opposites; otherwise it comes from the eligible sin table. Zero-weight opposite sets are sampled uniformly, so Wrathful can produce Calm even though Calm has no CK3 sin count. An opposite already selected as a sin is excluded from later draws.

Religions share their group's three virtues and three sins. Opposition groups come from `TRAITS.opposites`, shared with personality generation.

## Tenets

Every procedural religion holds exactly three distinct tenets, as every one of CK3 1.19's 104 faiths does. They are assigned once during generation by `RELIGION_TENETS.assign` (the "tenets" stage right after holy sites; Earth imports have none) and stored as `world.religionTenets`: `tenets` is religion by three catalog indices in draw order, and `syncretism` is the target family per religion, or -1. Tenets change no doctrine, virtue, sin, person, nation or map.

**Catalog (65 tenets).** `TENET_CATALOG` in `src/model/history/sim/religion/tenets/catalog` combines four sources, each weighted by `WEIGHTED_SAMPLING.weights` (`(type count + pooled share) / (type total + 1)`, the doctrine smoothing) over all 65 count rows:

- **CK3-attested (47).** CK3 1.19 counts per religion type from the faiths' main rites. Pentarchy is excluded as Earth-specific, Dharmic Pacifism merges into Pacifism, and six tenets keep their mechanic under a neutral name (Waning Age, Patron Devotion, Rite of Perfection, Flawed Creation, Spirit Possession, Religious Law).
- **Syncretism (1).** The sum of CK3's five syncretism tenets, 5 / 1 / 5 / 5 / 0 over the five types (16 slots), replaces the five real-religion versions.
- **Generic CK3 tenets no faith uses (11) and original belief patterns (3).** These 14 have no attested count, so each gets a prior of one faith-use, split by CK3's faiths per type (38 / 9 / 12 / 37 / 8 of 104). One use equals CK3's rarest attested tenets, so none is more common than a tenet CK3 attests. The other 32 unused CK3 tenets are Christian-only or tied to a real tradition and are left out.
- **Homeland (3).** Sea Worship, Sacred Hunt and Animal Totems use the counts of Sacred Mountains, 2 / 3 / 0 / 0 / 0: CK3's only landform tenet, a sacred-place tenet used by 5 of 104 faiths, all Animistic or Polytheistic. A homeland tenet is a candidate only while its rule holds: at least half of the religion's holy sites have ocean access (Sea Worship), foraging is more than half of the religion's population (Sacred Hunt), or foraging plus herding is (Animal Totems). Population shares are summed over the religion's provinces from way-of-life `forage` and `herd`, weighted by province population. Half is a plain majority: a feature that defines a faith should describe most of its places or people.

No tenet label, description or rule names a real religion, church, scripture or place; descriptions are original one-sentence statements of what believers hold.

**Syncretism.** A religion is eligible when its inhabited provinces share a province-adjacency edge with an inhabited province of a religion in another family. The target is the family with the most such edges, ties to the lower family index, so a syncretic religion always names a real neighbour; an isolated religion is never syncretic. The label reads "Syncretism (X family)" using the wiki's family name.

**Draw.** Each religion draws on its own, at its own type, without replacement, with `WEIGHTED_SAMPLING.pick`; the seed is `seed + 7429 + religion * 8191` and exactly three values are consumed. Candidates exclude a tenet already held, one exclusive with a held tenet, one whose doctrine or type condition fails against the religion's final options (after head steering), and a homeland tenet or syncretism whose eligibility rule fails. Exclusive pairs are CK3's `can_pick` tenet terms (for example Pacifism with Human Sacrifice, Communion with Sacred Lies, Asceticism with Hedonism) plus a few of ours. Doctrine conditions are CK3's `doctrine:` terms mapped onto the doctrine groups (Communion needs a head of faith, Adaptability needs pluralism, Natural Primitivism needs non-criminal conduct doctrines, Patron Devotion and Household Gods exclude Monotheistic) plus ours (Polyamory needs accepted adultery, Syncretism excludes fundamentalist pluralism). Independent draws are used because CK3 faiths of one type share 0.635 tenets per pair within a religion and 0.607 across religions (271 and 1,228 pairs), so type alone explains the sharing.

## Source and determinism

`scripts/ck3/religion-doctrine-counts.py <CK3>/game/common/religion` regenerates the tables, flip rates and conduct correlations. Religions map to Dualistic for dualism and Zoroastrianism, Non-theistic for Buddhism/Jainism/Taoism/Confucianism, Monotheistic for a monotheist default, Animistic for unreformed polytheist religions, and Polytheistic otherwise.

Faith options combine religion defaults, faith overrides and main-rite overrides. Adultery takes the stricter men's/women's option. Virtuous witchcraft merges into accepted, dynasty-wide kinslaying into extended-family crime, dynastic consanguinity into restricted and mandatory Hajj into mandatory. Earth-specific, special and non-creatable groups and sacraments are excluded; tenets are read separately below.

`scripts/measure-ck3-tenets.py <CK3>/game` reproduces the tenet counts: each faith's tenets are those of its main rite in `common/religion/rite_types` (a faith without one uses the rite whose `faith` names it), plus the base-game `fallback_tenet` of each `tenet_selection_pair`, and it prints the `can_pick` terms of the generic tenets and writes `stats/ck3/tenets.json`. The tenet stream, salt 7429 with the same stride, takes three draws per religion.

The three assignment streams have salts 7411, 7412 and 7413, with family/religion stride 8191. Family draws consume one shared quantile plus two draws per doctrine group; religion changes consume two per group; traits consume three virtue draws and two per sin. Conditional choices retain the fixed draw counts. No engine stream is advanced.

## Availability and wiki

Doctrines exist for every procedural world that has religion types and families, and are computed on first use. Earth imports have none. The religion wiki opens from the Religion row of a person page, religion segments in nation and organization charts, and religion mentions in nation and organization timelines. It shows the name, type, family, sibling religions, all fifteen doctrines with differences marked against the baseline row of the religion's family, virtues and sins, and the nations holding it at the viewed date. A Tenets row sits above Virtues, one chip per tenet in draw order, each with its one-sentence description as a hover tooltip; worlds without tenets show no row.

## Effect on people

`marriage_type` is read for a man's home province religion in the 25-year frame at the time. Monogamy gives one spouse at a time. Polygamy lets a man aged 18–69 take additional wives, and concubines lets him keep concubines, up to a count set by his standing (nothing, county, duchy, kingdom, empire, hegemony: 0, 0, 1, 2, 3, 3; only rulers have standing, read from the titles their realm holds). Each eligible man seeks with chance 0.35 a year. See [families](families.md#plural-wives-and-concubines). `consanguinity` sets which marriages between relatives are possible ([families](families.md#marriages-between-relatives)). The other eleven doctrine groups, virtues, sins and tenets have no effect on generated people (tenets do shape the [army](../politics/army-makeup.md) and [fleet makeup](../politics/fleet-makeup.md) shown on the nation page); same-sex marriage stays disabled.

## Verification

`people-query.smoke.test.ts` checks that every religion has a marriage type and that plural wives and concubines occur.
