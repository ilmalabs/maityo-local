import {app} from 'electron'
import {prepare,launch} from './application.mjs'
prepare()
if (!app.requestSingleInstanceLock()) app.quit()
else launch().catch(()=>{console.error('MAITYO Local failed to start. Check the installation.');app.exit(1)})
