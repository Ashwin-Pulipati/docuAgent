import { useMedia } from "react-use";

const MOBILE_QUERY = "(max-width: 767px)";

export function useIsMobile(): boolean {
  return useMedia(MOBILE_QUERY, false);
}
