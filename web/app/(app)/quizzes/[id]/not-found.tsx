import { SearchX } from "lucide-react";
import { NotFoundState } from "@/components/not-found-state";

export default function QuizNotFound() {
  return (
    <NotFoundState icon={SearchX} title="Quiz not found" href="/quizzes" label="See your quizzes">
      It may have been deleted, or the link is from another account.
    </NotFoundState>
  );
}
