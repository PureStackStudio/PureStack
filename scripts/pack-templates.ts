import { cp, lstat, mkdtemp, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import {
  fetchTemplate,
  unpackTemplate,
} from '../packages/purestack/src/init/template'
import { workspaceManifestPaths } from './workspaces'

/** Check explicitly listed files against the archive, including dotfiles. */
async function verifyExplicitFiles(directory: string, unpacked: string) {
  const manifest = JSON.parse(
    await readFile(path.join(directory, 'package.json'), 'utf8'),
  ) as { files: string[] }
  for (const file of manifest.files) {
    const source = path.join(directory, file)
    const info = await lstat(source).catch((error: NodeJS.ErrnoException) => {
      if (error.code === 'ENOENT') return undefined
      throw error
    })
    if (!info?.isFile()) continue
    const packed = await readFile(path.join(unpacked, file)).catch(
      (error: NodeJS.ErrnoException) => {
        if (error.code === 'ENOENT') return undefined
        throw error
      },
    )
    if (!packed?.equals(await readFile(source)))
      throw new Error(`Template archive did not preserve ${file}.`)
  }
}

/** npm packs templates; verify their declared files before replacing the artifact. */
export async function packTemplate(directory: string) {
  const temporary = await mkdtemp(
    path.join(tmpdir(), 'purestack-template-pack-'),
  )
  try {
    const archive = await fetchTemplate(directory, temporary, directory)
    const unpacked = path.join(temporary, 'unpacked')
    await unpackTemplate(archive, unpacked)
    await verifyExplicitFiles(directory, unpacked)
    const destination = path.join(directory, 'package.tgz')
    await cp(archive, destination)
    console.log(`Template archive generated in ${destination}`)
    return destination
  } finally {
    await rm(temporary, { recursive: true, force: true })
  }
}

async function main() {
  for (const file of workspaceManifestPaths()) {
    const manifest: unknown = JSON.parse(await readFile(file, 'utf8'))
    if (
      manifest &&
      typeof manifest === 'object' &&
      'purestackTemplate' in manifest &&
      manifest.purestackTemplate === true
    )
      await packTemplate(path.resolve(path.dirname(file)))
  }
}

if (
  process.argv[1] &&
  path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  main().catch((error: unknown) => {
    console.error(error instanceof Error ? error.message : error)
    process.exitCode = 1
  })
}
