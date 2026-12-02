import { Injectable, ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  DeleteObjectCommand,
  HeadObjectCommand,
  PutObjectCommand,
  S3Client,
} from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';

export interface PresignedUpload {
  uploadUrl: string;
  method: 'PUT';
  headers: Record<string, string>;
  expiresInSeconds: number;
}

@Injectable()
export class StorageService {
  private readonly client: S3Client | null;
  private readonly signingClient: S3Client | null;
  private readonly bucket: string | undefined;
  private readonly publicUrl: string | undefined;

  constructor(private readonly config: ConfigService) {
    const endpoint = config.get<string>('S3_ENDPOINT');
    const publicEndpoint = config.get<string>('S3_PUBLIC_ENDPOINT') ?? endpoint;
    this.bucket = config.get<string>('S3_BUCKET');
    this.publicUrl = config.get<string>('S3_PUBLIC_URL');
    const accessKeyId = config.get<string>('S3_ACCESS_KEY');
    const secretAccessKey = config.get<string>('S3_SECRET_KEY');
    const credentials =
      accessKeyId && secretAccessKey ? { credentials: { accessKeyId, secretAccessKey } } : {};
    const region = config.get<string>('S3_REGION', 'us-east-1');

    this.client =
      endpoint && this.bucket
        ? new S3Client({
            endpoint,
            region,
            forcePathStyle: true,
            ...credentials,
          })
        : null;

    this.signingClient =
      publicEndpoint && this.bucket
        ? new S3Client({
            endpoint: publicEndpoint,
            region,
            forcePathStyle: true,
            ...credentials,
          })
        : null;
  }

  get configured(): boolean {
    return Boolean(this.client && this.bucket);
  }

  async presignPut(key: string, contentType: string): Promise<PresignedUpload> {
    const { client, bucket } = this.requireClient(true);
    const expiresInSeconds = 600;
    const uploadUrl = await getSignedUrl(
      client,
      new PutObjectCommand({ Bucket: bucket, Key: key, ContentType: contentType }),
      { expiresIn: expiresInSeconds },
    );

    return {
      uploadUrl,
      method: 'PUT',
      headers: { 'Content-Type': contentType },
      expiresInSeconds,
    };
  }

  async head(key: string): Promise<{ size: number | undefined; contentType: string | undefined }> {
    const { client, bucket } = this.requireClient();
    const result = await client.send(new HeadObjectCommand({ Bucket: bucket, Key: key }));
    return { size: result.ContentLength, contentType: result.ContentType };
  }

  async delete(key: string): Promise<void> {
    const { client, bucket } = this.requireClient();
    await client.send(new DeleteObjectCommand({ Bucket: bucket, Key: key }));
  }

  publicUrlFor(key: string): string | null {
    if (!this.publicUrl) return null;
    return `${this.publicUrl.replace(/\/$/, '')}/${key}`;
  }

  private requireClient(signing = false): { client: S3Client; bucket: string } {
    const client = signing ? this.signingClient : this.client;
    if (!client || !this.bucket) {
      throw new ServiceUnavailableException({
        code: 'STORAGE_NOT_CONFIGURED',
        message: 'فضای ذخیره‌سازی رسانه پیکربندی نشده است.',
      });
    }
    return { client, bucket: this.bucket };
  }
}
