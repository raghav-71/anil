import { redirect } from "next/navigation";

export default async function ProductsRedirect({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const resolvedSearchParams = await searchParams;
  const query = new URLSearchParams();
  if (resolvedSearchParams) {
    Object.entries(resolvedSearchParams).forEach(([key, value]) => {
      if (typeof value === "string") {
        query.set(key, value);
      }
    });
  }
  const queryString = query.toString();
  redirect(queryString ? `/shop?${queryString}` : "/shop");
}
