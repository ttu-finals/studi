import { MessageSquareOff } from "lucide-react";
import { NotFoundState } from "@/components/not-found-state";

export default function ChatNotFound() {
  return (
    <NotFoundState icon={MessageSquareOff} title="Chat not found" href="/chat" label="See your chats">
      It may have been deleted, or the link is from another account.
    </NotFoundState>
  );
}
