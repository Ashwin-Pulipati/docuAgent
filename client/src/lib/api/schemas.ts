import { z } from "zod";

export const capabilitiesSchema = z.object({
  malware_scanning: z.boolean(),
  max_upload_mb: z.number(),
  max_folder_documents: z.number(),
});
export type Capabilities = z.infer<typeof capabilitiesSchema>;

export const folderSchema = z.object({
  id: z.number(),
  name: z.string(),
  created_at: z.iso.datetime(),
});
export type Folder = z.infer<typeof folderSchema>;

const documentStatusSchema = z.enum(["uploaded", "processing", "ingested", "failed"]);
export type DocumentStatus = z.infer<typeof documentStatusSchema>;

export const documentSchema = z.object({
  id: z.number(),
  doc_id: z.string(),
  name: z.string(),
  status: documentStatusSchema,
  size_bytes: z.number(),
  ingested_chunks: z.number(),
  folder_id: z.number().nullable(),
  created_at: z.iso.datetime(),
});
export type Document = z.infer<typeof documentSchema>;

const citationSchema = z.object({
  chunk_id: z.string(),
  source: z.string(),
  quote: z.string().default(""),
  page_number: z.number().nullish(),
  verification: z.enum(["verified", "image", "unverified"]).nullish(),
});
export type Citation = z.infer<typeof citationSchema>;

const reactionSchema = z.object({
  emoji: z.string(),
  count: z.number(),
  user_reacted: z.boolean(),
});
export type Reaction = z.infer<typeof reactionSchema>;

export const chatMessageSchema = z.object({
  id: z.number(),
  role: z.enum(["user", "agent"]),
  content: z.string(),
  citations: z.array(citationSchema).nullable(),
  reactions: z.array(reactionSchema).nullable(),
  created_at: z.iso.datetime(),
});
export type ChatMessage = z.infer<typeof chatMessageSchema>;

export const chatSummarySchema = z.object({
  id: z.number(),
  title: z.string(),
  is_starred: z.boolean(),
  folder_id: z.number().nullable(),
  document_id: z.number().nullable(),
  parent_id: z.number().nullable(),
  created_at: z.iso.datetime(),
  updated_at: z.iso.datetime(),
});
export type ChatSummary = z.infer<typeof chatSummarySchema>;

export const chatThreadSchema = chatSummarySchema.extend({
  messages: z.array(chatMessageSchema),
});
export type ChatThread = z.infer<typeof chatThreadSchema>;

export const queryReceiptSchema = z.object({
  query_id: z.string(),
  query_event_id: z.string(),
});

export const jobStatusSchema = z.object({ status: z.string() });

export const acknowledgementSchema = z.object({ ok: z.literal(true) });
