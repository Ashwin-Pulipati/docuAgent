import { useMemo } from "react";
import type { ChatSummary } from "@/lib/api";
import type { Workspace } from "@/lib/domain/workspace";
import { useSelection } from "./use-selection";

export function useBranchSelection(workspace: Workspace, chats: readonly ChatSummary[]) {
  const available = useMemo(
    () => [
      ...new Set(
        chats.flatMap((chat) => [chat.id, ...workspace.descendantsOf(chat.id).map(({ id }) => id)]),
      ),
    ],
    [workspace, chats],
  );
  const { selected, isSelected, setMany, clear } = useSelection(available);

  return {
    selected,
    clear,
    stateOf: (chat: ChatSummary): boolean | "indeterminate" => {
      if (isSelected(chat.id)) return true;
      const hasSelectedBranch = workspace.descendantsOf(chat.id).some(({ id }) => isSelected(id));
      return hasSelectedBranch ? "indeterminate" : false;
    },
    toggle: (chat: ChatSummary) => {
      const isAdding = !isSelected(chat.id);
      const related = isAdding ? [] : workspace.ancestorsOf(chat);
      setMany(
        [chat, ...workspace.descendantsOf(chat.id), ...related].map(({ id }) => id),
        isAdding,
      );
    },
  };
}
