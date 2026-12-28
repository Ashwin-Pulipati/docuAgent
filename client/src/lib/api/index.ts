import { HttpClient } from "./http-client";
import { ChatsApi, DocumentsApi, FoldersApi, QueriesApi, SystemApi } from "./resources";

class DocuAgentApi {
  readonly system: SystemApi;
  readonly folders: FoldersApi;
  readonly documents: DocumentsApi;
  readonly chats: ChatsApi;
  readonly queries: QueriesApi;

  constructor(baseUrl: string) {
    const http = new HttpClient(baseUrl.replace(/\/+$/, ""));
    this.system = new SystemApi(http);
    this.folders = new FoldersApi(http);
    this.documents = new DocumentsApi(http);
    this.chats = new ChatsApi(http);
    this.queries = new QueriesApi(http);
  }
}

export const api = new DocuAgentApi(
  process.env.NEXT_PUBLIC_API_BASE_URL?.trim() || "http://localhost:8000",
);

export { ApiError } from "./http-client";
export type { ChatChanges, NewChat } from "./resources";
export type * from "./schemas";
