import {
  sqliteTable,
  integer,
  text,
  primaryKey,
  index,
} from "drizzle-orm/sqlite-core";
export const products = sqliteTable(
  "products",
  {
    id: text().primaryKey(),
    name: text().notNull(),
    category: text().notNull(),
    status: text().notNull().default("unknown"),
    price: integer(),
    updated: integer().notNull().default(0),
  },
  (t) => [index("products_revision").on(t.updated)],
);
export const totals = sqliteTable(
  "totals",
  {
    day: text().notNull(),
    event: text().notNull(),
    count: integer().notNull(),
  },
  (t) => [primaryKey({ columns: [t.day, t.event] })],
);
export const limits = sqliteTable(
  "limits",
  {
    key: text().primaryKey(),
    expires: integer().notNull(),
    hits: integer().notNull(),
  },
  (t) => [index("limits_expiry").on(t.expires)],
);

export const zomatoPrices = sqliteTable("zomato_prices", {
  productId: text("product_id").primaryKey().references(() => products.id),
  itemId: text("item_id").notNull().unique(),
  listedPrice: integer("listed_price").notNull(),
  hasOptions: integer("has_options").notNull(),
  observed: text().notNull(),
  source: text().notNull(),
});

// One Zomato price for each size or option (migration 0006, written by hand).
export const zomatoSizes = sqliteTable(
  "zomato_sizes",
  {
    productId: text("product_id").notNull().references(() => products.id),
    size: text().notNull(),
    price: integer().notNull(),
    observed: text().notNull(),
    source: text().notNull(),
  },
  (t) => [primaryKey({ columns: [t.productId, t.size] })],
);

export const printedMenu = sqliteTable("printed_menu", {
 sku:text().primaryKey(), page:text().notNull(), variant:text().notNull(), name:text().notNull(),
 inr:integer().notNull(), productId:text("product_id").unique().references(()=>products.id),
 observed:text().notNull(), source:text().notNull()
});

// Ask Seakings memory (migration 0005, written by hand like 0003 and 0004).
export const tasteNotes = sqliteTable(
  "taste_notes",
  {
    id: text().primaryKey(),
    note: text().notNull().default("{}"),
    code: text().unique(),
    seen: integer().notNull(),
    created: integer().notNull(),
  },
  (t) => [index("taste_notes_seen").on(t.seen)],
);
export const visitors = sqliteTable(
  "visitors",
  {
    id: text().primaryKey(),
    noteId: text("note_id").notNull(),
    folded: integer().notNull().default(0),
    seen: integer().notNull(),
  },
  (t) => [index("visitors_note").on(t.noteId), index("visitors_seen").on(t.seen)],
);
export const chatTurns = sqliteTable(
  "chat_turns",
  {
    visitor: text().notNull(),
    at: integer().notNull(),
    role: text().notNull(),
    content: text().notNull(),
    facts: text(),
  },
  (t) => [index("chat_turns_visitor").on(t.visitor, t.at), index("chat_turns_at").on(t.at)],
);
