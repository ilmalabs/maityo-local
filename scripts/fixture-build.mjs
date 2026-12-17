import {execFileSync} from 'node:child_process'
import {mkdirSync,writeFileSync} from 'node:fs'
import {resolve,join} from 'node:path'
if(process.platform==='darwin'){
  const root=resolve('.cache/QA Window.app/Contents')
  const exe=join(root,'MacOS','Fixture')
  mkdirSync(join(root,'MacOS'),{recursive:true})
  writeFileSync(join(root,'Info.plist'),'<?xml version="1.0" encoding="UTF-8"?><plist version="1.0"><dict><key>CFBundleIdentifier</key><string>dev.maityo.fixture-check</string><key>CFBundleName</key><string>Practice Fixture</string><key>CFBundleExecutable</key><string>Fixture</string><key>CFBundlePackageType</key><string>APPL</string><key>CFBundleVersion</key><string>1</string></dict></plist>')
  execFileSync('xcrun',['swiftc','-O','-module-cache-path',resolve('.cache/swiftmodules'),'scripts/Fixture.swift','-o',exe],{stdio:'inherit'})
  execFileSync('codesign',['-s','-','--force',resolve('.cache/QA Window.app')],{stdio:'inherit'})
}
if(process.platform==='win32'||process.argv.includes('--win')){
  execFileSync(process.env.MAITYO_BUILD_DOTNET||'dotnet',['build','scripts/QAWindow/Fixture.csproj','--configuration','Release','-o',resolve('.cache'),'--nologo','-p:UseSharedCompilation=false','-p:RestoreLockedMode=true'],{stdio:'inherit'})
}
