import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { api } from "@/lib/api";
import { UploadBatch } from "@/lib/domain/upload-batch";
import { pluralize } from "@/lib/format";
import { queryKeys } from "./query-keys";
import { useCapabilities } from "./use-workspace";

export function useUpload(folderId?: number) {
  const client = useQueryClient();
  const { data: limits } = useCapabilities();
  const { mutateAsync, isPending } = useMutation({
    mutationFn: (batch: UploadBatch) =>
      api.documents.upload(
        batch.files,
        folderId === undefined ? { folderName: batch.folderName } : { folderId },
      ),
    onSettled: () =>
      Promise.all([
        client.invalidateQueries({ queryKey: queryKeys.documents }),
        client.invalidateQueries({ queryKey: queryKeys.folders }),
      ]),
    meta: { silent: true },
  });

  const upload = (selection: readonly File[]) => {
    const batch = new UploadBatch(selection);
    const problem = batch.validate(limits);
    if (problem) {
      toast.error(problem);
      return;
    }
    if (batch.skipped > 0) toast.info(`Skipped ${pluralize(batch.skipped, "non-PDF file")}`);
    toast.promise(mutateAsync(batch), {
      loading: `Uploading ${pluralize(batch.files.length, "file")}…`,
      success: (documents) => `${pluralize(documents.length, "file")} uploaded`,
      error: (error: Error) => error.message,
    });
  };

  return { upload, isUploading: isPending };
}
