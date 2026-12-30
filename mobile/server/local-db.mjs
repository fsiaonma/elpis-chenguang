import { DatabaseSync } from 'node:sqlite'
import { readdirSync, readFileSync } from 'node:fs'
export function localDB(file) {
  const db = new DatabaseSync(file)
  const dir = new URL('../../mobile-site/drizzle/', import.meta.url)
  const rev = Number(db.prepare('PRAGMA user_version').get().user_version)
  const files = readdirSync(dir)
    .filter((f) => f.endsWith('.sql'))
    .sort()
  for (let i = rev; i < files.length; i++) {
    db.exec(
      'BEGIN;\n' +
        readFileSync(new URL(files[i], dir), 'utf8') +
        '\nPRAGMA user_version = ' +
        (i + 1) +
        '; COMMIT;',
    )
  }
  return {
    prepare(sql) {
      const stmt = db.prepare(sql)
      let args = []
      return {
        bind(...values) {
          args = values
          return this
        },
        run() {
          return stmt.run(...args)
        },
        all() {
          return { results: stmt.all(...args) }
        },
      }
    },
    batch(queries) {
      return queries.map((q) => q.all())
    },
  }
}
