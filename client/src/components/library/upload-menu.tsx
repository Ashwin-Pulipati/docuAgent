"use client";

import { FileText, FolderUp, Upload } from "lucide-react";
import { useRef, type ChangeEvent } from "react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";

type UploadMenuProps = Readonly<{
  isUploading: boolean;
  onSelect: (files: readonly File[]) => void;
}>;

const DIRECTORY_ATTRIBUTES = { webkitdirectory: "" };

export function UploadMenu({ isUploading, onSelect }: UploadMenuProps) {
  const filesRef = useRef<HTMLInputElement>(null);
  const folderRef = useRef<HTMLInputElement>(null);

  const handleChange = (event: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(event.target.files ?? []);
    event.target.value = "";
    if (files.length > 0) onSelect(files);
  };

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button disabled={isUploading}>
            <Upload aria-hidden="true" />
            {isUploading ? "Uploading…" : "Upload"}
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuItem onSelect={() => filesRef.current?.click()}>
            <FileText aria-hidden="true" />
            PDF files
          </DropdownMenuItem>
          <DropdownMenuItem onSelect={() => folderRef.current?.click()}>
            <FolderUp aria-hidden="true" />
            Folder of PDFs
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      <Input
        ref={filesRef}
        type="file"
        accept="application/pdf,.pdf"
        multiple
        hidden
        aria-label="Choose PDF files"
        onChange={handleChange}
      />
      <Input
        ref={folderRef}
        type="file"
        multiple
        hidden
        aria-label="Choose a folder of PDFs"
        onChange={handleChange}
        {...DIRECTORY_ATTRIBUTES}
      />
    </>
  );
}
