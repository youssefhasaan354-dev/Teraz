export interface UploadOptions {
  folder: string;
  publicId?: string;
  filename?: string;
  mimeType?: string;
  resourceType?: "image" | "raw" | "auto";
  overwrite?: boolean;
  tags?: string[];
}

export interface UploadResult {
  publicId: string;
  url: string;
  secureUrl: string;
  width?: number;
  height?: number;
  bytes: number;
  format?: string;
  resourceType?: string;
}

export interface SignedUploadParams {
  provider: "cloudinary" | "fake";
  uploadUrl: string;
  cloudName: string;
  apiKey: string;
  timestamp: number;
  signature: string;
  folder: string;
  publicId?: string;
  overwrite?: boolean;
}

export interface TransformOptions {
  width?: number;
  quality?: "auto" | number;
  format?: "auto" | "webp" | "avif";
  crop?: "limit" | "fill" | "scale";
}

export interface StorageProvider {
  readonly name: "cloudinary" | "fake";
  uploadBuffer(buffer: Buffer, options: UploadOptions): Promise<UploadResult>;
  delete(publicId: string, resourceType?: "image" | "raw"): Promise<boolean>;
  getUrl(publicIdOrUrl: string, options?: TransformOptions): string;
  createSignedUpload(options: UploadOptions): SignedUploadParams;
}
