import { useDialogs } from "@/components/shared/dialogs-provider";
import { useCreateChat, useDeletion, useUpdateChat } from "@/hooks/use-workspace-mutations";
import type { ChatSummary } from "@/lib/api";
import type { Workspace } from "@/lib/domain/workspace";
import { pluralize } from "@/lib/format";

export function useChatActions(workspace: Workspace) {
  const { confirm, promptName } = useDialogs();
  const { mutate: updateChat } = useUpdateChat();
  const { mutate: createChat } = useCreateChat();
  const { mutateAsync: deleteItems } = useDeletion();

  return {
    toggleStar: (chat: ChatSummary) =>
      updateChat({ id: chat.id, changes: { is_starred: !chat.is_starred } }),
    branch: (chat: ChatSummary) => createChat({ parent_id: chat.id }),
    rename: async (chat: ChatSummary) => {
      const title = await promptName({
        title: "Rename conversation",
        description: "Choose a title that will help you find it later.",
        label: "Title",
        initialValue: chat.title,
        actionLabel: "Save",
      });
      if (title !== null) updateChat({ id: chat.id, changes: { title } });
    },
    remove: async (chats: readonly ChatSummary[], onConfirmed?: () => void): Promise<boolean> => {
      const ids = new Set(chats.map((chat) => chat.id));
      const roots = chats.filter(
        (chat) => !workspace.ancestorsOf(chat).some((ancestor) => ids.has(ancestor.id)),
      );
      const requested = {
        folderIds: [],
        documentIds: [],
        chatIds: roots.map((chat) => chat.id),
      };
      const removed = workspace.deletionOf(requested);
      const total = removed.chatIds.length;
      const branches = total - roots.length;
      const isConfirmed = await confirm({
        title:
          roots.length === 1 ? `Delete “${roots[0].title}”?` : `Delete ${total} conversations?`,
        description: `${
          branches > 0 ? `This includes ${pluralize(branches, "branch", "branches")}. ` : ""
        }All messages will be permanently deleted.`,
        actionLabel: "Delete",
      });
      if (!isConfirmed) return false;
      onConfirmed?.();
      return deleteItems({ requested, removed, label: pluralize(total, "conversation") }).then(
        () => true,
        () => false,
      );
    },
  };
}

export type ChatActions = ReturnType<typeof useChatActions>;
