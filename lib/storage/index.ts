import { CloudinaryStorageProvider, isCloudinaryConfigured, buildCloudinaryDeliveryUrl } from "./cloudinary";
import { FakeStorageProvider } from "./fake";
import { StorageProvider } from "./types";

export * from "./types";
export { buildCloudinaryDeliveryUrl, isCloudinaryConfigured };

export function getStorageProvider(): StorageProvider {
  if (
    process.env.STORAGE_PROVIDER === "fake" ||
    process.env.NEXT_PUBLIC_STORAGE_PROVIDER === "fake" ||
    (!isCloudinaryConfigured() && process.env.VERCEL !== "1")
  ) {
    return new FakeStorageProvider();
  }
  return new CloudinaryStorageProvider();
}
