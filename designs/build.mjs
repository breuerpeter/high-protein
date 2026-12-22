// Isolated design preview. Keep the production build on main.
import { readFileSync, writeFileSync, copyFileSync, mkdirSync } from 'node:fs'

const names = ['pulse', 'tearline', 'vernier', 'glance']
const read = file => readFileSync('designs/' + file, 'utf8')
const drafts = Object.fromEntries(names.map(name => [name, read(name + '/index.html')]))
const font = drafts.pulse.match(/data:font\/woff2;base64,([A-Za-z0-9+/=]+)/)[1]
const license = read('Inter-LICENSE')

if (process.argv[2] === '--standalone') {
  const page = read('index.html')
    .replace("url('inter.woff2')", 'url(data:font/woff2;base64,' + font + ')')
    .replace('const inline = null', () => 'const inline = ' + JSON.stringify(drafts).replaceAll('<', '\\u003c'))
  writeFileSync(process.argv[3] || 'dist/proteinz-designs.html', page + '\n<!--\n' + license + '\n-->\n')
} else {
  mkdirSync('dist', { recursive: true })
  for (const name of names) {
    mkdirSync('dist/' + name, { recursive: true })
    writeFileSync('dist/' + name + '/index.html', drafts[name])
  }
  writeFileSync('dist/inter.woff2', Buffer.from(font, 'base64'))
  for (const file of ['index.html', '_headers', 'Inter-LICENSE']) {
    copyFileSync('designs/' + file, 'dist/' + file)
  }
  copyFileSync('public/_routes.json', 'dist/_routes.json')
}
