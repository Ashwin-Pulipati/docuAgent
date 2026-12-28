import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useSessionStorage } from "react-use";
import { api, type ChatMessage, type ChatThread } from "@/lib/api";
import { chatStorage } from "@/lib/chat-storage";
import { queryKeys } from "./query-keys";

const POLL_MS = 1000;
const RUN_TIMEOUT_MS = 300_000;
const FAILED_STATUS = /fail|cancel/i;

type AgentRun = Readonly<{ queryId: string; eventId: string; startedAt: number }>;
type RunState = "running" | "failed";
type Submission = Readonly<{ question: string; replaceMessageId?: number }>;

const isAwaitingAnswer = (thread: ChatThread | undefined) =>
  thread?.messages.at(-1)?.role === "user";

const toOptimisticMessage = (question: string): ChatMessage => ({
  id: -Date.now(),
  role: "user",
  content: question,
  citations: null,
  reactions: null,
  created_at: new Date().toISOString(),
});

async function readRunState(run: AgentRun, signal: AbortSignal): Promise<RunState> {
  if (Date.now() - run.startedAt > RUN_TIMEOUT_MS) return "failed";
  try {
    const { status } = await api.queries.status(run.eventId, signal);
    return FAILED_STATUS.test(status) ? "failed" : "running";
  } catch {
    return "running";
  }
}

export function useConversation(chatId: number) {
  const client = useQueryClient();
  const chatKey = queryKeys.chat(chatId);
  const [run, setRun] = useSessionStorage<AgentRun | null>(chatStorage.runKey(chatId), null);
  const runKey = queryKeys.run(run?.eventId);

  const thread = useQuery({
    queryKey: chatKey,
    queryFn: ({ signal }) => api.chats.get(chatId, signal),
    refetchInterval: ({ state }) =>
      run && isAwaitingAnswer(state.data) && client.getQueryData(runKey) !== "failed"
        ? POLL_MS
        : false,
  });

  const isAwaiting = isAwaitingAnswer(thread.data);

  const runState = useQuery({
    queryKey: runKey,
    queryFn: ({ signal }) => (run ? readRunState(run, signal) : "failed"),
    enabled: run !== null && isAwaiting,
    refetchInterval: ({ state }) => (state.data === "failed" ? false : POLL_MS),
  });

  const refresh = () =>
    Promise.all([
      client.invalidateQueries({ queryKey: chatKey }),
      client.invalidateQueries({ queryKey: queryKeys.chats }),
    ]);

  const submission = useMutation({
    mutationFn: ({ question, replaceMessageId }: Submission) =>
      api.queries.ask({ question, thread_id: chatId, replace_message_id: replaceMessageId }),
    onMutate: async ({ question, replaceMessageId }) => {
      await client.cancelQueries({ queryKey: chatKey });
      const previous = client.getQueryData<ChatThread>(chatKey);
      client.setQueryData<ChatThread>(
        chatKey,
        (current) =>
          current && {
            ...current,
            messages: [
              ...current.messages.filter(
                ({ id }) => replaceMessageId === undefined || id < replaceMessageId,
              ),
              toOptimisticMessage(question),
            ],
          },
      );
      return { previous };
    },
    onSuccess: (receipt) =>
      setRun({
        queryId: receipt.query_id,
        eventId: receipt.query_event_id,
        startedAt: Date.now(),
      }),
    onError: (_error, _submission, context) => {
      client.setQueryData(chatKey, context?.previous);
    },
    onSettled: refresh,
  });

  const cancellation = useMutation({
    mutationFn: (queryId: string) => api.queries.cancel(queryId),
    onSettled: refresh,
  });

  const reaction = useMutation({
    mutationFn: ({ messageId, emoji }: { messageId: number; emoji: string }) =>
      api.chats.react(messageId, emoji),
    onSuccess: (message) =>
      client.setQueryData<ChatThread>(
        chatKey,
        (current) =>
          current && {
            ...current,
            messages: current.messages.map((item) => (item.id === message.id ? message : item)),
          },
      ),
  });

  const isGenerating =
    submission.isPending || (run !== null && isAwaiting && runState.data !== "failed");

  return {
    thread,
    isGenerating,
    isUnanswered: isAwaiting && !isGenerating,
    ask: submission.mutate,
    stop: () => {
      if (!run) return;
      cancellation.mutate(run.queryId);
      setRun(null);
    },
    react: (messageId: number, emoji: string) => reaction.mutate({ messageId, emoji }),
  };
}
