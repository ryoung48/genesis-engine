import {it} from "vitest"
import {writeFileSync} from "node:fs"
import {STARREACH_GENERATION} from "@/model/starreach/generation"
import {TICK} from "@/model/starreach/tick"
import {REGISTRY} from "@/model/starreach/tick/registry"
import {SECTOR_RECORDS} from "@/model/starreach/sectors/records"
it("two years",()=>{
REGISTRY.installAll()
const state=STARREACH_GENERATION.create({seed:"map-views-a",shape:"spiral_2"})
const homes=state.colonies.filter(c=>c.empire<15 && c.system===state.galaxy.homes[c.empire] && state.empireTypes[c.empire]!.kind==="regular" && state.empireTypes[c.empire]!.origin==="default" && state.species[c.empire]!.archetype==="biological")
const result=[]
for(let year=0;year<=25;year++){
if(year)TICK.advance({state,days:360})
const others=state.colonies.filter(c=>!homes.includes(c)&&homes.some(h=>h.empire===c.empire))
const row=(c:typeof homes[number])=>({id:c.empire,d:{...c.districts},z:Object.values(c.zones).filter(Boolean),b:c.buildings.map(b=>b.id),x:[...state.worlds.deposits.blockers[c.body]!],q:c.queue.map(q=>q.kind+":"+q.target),jobs:c.report.openJobs,minerals:Math.floor(state.stockpiles[c.empire]!.resources.minerals),role:SECTOR_RECORDS.ofColony({state,colony:c.id})?.designation})
result.push({year,homes:homes.map(row),others:others.map(row)})
writeFileSync("stats/sr-final.json",JSON.stringify(result))
}
},1800000)
