import { integer, sqliteTable, text } from "drizzle-orm/sqlite-core";

// Media generation queue (LibTV-style): clicking Muse生成 on a video/image node
// creates a job here. Image jobs complete inline via ctx.tool.generate_media.
// Video jobs are claimed in the background by Muse (ctx.agent.spawnTask), who
// generates a real video and writes the file back via completeGenJob; the
// canvas polls listGenJobs and the finished media appears inside the node.
export const genJobs = sqliteTable("gen_jobs", {
  id: text("id").primaryKey(),
  projectId: text("project_id").notNull(),
  nodeId: text("node_id").notNull(),
  kind: text("kind", { enum: ["video", "image"] }).notNull(),
  status: text("status", { enum: ["queued", "generating", "done", "failed"] }).notNull(),
  stage: text("stage").notNull().default(""),
  prompt: text("prompt").notNull().default(""),
  params: text("params").notNull().default("{}"),
  refs: text("refs").notNull().default("[]"),
  instruction: text("instruction").notNull().default(""),
  resultBlobKey: text("result_blob_key").notNull().default(""),
  error: text("error").notNull().default(""),
  taskId: text("task_id").notNull().default(""),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull().$defaultFn(() => new Date()),
  updatedAt: integer("updated_at", { mode: "timestamp_ms" }).notNull().$defaultFn(() => new Date()),
});

// Whole workspace document (projects, nodes, edges, assets, skills, snapshots)
// persisted as one JSON document; the client owns its shape and autosaves it.
export const workspaceState = sqliteTable("workspace_state", {
  id: integer("id").primaryKey(),
  data: text("data").notNull(),
  updatedAt: integer("updated_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
});
