import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ChatWorkspace } from "@/components/chat/chat-workspace";
import { parseId } from "@/lib/route-params";

export const metadata: Metadata = { title: "Conversation" };

export default async function ChatPage({ params }: PageProps<"/chats/[chatId]">) {
  const chatId = parseId((await params).chatId);
  if (chatId === null) notFound();
  return <ChatWorkspace key={chatId} chatId={chatId} />;
}
