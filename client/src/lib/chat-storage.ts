const runKey = (chatId: number) => `docuagent:run:${chatId}`;
const draftKey = (chatId: number) => `docuagent:draft:chat:${chatId}`;

export const chatStorage = {
  runKey,
  draftKey,
  clear: (chatId: number) => {
    sessionStorage.removeItem(runKey(chatId));
    localStorage.removeItem(draftKey(chatId));
  },
} as const;
