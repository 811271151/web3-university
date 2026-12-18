import { spawnSync } from 'node:child_process'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..')
const bundled=path.join(root,'node_modules','node-win-x64','bin','node.exe')
const currentMajor=Number(process.versions.node.split('.')[0])
const runtime=process.platform==='win32'&&currentMajor<24?bundled:process.execPath
const raw=process.argv.slice(2)
const args=raw[0]==='--test'?['--test',...raw.slice(1)]:raw
const result=spawnSync(runtime,args,{cwd:root,env:process.env,stdio:'inherit',windowsHide:true})
if(result.error){console.error(`Cannot start ${runtime}. Run npm install to install Node.js 24.`);process.exit(1)}
if(result.signal){console.error(`Node.js stopped by ${result.signal}.`);process.exit(1)}
process.exit(result.status??1)
