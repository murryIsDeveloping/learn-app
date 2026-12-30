node build.mjs && node -e '
const ids=process.argv.slice(1);const all=["chooser","bonsai-home","bonsai-path","bonsai-finished","bonsai-tree","stages","japan-home","japan-path","japan-finished","japan-stamps","cast"];
const jobs=(ids.length?ids:all).flatMap(i=>["light","dark"].map(t=>({out:`../shots/${i}-${t}.png`,width:960,height:1000,scale:1.5,selector:`#${i}-${t}`})));
if(!ids.length)jobs.push({out:"../shots/grower.png",width:960,height:1000,scale:1.5,selector:"#grower"});
require("fs").writeFileSync("jobs.json",JSON.stringify(jobs))' "$@" && node shot.mjs ../mockups.html "$(cat jobs.json)"
