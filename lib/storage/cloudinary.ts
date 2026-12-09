import { v2 as cloudinary } from "cloudinary";
import {
  SignedUploadParams,
  StorageProvider,
  TransformOptions,
  UploadOptions,
  UploadResult,
} from "./types";

function getCloudName(): string {
  return (
    process.env.CLOUDINARY_CLOUD_NAME ||
    process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME ||
    ""
  );
}

export function isCloudinaryConfigured(): boolean {
  return Boolean(
    getCloudName() &&
      process.env.CLOUDINARY_API_KEY &&
      process.env.CLOUDINARY_API_SECRET
  );
}

function configureSdk() {
  cloudinary.config({
    cloud_name: getCloudName(),
    api_key: process.env.CLOUDINARY_API_KEY,
    api_secret: process.env.CLOUDINARY_API_SECRET,
    secure: true,
  });
}

// Snap widths to clean CDN-cached buckets so we reuse Cloudinary transformations on free plan
const ALLOWED_WIDTH_BUCKETS = [400, 720, 960, 1280, 1600];
function snapWidth(width?: number): number | undefined {
  if (!width || width <= 0) return undefined;
  for (const w of ALLOWED_WIDTH_BUCKETS) {
    if (width <= w) return w;
  }
  return 1600;
}

export function buildCloudinaryDeliveryUrl(
  publicIdOrUrl: string,
  options: TransformOptions = {}
): string {
  if (!publicIdOrUrl) return "";
  // Leave non-Cloudinary external URLs, local `/sequences/*`, `/brand/*`, or data URLs untouched
  if (
    publicIdOrUrl.startsWith("/") ||
    publicIdOrUrl.startsWith("data:") ||
    publicIdOrUrl.startsWith("blob:")
  ) {
    return publicIdOrUrl;
  }

  const cloudName = getCloudName();
  const format = options.format ?? "auto";
  const quality = options.quality ?? "auto";
  const width = snapWidth(options.width);
  const parts = [`f_${format}`, `q_${quality}`];
  if (width) {
    parts.push(`c_${options.crop || "limit"}`, `w_${width}`);
  }
  const transformSegment = parts.join(",");

  if (publicIdOrUrl.startsWith("https://res.cloudinary.com/")) {
    // Inject transform cleanly if upload path lacks transformations
    const marker = "/image/upload/";
    const idx = publicIdOrUrl.indexOf(marker);
    if (idx !== -1) {
      const rest = publicIdOrUrl.slice(idx + marker.length);
      if (rest.startsWith("f_") || rest.startsWith("q_") || rest.startsWith("c_")) {
        return publicIdOrUrl;
      }
      return `${publicIdOrUrl.slice(0, idx + marker.length)}${transformSegment}/${rest}`;
    }
    return publicIdOrUrl;
  }

  if (publicIdOrUrl.startsWith("http://") || publicIdOrUrl.startsWith("https://")) {
    return publicIdOrUrl;
  }

  if (!cloudName) return publicIdOrUrl;
  return `https://res.cloudinary.com/${cloudName}/image/upload/${transformSegment}/${publicIdOrUrl}`;
}

export class CloudinaryStorageProvider implements StorageProvider {
  readonly name = "cloudinary" as const;

  getUrl(publicIdOrUrl: string, options?: TransformOptions): string {
    return buildCloudinaryDeliveryUrl(publicIdOrUrl, options);
  }

  createSignedUpload(options: UploadOptions): SignedUploadParams {
    if (!isCloudinaryConfigured()) {
      throw new Error("Cloudinary server environment variables are not configured.");
    }
    configureSdk();
    const cloudName = getCloudName();
    const timestamp = Math.round(Date.now() / 1000);

    const paramsToSign: Record<string, string | number | boolean> = {
      folder: options.folder,
      timestamp,
    };
    if (options.publicId) paramsToSign.public_id = options.publicId;
    if (options.overwrite !== undefined) paramsToSign.overwrite = options.overwrite;
    if (options.tags && options.tags.length > 0) paramsToSign.tags = options.tags.join(",");

    const signature = cloudinary.utils.api_sign_request(
      paramsToSign,
      process.env.CLOUDINARY_API_SECRET!
    );

    const resourceType = options.resourceType || "image";
    return {
      provider: "cloudinary",
      uploadUrl: `https://api.cloudinary.com/v1_1/${cloudName}/${resourceType}/upload`,
      cloudName,
      apiKey: process.env.CLOUDINARY_API_KEY!,
      timestamp,
      signature,
      folder: options.folder,
      publicId: options.publicId,
      overwrite: options.overwrite,
    };
  }

  async uploadBuffer(buffer: Buffer, options: UploadOptions): Promise<UploadResult> {
    if (!isCloudinaryConfigured()) {
      throw new Error("Cloudinary server environment variables are not configured.");
    }
    configureSdk();

    return new Promise((resolve, reject) => {
      const uploadStream = cloudinary.uploader.upload_stream(
        {
          folder: options.folder,
          public_id: options.publicId,
          resource_type: options.resourceType || "auto",
          overwrite: Boolean(options.overwrite),
          tags: options.tags,
        },
        (err, result) => {
          if (err) {
            const msg = String(err.message || err);
            if (msg.includes("420") || msg.toLowerCase().includes("rate") || msg.toLowerCase().includes("quota")) {
              return reject(new Error("CLOUDINARY_QUOTA_REACHED: تم الوصول للحد الشهري المجاني لـ Cloudinary."));
            }
            return reject(err);
          }
          if (!result) {
            return reject(new Error("Empty Cloudinary response"));
          }
          resolve({
            publicId: result.public_id,
            url: buildCloudinaryDeliveryUrl(result.secure_url),
            secureUrl: result.secure_url,
            width: result.width,
            height: result.height,
            bytes: result.bytes,
            format: result.format,
            resourceType: result.resource_type,
          });
        }
      );
      uploadStream.end(buffer);
    });
  }

  async delete(publicId: string, resourceType: "image" | "raw" = "image"): Promise<boolean> {
    if (!isCloudinaryConfigured()) {
      throw new Error("Cloudinary server environment variables are not configured.");
    }
    configureSdk();
    const res = await cloudinary.uploader.destroy(publicId, { resource_type: resourceType });
    return res?.result === "ok" || res?.result === "not found";
  }
}
