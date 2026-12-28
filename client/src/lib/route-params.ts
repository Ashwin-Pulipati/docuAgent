import { z } from "zod";

const idSchema = z.coerce.number().int().positive();

export function parseId(value: string): number | null {
  const result = idSchema.safeParse(value);
  return result.success ? result.data : null;
}
