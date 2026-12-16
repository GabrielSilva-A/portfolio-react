const {readdirSync}=require('node:fs');
const {join}=require('node:path');
const {spawnSync}=require('node:child_process');
function walk(dir){
 return readdirSync(dir,{withFileTypes:true}).flatMap(entry=>{
  const file=join(dir,entry.name);
  return entry.isDirectory()?walk(file):/\.(js|cjs|mjs)$/.test(entry.name)?[file]:[];
 });
}
const files=walk(__dirname);
for(const file of files){
 const result=spawnSync(process.execPath,['--check',file],{stdio:'inherit'});
 if(result.error||result.status!==0){
  console.error('Syntax check failed:',file);
  process.exit(1);
 }
}
console.log('Syntax OK: '+files.length+' scripts');
