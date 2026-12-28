import { z } from "zod";

const errorBodySchema = z.object({ detail: z.string() });

type Method = "GET" | "POST" | "PATCH" | "DELETE";

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
    this.name = "ApiError";
  }

  get isNotFound(): boolean {
    return this.status === 404;
  }
}

export class HttpClient {
  constructor(private readonly baseUrl: string) {}

  get<T>(path: string, schema: z.ZodType<T>, signal?: AbortSignal): Promise<T> {
    return this.request("GET", path, schema, { signal });
  }

  post<T>(path: string, schema: z.ZodType<T>, body?: unknown): Promise<T> {
    return this.request("POST", path, schema, this.withJson(body));
  }

  patch<T>(path: string, schema: z.ZodType<T>, body: unknown): Promise<T> {
    return this.request("PATCH", path, schema, this.withJson(body));
  }

  delete<T>(path: string, schema: z.ZodType<T>): Promise<T> {
    return this.request("DELETE", path, schema);
  }

  upload<T>(path: string, schema: z.ZodType<T>, body: FormData): Promise<T> {
    return this.request("POST", path, schema, { body });
  }

  private withJson(body: unknown): RequestInit {
    if (body === undefined) return {};
    return { headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) };
  }

  private async request<T>(
    method: Method,
    path: string,
    schema: z.ZodType<T>,
    init: RequestInit = {},
  ): Promise<T> {
    const response = await this.send(method, path, init);
    const body: unknown = await response.json().catch(() => null);
    if (!response.ok) {
      const parsed = errorBodySchema.safeParse(body);
      throw new ApiError(
        parsed.success ? parsed.data.detail : "Something went wrong. Please try again.",
        response.status,
      );
    }
    return schema.parse(body);
  }

  private async send(method: Method, path: string, init: RequestInit): Promise<Response> {
    try {
      return await fetch(`${this.baseUrl}${path}`, { ...init, method, cache: "no-store" });
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") throw error;
      throw new ApiError("The DocuAgent server can't be reached right now.", 0);
    }
  }
}
