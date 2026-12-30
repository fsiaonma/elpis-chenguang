import { sqliteTable, integer, text, index } from 'drizzle-orm/sqlite-core'
export const trials = sqliteTable(
  'trials',
  {
    trial: text().primaryKey(),
    visitor: text().notNull(),
    day: integer().notNull(),
    scope: text().notNull(),
    rev: integer().notNull(),
    mode: text().notNull(),
    guess: integer().notNull(),
    verdict: text().notNull(),
    changed: integer().notNull(),
    made: integer().notNull(),
    copied: integer().notNull(),
    opened: integer().notNull(),
    art: text().notNull(),
    words: text().notNull(),
    intent: text().notNull(),
    reason: text().notNull(),
  },
  (t) => [index('by_scope_day').on(t.scope, t.day), index('by_day').on(t.day)],
)

export const journeys = sqliteTable(
  'journeys',
  {
    id: integer().primaryKey({ autoIncrement: true }),
    flow: text().unique().notNull(),
    visitor: text().notNull(),
    day: integer().notNull(),
    channel: text().notNull(),
    kind: text().notNull(),
    step: integer().notNull(),
    qa: integer().notNull(),
  },
  (t) => [index('journey_period').on(t.qa, t.day, t.visitor), index('journey_cleanup').on(t.day)],
)

export const libraries = sqliteTable('merchant_libraries', {
  owner: text().primaryKey(),
  revision: integer().notNull(),
  updated: integer().notNull(),
  manifest: text().notNull(),
})

export const backupLimits = sqliteTable('backup_limits', {
  slot: text().primaryKey(),
  expires: integer().notNull(),
  used: integer().notNull(),
})
