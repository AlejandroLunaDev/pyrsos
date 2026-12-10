import { Suspense } from "react";
import { ChatPage } from "@/features/assistant/pages/chat-page";
import { Loading } from "@/shared/ui/loading";

// The assistant's Server Action runs on this route and the API takes 5-10 s, sometimes more.
export const maxDuration = 60;

export default function ChatRoute({ searchParams }: PageProps<"/chat">) {
  return (
    <Suspense fallback={<Loading />}>
      <ChatPage searchParams={searchParams} />
    </Suspense>
  );
}
