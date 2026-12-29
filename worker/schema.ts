import {
  sqliteTable,
  integer,
  text,
  primaryKey,
  index,
  real,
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
    zomatoId: text("zomato_id").unique(),
    zomatoName: text("zomato_name"),
    zomatoSection: text("zomato_section"),
    zomatoSort: integer("zomato_sort"),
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

// The sales database (migration 0007, written by hand: checks, triggers and views are only in the SQL).
const product = (name = "product_id") => text(name).notNull().references(() => products.id);
export const prices = sqliteTable(
  "prices",
  { productId: product(), channel: text().notNull(), size: text().notNull().default(""), inr: integer().notNull(), checkedOn: text("checked_on").notNull(), source: text().notNull() },
  (t) => [primaryKey({ columns: [t.productId, t.channel, t.size] })],
);
export const settings = sqliteTable("settings", { key: text().primaryKey(), value: text().notNull().default(""), updated: integer().notNull().default(0) });
export const changes = sqliteTable(
  "changes",
  { id: integer().primaryKey(), at: integer().notNull(), what: text().notNull(), productId: text("product_id").references(() => products.id), detail: text().notNull().default(""), old: text(), new: text() },
  (t) => [index("changes_at").on(t.at)],
);
export const dessertCounts = sqliteTable(
  "dessert_counts",
  { event: text().notNull(), day: text().notNull(), productId: product(), via: text().notNull(), n: integer().notNull() },
  (t) => [primaryKey({ columns: [t.event, t.day, t.productId, t.via] })],
);
export const pairCounts = sqliteTable("pair_counts", { week: text().notNull(), a: product("a"), b: product("b"), n: integer().notNull() }, (t) => [primaryKey({ columns: [t.week, t.a, t.b] })]);
export const searchMisses = sqliteTable("search_misses", { week: text().notNull(), words: text().notNull(), n: integer().notNull() }, (t) => [primaryKey({ columns: [t.week, t.words] })]);
export const weeklySales = sqliteTable(
  "weekly_sales",
  { week: text().notNull(), channel: text().notNull(), orders: integer(), inr: integer(), menuOpens: integer("menu_opens"), badOrders: integer("bad_orders"), rating: real(), note: text().notNull().default("") },
  (t) => [primaryKey({ columns: [t.week, t.channel] })],
);
export const weeklyDishSales = sqliteTable(
  "weekly_dish_sales",
  { week: text().notNull(), channel: text().notNull(), productId: product(), sold: integer().notNull() },
  (t) => [primaryKey({ columns: [t.week, t.channel, t.productId] })],
);
export const suggestions = sqliteTable(
  "suggestions",
  { week: text().notNull(), slot: integer().notNull(), kind: text().notNull(), productId: text("product_id").references(() => products.id), say: text().notNull(), because: text().notNull(), doneOn: text("done_on") },
  (t) => [primaryKey({ columns: [t.week, t.slot] })],
);
export const shopDays = sqliteTable("shop_days", { starts: text().notNull(), ends: text().notNull(), kind: text().notNull(), name: text().notNull() }, (t) => [primaryKey({ columns: [t.starts, t.name] })]);
export const groupLists = sqliteTable("group_lists", { id: text().primaryKey(), expires: integer().notNull() }, (t) => [index("group_lists_expires").on(t.expires)]);
export const groupItems = sqliteTable(
  "group_items",
  { listId: text("list_id").notNull().references(() => groupLists.id, { onDelete: "cascade" }), productId: product(), size: text().notNull().default(""), qty: integer().notNull() },
  (t) => [primaryKey({ columns: [t.listId, t.productId, t.size] })],
);
