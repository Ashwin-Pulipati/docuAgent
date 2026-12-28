"use client";

import { MessageSquarePlus } from "lucide-react";
import { useDialogs, type ChoiceGroup } from "@/components/shared/dialogs-provider";
import { Button } from "@/components/ui/button";
import { useWorkspace } from "@/hooks/use-workspace";
import { useCreateChat } from "@/hooks/use-workspace-mutations";
import { isReady } from "@/lib/domain/documents";
import type { Workspace } from "@/lib/domain/workspace";

const LIBRARY_VALUE = "library";

function toSourceGroups(workspace: Workspace): ChoiceGroup[] {
  const folders = workspace.folders.filter((folder) => workspace.isFolderReady(folder.id));
  return [
    { label: "Everything", options: [{ value: LIBRARY_VALUE, label: "Entire library" }] },
    {
      label: "Folders",
      options: folders.map((folder) => ({ value: `folder:${folder.id}`, label: folder.name })),
    },
    {
      label: "Documents",
      options: workspace.documents
        .filter(isReady)
        .map((document) => ({ value: `document:${document.id}`, label: document.name })),
    },
  ].filter((group) => group.options.length > 0);
}

export function NewChatButton({ onStart }: Readonly<{ onStart?: () => void }>) {
  const { workspace } = useWorkspace();
  const { choose } = useDialogs();
  const { mutate: createChat, isPending } = useCreateChat();
  const hasReadyDocuments = workspace?.documents.some(isReady) ?? false;

  const start = async () => {
    if (!workspace) return;
    const choice = await choose({
      title: "New conversation",
      description: "Answers will only use the source you choose.",
      label: "Source",
      actionLabel: "Start conversation",
      initialValue: LIBRARY_VALUE,
      groups: toSourceGroups(workspace),
    });
    if (choice === null) return;
    const [kind, id] = choice.split(":");
    onStart?.();
    if (kind === "folder") {
      createChat({ folder_id: Number(id) });
    } else if (kind === "document") {
      const document = workspace.documents.find((item) => item.id === Number(id));
      createChat({ document_id: Number(id), folder_id: document?.folder_id });
    } else {
      createChat({});
    }
  };

  return (
    <Button
      onClick={() => void start()}
      disabled={!hasReadyDocuments || isPending}
      className="group-data-[collapsible=icon]:size-8 group-data-[collapsible=icon]:p-0"
    >
      <MessageSquarePlus aria-hidden="true" />
      <span className="group-data-[collapsible=icon]:sr-only">New conversation</span>
    </Button>
  );
}
