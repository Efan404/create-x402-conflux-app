import fs from 'node:fs'
import path from 'node:path'

const TEXT_EXTENSIONS = new Set([
  '.ts', '.tsx', '.js', '.jsx', '.json', '.md', '.txt',
  '.yaml', '.yml', '.toml', '.env', '.gitignore', '.sol',
  '.css', '.html', '.sh', '.mjs', '.cjs',
])

export function isTextFile(filePath: string): boolean {
  const ext = path.extname(filePath)
  if (TEXT_EXTENSIONS.has(ext)) return true
  // Files without extensions (like .gitignore, .env.example) are text
  const basename = path.basename(filePath)
  if (basename.startsWith('.') || basename.includes('.example')) return true
  return false
}

export function substituteVars(
  content: string,
  vars: Record<string, string>,
): string {
  let result = content
  for (const [key, value] of Object.entries(vars)) {
    result = result.replaceAll(`{{${key}}}`, value)
  }
  return result
}

export function copyDir(src: string, dest: string): void {
  fs.mkdirSync(dest, { recursive: true })
  const entries = fs.readdirSync(src, { withFileTypes: true })

  for (const entry of entries) {
    const srcPath = path.join(src, entry.name)
    const destPath = path.join(dest, entry.name)

    if (entry.isDirectory()) {
      copyDir(srcPath, destPath)
    } else {
      fs.copyFileSync(srcPath, destPath)
    }
  }
}

export function substituteInDir(
  dir: string,
  vars: Record<string, string>,
): void {
  const entries = fs.readdirSync(dir, { withFileTypes: true })

  for (const entry of entries) {
    const fullPath = path.join(dir, entry.name)

    if (entry.isDirectory()) {
      substituteInDir(fullPath, vars)
    } else if (isTextFile(fullPath)) {
      const content = fs.readFileSync(fullPath, 'utf-8')
      const substituted = substituteVars(content, vars)
      if (substituted !== content) {
        fs.writeFileSync(fullPath, substituted)
      }
    }
  }
}
