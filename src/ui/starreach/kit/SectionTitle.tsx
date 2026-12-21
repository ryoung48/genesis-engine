import React from "react"
import { uiStarreach } from "@/ui/components/tokens"

export const SectionTitle: React.FC<{ title: string }> = ({ title }) => <h3 className={uiStarreach.sectionTitle}>{title}</h3>

export const PanelTitle: React.FC<{ title: string }> = ({ title }) => <h2 className={uiStarreach.panelTitle}>{title}</h2>
