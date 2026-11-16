import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { c, x } from 'tar'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import * as templates from '../packages/purestack/src/init/template'
import { packTemplate } from './pack-templates'

const temporaryRoot = path.resolve(import.meta.dirname, '../.tmp')
const rules = 'custom-build/\n.env.*\n!.env.sample\n'
const yarnConfig = 'nodeLinker: node-modules\n'
let temporary: string
let source: string

beforeEach(async () => {
  await mkdir(temporaryRoot, { recursive: true })
  temporary = await mkdtemp(path.join(temporaryRoot, 'template-pack-test-'))
  // Keep npm and the packer's staging directory within the disposable fixture.
  for (const name of ['TEMP', 'TMP', 'TMPDIR']) vi.stubEnv(name, temporary)
  vi.stubEnv('npm_config_cache', path.join(temporary, 'npm-cache'))
  vi.stubEnv('npm_config_logs_dir', path.join(temporary, 'npm-logs'))
  vi.spyOn(console, 'log').mockImplementation(() => {})
  source = path.join(temporary, 'source')
  await mkdir(path.join(source, 'template'), { recursive: true })
  await writeFile(
    path.join(source, 'package.json'),
    JSON.stringify({
      name: '@purestack/template-pack-test',
      version: '1.0.0',
      purestackTemplate: true,
      files: [
        'template',
        'template/.gitignore.template',
        'template/.yarnrc.yml',
      ],
    }),
  )
  await writeFile(path.join(source, 'template/.gitignore.template'), rules)
  await writeFile(path.join(source, 'template/.yarnrc.yml'), yarnConfig)
})

afterEach(async () => {
  vi.restoreAllMocks()
  vi.unstubAllEnvs()
  expect(path.dirname(temporary)).toBe(temporaryRoot)
  await rm(temporary, { recursive: true, force: true })
})

describe('template packaging', () => {
  it('preserves explicitly listed project files in the npm archive', async () => {
    const archive = await packTemplate(source)
    expect(archive).toBe(path.join(source, 'package.tgz'))
    const unpacked = path.join(temporary, 'unpacked')
    await mkdir(unpacked)
    await x({ file: archive, cwd: unpacked, strip: 1 })
    expect(
      await readFile(
        path.join(unpacked, 'template/.gitignore.template'),
        'utf8',
      ),
    ).toBe(rules)
    expect(
      await readFile(path.join(unpacked, 'template/.yarnrc.yml'), 'utf8'),
    ).toBe(yarnConfig)
  }, 20_000)

  it('rejects a missing declared file without replacing the previous artifact', async () => {
    const previous = path.join(source, 'package.tgz')
    await writeFile(previous, 'previous artifact')
    const archive = path.join(temporary, 'incomplete.tgz')
    await c(
      {
        file: archive,
        gzip: true,
        cwd: source,
        prefix: 'package',
        filter: (file) => path.basename(file) !== '.gitignore.template',
      },
      ['package.json', 'template'],
    )
    vi.spyOn(templates, 'fetchTemplate').mockResolvedValue(archive)
    await expect(packTemplate(source)).rejects.toThrow(
      'Template archive did not preserve template/.gitignore.template.',
    )
    expect(await readFile(previous, 'utf8')).toBe('previous artifact')
  })
})
