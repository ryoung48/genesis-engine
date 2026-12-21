import {
	mdiAccount, mdiBiohazard, mdiBird, mdiBug, mdiCog, mdiDiamondStone, mdiFish,
	mdiMushroom, mdiPaw, mdiRobot, mdiSkull, mdiSnail, mdiSnake, mdiSprout, mdiVolcano,
} from "@mdi/js"
import { cx } from "@/ui/components/lib"
import type { ReportIconProps } from "./types"

export const phenotypeIcons: Record<string, string> = {
	aquatic: mdiFish,
	arthropoid: mdiBug,
	avian: mdiBird,
	fungoid: mdiMushroom,
	humanoid: mdiAccount,
	infernal: mdiVolcano,
	lithoid: mdiDiamondStone,
	machine: mdiRobot,
	mammalian: mdiPaw,
	molluscoid: mdiSnail,
	necroid: mdiSkull,
	plantoid: mdiSprout,
	reptilian: mdiSnake,
	robot: mdiCog,
	toxoid: mdiBiohazard,
}

export function ReportIcon({ path, color }: ReportIconProps) {
	return (
		<svg className={cx("size-4 shrink-0", color)} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
			<path d={path} fillRule="evenodd" />
		</svg>
	)
}
