import {it} from "vitest"
import {writeFileSync} from "node:fs"
import {STARREACH_GENERATION} from "@/model/starreach/generation"
import {TABLES} from "@/model/starreach/tables"
it("sample",()=>{
const classes=new Map(TABLES.planetClasses().classes.map(c=>[c.id,c]))
const drops=new Map(TABLES.deposits().deposits.map(d=>[d.id,d]))
const samples=[]
for (const seed of ["orbits-a","orbits-b","orbits-c"]){
 const {systems:s,bodies:b,deposits:d}=STARREACH_GENERATION.create({seed,shape:"spiral_2"}).worlds
 for(let i=0;i<s.count;i++){
 if(!/^(basic|binary|trinary|asteroid)-/.test(s.template[i])) continue
 const row={planets:0,stars:0,moons:0,rocks:0,deposits:0,yield:0,outer:0,count:s.bodyCount[i],hab:0,blockers:0,districts:0}
 for(let j=s.firstBody[i];j<s.firstBody[i]+s.bodyCount[i];j++){
 const c=classes.get(b.classId[j])!
 if(c.isStar)row.stars++
 else if(c.isAsteroid)row.rocks++
 else if(b.parent[j]>=0&&!classes.get(b.classId[b.parent[j]])?.isStar)row.moons++
 else row.planets++
 if(b.parent[j]<0)row.outer=Math.max(row.outer,b.orbit[j])
 if(c.colonizable){row.hab++;row.blockers+=d.blockers[j].length;row.districts+=d.deposits[j].length;continue}
 for(const id of d.deposits[j]){const drop=drops.get(id);if(drop&&Object.keys(drop.produces).length){row.deposits++;row.yield+=Object.values(drop.produces).reduce((a,b)=>a+b,0)}}
 }
 samples.push(row)
 }}
const out={systems:samples.length}
for(const key of Object.keys(samples[0])){
const v=samples.map(s=>s[key]).sort((a,b)=>a-b)
out[key]=[v.reduce((a,b)=>a+b,0)/v.length,...[.1,.5,.9].map(p=>v[Math.floor(p*v.length)])]}
writeFileSync("stats/orbits.json",JSON.stringify(out))
},90000)
