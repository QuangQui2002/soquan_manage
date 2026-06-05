import { existsSync, readdirSync, rmSync } from 'node:fs'
import { join } from 'node:path'

const releaseDir = join(process.cwd(), 'release')
const keepFile = 'SoQuan.exe'

if (!existsSync(releaseDir)) process.exit(0)

for (const entry of readdirSync(releaseDir, { withFileTypes: true })) {
  if (entry.name === keepFile) continue
  rmSync(join(releaseDir, entry.name), { recursive: true, force: true })
}

console.log(`Cleaned release folder. Kept ${keepFile}.`)
