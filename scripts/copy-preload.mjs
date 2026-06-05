import { mkdirSync, copyFileSync } from 'node:fs'
import { join } from 'node:path'

mkdirSync(join('dist-electron', 'main'), { recursive: true })
copyFileSync(join('src', 'main', 'preload.cjs'), join('dist-electron', 'main', 'preload.cjs'))
