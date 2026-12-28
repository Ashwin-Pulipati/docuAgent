import { NotFoundState } from "@/components/shared/not-found-state";
import { PageContainer } from "@/components/shared/page-states";

export default function NotFound() {
  return (
    <PageContainer>
      <NotFoundState subject="Page" />
    </PageContainer>
  );
}
