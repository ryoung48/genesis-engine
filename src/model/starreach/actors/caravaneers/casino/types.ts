import type { CaravanWallet, EmpireRef } from "@/model/starreach/actors/caravaneers/types"

export type PackageParams = EmpireRef & { package: number }

export type WalletRef = EmpireRef & { wallet: CaravanWallet }
