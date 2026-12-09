import {
  SignedUploadParams,
  StorageProvider,
  TransformOptions,
  UploadOptions,
  UploadResult,
} from "./types";

const fakeDeletedIds = new Set<string>();

export class FakeStorageProvider implements StorageProvider {
  readonly name = "fake" as const;

  getUrl(publicIdOrUrl: string, _options?: TransformOptions): string {
    if (!publicIdOrUrl) return "";
    if (publicIdOrUrl.startsWith("/") || publicIdOrUrl.startsWith("http") || publicIdOrUrl.startsWith("data:")) {
      return publicIdOrUrl;
    }
    return `/sequences/kitchen-hero/poster.webp?fakeId=${encodeURIComponent(publicIdOrUrl)}`;
  }

  createSignedUpload(options: UploadOptions): SignedUploadParams {
    return {
      provider: "fake",
      uploadUrl: "/api/upload/fake",
      cloudName: "fake-cloud",
      apiKey: "fake-api-key",
      timestamp: Math.round(Date.now() / 1000),
      signature: "fake-signature",
      folder: options.folder,
      publicId: options.publicId,
      overwrite: options.overwrite,
    };
  }

  async uploadBuffer(buffer: Buffer, options: UploadOptions): Promise<UploadResult> {
    const cleanName = (options.publicId || options.filename || `asset-${Date.now()}`).replace(/[^a-zA-Z0-9._/-]/g, "-");
    const publicId = `${options.folder}/${cleanName}`;
    const url = `/sequences/kitchen-hero/poster.webp?mock=${encodeURIComponent(publicId)}`;
    return {
      publicId,
      url,
      secureUrl: url,
      width: 1280,
      height: 720,
      bytes: buffer.length,
      format: "webp",
      resourceType: options.resourceType === "raw" ? "raw" : "image",
    };
  }

  async delete(publicId: string): Promise<boolean> {
    fakeDeletedIds.add(publicId);
    return true;
  }
}
