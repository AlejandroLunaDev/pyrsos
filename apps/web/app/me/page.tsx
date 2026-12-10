import { Suspense } from "react";
import { ProfilePage } from "@/features/profile/pages/profile-page";
import { Loading } from "@/shared/ui/loading";

export default function ProfileRoute() {
  return (
    <Suspense fallback={<Loading />}>
      <ProfilePage />
    </Suspense>
  );
}
