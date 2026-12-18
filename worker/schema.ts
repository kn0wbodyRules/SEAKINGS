import {
  sqliteTable,
  integer,
  text,
  primaryKey,
} from "drizzle-orm/sqlite-core";
export const products = sqliteTable("products", {
  id: text().primaryKey(),
  name: text().notNull(),
  category: text().notNull(),
  status: text().notNull().default("unknown"),
  price: integer(),
  updated: integer().notNull().default(0),
});
export const totals = sqliteTable(
  "totals",
  {
    day: text().notNull(),
    event: text().notNull(),
    count: integer().notNull(),
  },
  (t) => [primaryKey({ columns: [t.day, t.event] })],
);
export const limits = sqliteTable("limits", {
  key: text().primaryKey(),
  expires: integer().notNull(),
  hits: integer().notNull(),
});
