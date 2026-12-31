import {sqliteTable, integer, text, index} from "drizzle-orm/sqlite-core";

export const wishes = sqliteTable("wishes", {
  seq: integer("seq").primaryKey({autoIncrement:true}),
  id: text("id").notNull().unique(),
  name: text("name").notNull(),
  text: text("text").notNull(),
  created: integer("created").notNull(),
  deleteHash: text("delete_hash").notNull(),
  throttle: text("throttle")
}, t => [index("wishes_throttle").on(t.throttle,t.created), index("wishes_created").on(t.created)]);
