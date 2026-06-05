import { spawn } from 'node:child_process'
import http from 'node:http'

const isWindows = process.platform === 'win32'
const npmCmd = isWindows ? 'npm.cmd' : 'npm'
const electronCmd = isWindows ? 'npx.cmd' : 'npx'

function run(command, args) {
  return spawn(command, args, {
    stdio: 'inherit',
    shell: isWindows,
    windowsHide: false
  })
}

function runOnce(command, args) {
  return new Promise((resolve, reject) => {
    const child = run(command, args)
    child.on('error', reject)
    child.on('exit', code => {
      if (code === 0) resolve()
      else reject(new Error(`${command} ${args.join(' ')} exited with code ${code}`))
    })
  })
}

function waitForVite(url, timeoutMs = 30000) {
  const startedAt = Date.now()
  return new Promise((resolve, reject) => {
    const check = () => {
      const request = http.get(url, response => {
        response.resume()
        resolve()
      })
      request.on('error', () => {
        if (Date.now() - startedAt > timeoutMs) reject(new Error('Vite dev server chưa sẵn sàng'))
        else setTimeout(check, 500)
      })
      request.setTimeout(1000, () => request.destroy())
    }
    check()
  })
}

const vite = run(npmCmd, ['run', 'dev:renderer'])

try {
  await waitForVite('http://127.0.0.1:5173')
  await runOnce(npmCmd, ['run', 'build:main'])
  const electron = run(electronCmd, ['electron', '.'])
  electron.on('error', error => {
    vite.kill()
    console.error(error.message)
    process.exit(1)
  })
  electron.on('exit', code => {
    vite.kill()
    process.exit(code ?? 0)
  })
} catch (error) {
  vite.kill()
  console.error(error.message)
  process.exit(1)
}
