import { randomUUID } from "node:crypto";
import {
	DeleteObjectCommand,
	GetObjectCommand,
	PutObjectCommand,
	S3Client,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import sharp from "sharp";
import { env } from "@/env";

// Create R2 client
const r2Client = new S3Client({
	region: "auto",
	endpoint: env.R2_ENDPOINT,
	credentials: {
		accessKeyId: env.R2_ACCESS_KEY_ID,
		secretAccessKey: env.R2_SECRET_ACCESS_KEY,
	},
});

const ALLOWED_IMAGE_TYPES: Record<string, string> = {
	jpeg: "image/jpeg",
	png: "image/png",
	webp: "image/webp",
	gif: "image/gif",
};

export class R2Storage {
	private bucketName: string;

	constructor() {
		this.bucketName = env.R2_BUCKET_NAME;
	}

	/**
	 * Upload an image to R2. The type comes from the bytes, never the filename or
	 * the browser, so an SVG or HTML file can't be served from the bucket.
	 */
	async uploadFile(file: Buffer): Promise<string> {
		const { format } = await sharp(file)
			.metadata()
			.catch(() => ({ format: undefined }));
		const contentType = format && ALLOWED_IMAGE_TYPES[format];
		if (!contentType) {
			throw new Error("Unsupported image format");
		}

		const ext = format === "jpeg" ? "jpg" : format;
		const filename = `uploads/${randomUUID()}.${ext}`;

		const command = new PutObjectCommand({
			Bucket: this.bucketName,
			Key: filename,
			Body: file,
			ContentType: contentType,
		});

		await r2Client.send(command);

		// Return the public URL
		return `${env.R2_PUBLIC_URL}/${filename}`;
	}

	/**
	 * Delete a file from R2
	 */
	async deleteFile(fileUrl: string): Promise<void> {
		const key = this.extractKeyFromUrl(fileUrl);

		const command = new DeleteObjectCommand({
			Bucket: this.bucketName,
			Key: key,
		});

		await r2Client.send(command);
	}

	/**
	 * Get a signed URL for temporary access (if needed)
	 */
	async getSignedUrl(key: string, expiresIn = 3600): Promise<string> {
		const command = new GetObjectCommand({
			Bucket: this.bucketName,
			Key: key,
		});

		return await getSignedUrl(r2Client, command, { expiresIn });
	}

	/**
	 * Extract the key from a full R2 URL
	 */
	private extractKeyFromUrl(url: string): string {
		const urlParts = url.split("/");
		return urlParts.slice(-2).join("/"); // Get 'uploads/filename.ext'
	}
}

// Export a singleton instance
export const r2Storage = new R2Storage();
