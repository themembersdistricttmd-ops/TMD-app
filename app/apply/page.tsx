import { redirect } from "next/navigation";

// Keep the original homepage entry point, but route every applicant through
// the authenticated member-linked application workflow.
export default function ApplyRedirectPage() {
  redirect("/artist/apply");
}
