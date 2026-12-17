import {execFileSync} from 'node:child_process'
import {mkdirSync} from 'node:fs'
import {resolve} from 'node:path'

const system=process.argv[2] || (process.platform==='win32'?'win':'mac')
const out=resolve('.cache/native/'+system)
mkdirSync(out,{recursive:true})
if(system==='mac'){
  execFileSync('xcrun',['swiftc','-O','-target','arm64-apple-macos14.0','-module-cache-path',resolve('.cache/swiftmodules'),'native/mac/main.swift','-o',out+'/LocalWindow'],{stdio:'inherit'})
} else if(system==='win'){
  execFileSync(process.env.MAITYO_BUILD_DOTNET||'dotnet',['build','native/win/LocalWindow.csproj','--configuration','Release','-o',out,'--nologo','-p:UseSharedCompilation=false','-p:RestoreLockedMode=true'],{stdio:'inherit',env:{...process.env,DOTNET_CLI_TELEMETRY_OPTOUT:'1'}})
} else throw Error('Build for mac or win.')
