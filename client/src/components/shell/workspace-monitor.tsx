"use client";

import { BatteryWarning, Wifi, WifiOff } from "lucide-react";
import { useEffect } from "react";
import { useBattery, useNetworkState, usePrevious, useUpdateEffect } from "react-use";
import { toast } from "sonner";
import { useDocuments } from "@/hooks/use-workspace";
import { isActive, isReady } from "@/lib/domain/documents";

const LOW_BATTERY_LEVEL = 0.2;
const NETWORK_TOAST_ID = "network-status";
const BATTERY_TOAST_ID = "battery-status";

function useNetworkNotices() {
  const { online } = useNetworkState();

  useUpdateEffect(() => {
    if (online) {
      toast.success("Back online", {
        id: NETWORK_TOAST_ID,
        description: "Your connection has been restored.",
        icon: <Wifi className="size-4" />,
        duration: 3000,
      });
    } else {
      toast.error("You are offline", {
        id: NETWORK_TOAST_ID,
        description: "Check your internet connection.",
        icon: <WifiOff className="size-4" />,
        duration: Infinity,
      });
    }
  }, [online]);
}

function useBatteryNotices() {
  const battery = useBattery();
  const isLow =
    battery.isSupported &&
    battery.fetched &&
    !battery.charging &&
    battery.level <= LOW_BATTERY_LEVEL;

  useEffect(() => {
    if (!isLow) return;
    toast.warning("Battery is low", {
      id: BATTERY_TOAST_ID,
      description: "Plug in to avoid interrupting your work.",
      icon: <BatteryWarning className="size-4" />,
      duration: 10_000,
    });
    return () => {
      toast.dismiss(BATTERY_TOAST_ID);
    };
  }, [isLow]);
}

function useProcessingNotices() {
  const { data: documents } = useDocuments();
  const previous = usePrevious(documents);

  useEffect(() => {
    if (!documents || !previous || documents === previous) return;
    const pending = new Set(previous.filter(isActive).map((document) => document.doc_id));
    for (const document of documents) {
      if (!pending.has(document.doc_id) || isActive(document)) continue;
      if (isReady(document)) toast.success(`${document.name} is ready to chat`);
      else toast.error(`${document.name} could not be processed`);
    }
  }, [documents, previous]);
}

export function WorkspaceMonitor() {
  useNetworkNotices();
  useBatteryNotices();
  useProcessingNotices();
  return null;
}
