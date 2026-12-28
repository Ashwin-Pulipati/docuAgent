import { useMemo } from "react";
import { useSet } from "react-use";

export function useSelection<T extends string | number>(available: readonly T[]) {
  const [stored, { add, remove, toggle, reset }] = useSet<T>(new Set());
  const selected = useMemo(() => available.filter((id) => stored.has(id)), [available, stored]);
  const isAllSelected = available.length > 0 && selected.length === available.length;
  const setMany = (ids: readonly T[], isSelected: boolean) =>
    ids.forEach((id) => (isSelected ? add(id) : remove(id)));

  return {
    selected,
    isAllSelected,
    isSelected: (id: T) => stored.has(id),
    toggle,
    setMany,
    clear: reset,
    toggleAll: () => setMany(available, !isAllSelected),
  };
}
