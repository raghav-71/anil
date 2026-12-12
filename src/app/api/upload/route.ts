import { NextRequest, NextResponse } from "next/server";
import { getServiceSupabase } from "@/lib/supabase/server";
import { verifyAdminSession } from "@/lib/admin-auth";

export const dynamic = "force-dynamic";

const ALLOWED_MIME_TYPES = ["image/jpeg", "image/png", "image/webp", "image/jpg", "image/gif"];
const MAX_FILE_SIZE = 10 * 1024 * 1024; // 10MB limit

function getSafeExtension(fileName: string, mimeType: string): string {
  const lastDot = fileName.lastIndexOf(".");
  if (lastDot > 0 && lastDot < fileName.length - 1) {
    const ext = fileName.slice(lastDot).toLowerCase().replace(/[^a-z0-9.]/g, "");
    if (ext.length >= 2 && ext.length <= 6) return ext;
  }
  if (mimeType === "image/png") return ".png";
  if (mimeType === "image/webp") return ".webp";
  if (mimeType === "image/gif") return ".gif";
  return ".jpg";
}

function getSafeBaseName(fileName: string): string {
  const lastDot = fileName.lastIndexOf(".");
  const rawBase = lastDot > 0 ? fileName.slice(0, lastDot) : fileName;
  const cleaned = rawBase.replace(/[^a-zA-Z0-9_-]/g, "-").toLowerCase().replace(/-+/g, "-");
  return cleaned.slice(0, 60) || "product-image";
}

export async function POST(req: NextRequest) {
  if (!verifyAdminSession(req)) {
    return NextResponse.json(
      { error: "Unauthorized. Owner credentials required for asset upload." },
      { status: 401 }
    );
  }

  try {
    const formData = await req.formData();
    const files = formData.getAll("files") as File[];
    const singleFile = formData.get("file") as File | null;

    const fileList: File[] = [];
    if (singleFile && singleFile instanceof File) {
      fileList.push(singleFile);
    }
    for (const f of files) {
      if (f instanceof File && !fileList.includes(f)) {
        fileList.push(f);
      }
    }

    if (fileList.length === 0) {
      return NextResponse.json({ error: "No image file provided" }, { status: 400 });
    }

    const hasSupabase =
      Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL) &&
      !process.env.NEXT_PUBLIC_SUPABASE_URL?.includes("placeholder");

    if (!hasSupabase) {
      return NextResponse.json(
        { error: "Supabase Storage is not configured for image uploads." },
        { status: 503 }
      );
    }

    const supabase = getServiceSupabase();
    const uploadedUrls: string[] = [];

    for (const file of fileList) {
      if (!ALLOWED_MIME_TYPES.includes(file.type.toLowerCase())) {
        return NextResponse.json(
          { error: `Invalid file type "${file.type}". Only JPEG, PNG, and WebP are allowed.` },
          { status: 400 }
        );
      }

      if (file.size > MAX_FILE_SIZE) {
        return NextResponse.json(
          { error: `File size exceeds 10MB limit (${(file.size / (1024 * 1024)).toFixed(1)}MB)` },
          { status: 400 }
        );
      }

      const bytes = await file.arrayBuffer();
      const ext = getSafeExtension(file.name, file.type);
      const baseName = getSafeBaseName(file.name);
      const uniqueName = `products/${baseName}-${Date.now()}-${Math.random().toString(36).substring(2, 7)}${ext}`;

      const { data, error } = await supabase.storage
        .from("product-images")
        .upload(uniqueName, bytes, {
          contentType: file.type,
          upsert: true,
        });

      if (error || !data) {
        return NextResponse.json(
          { error: error?.message || "Failed to upload image to Supabase Storage." },
          { status: 500 }
        );
      }

      const { data: publicUrlData } = supabase.storage
        .from("product-images")
        .getPublicUrl(uniqueName);

      if (!publicUrlData?.publicUrl) {
        return NextResponse.json(
          { error: "Uploaded image public URL could not be resolved." },
          { status: 500 }
        );
      }

      uploadedUrls.push(publicUrlData.publicUrl);
    }

    return NextResponse.json({
      success: true,
      url: uploadedUrls[0],
      urls: uploadedUrls,
      message: `${uploadedUrls.length} image(s) uploaded to Supabase Storage`,
    });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || "Failed to upload asset" }, { status: 500 });
  }
}
