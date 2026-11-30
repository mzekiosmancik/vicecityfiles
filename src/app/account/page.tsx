import { Suspense } from "react";
import { AccountPanel } from "@/features/account/account-panel";
import { buildMetadata } from "@/lib/seo";

export const metadata = buildMetadata({
  title: "Your Account",
  description: "Sign in to save your interactive map progress across devices.",
  path: "/account",
  noIndex: true,
});

export default function AccountPage() {
  return (
    <div className="container max-w-2xl pb-24 pt-28">
      <Suspense>
        <AccountPanel />
      </Suspense>
    </div>
  );
}
