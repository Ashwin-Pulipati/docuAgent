export const queryKeys = {
  capabilities: ["capabilities"],
  documents: ["documents"],
  folders: ["folders"],
  chats: ["chats"],
  chat: (id: number) => ["chat", id],
  run: (eventId: string | undefined) => ["run", eventId],
} as const;
