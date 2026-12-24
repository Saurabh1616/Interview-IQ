import { Readable } from 'node:stream';
import { buffer } from 'node:stream/consumers';
import { v2 as cloudinary } from 'cloudinary';
import mongoose from 'mongoose';
import { env } from '../../config/env.js';

export interface FileStorage {
  readonly driver: 'gridfs' | 'cloudinary';
  save(data: Buffer, name: string): Promise<string>;
  read(path: string): Promise<Buffer>;
  remove(path: string): Promise<void>;
}

/** Default: files live beside the data in MongoDB, so they survive redeploys on hosts with ephemeral disks. */
const gridfs: FileStorage = {
  driver: 'gridfs',
  async save(data, name) {
    const upload = bucket().openUploadStream(name);
    await new Promise<void>((resolve, reject) => {
      Readable.from([data]).pipe(upload).on('finish', () => resolve()).on('error', reject);
    });
    return upload.id.toString();
  },
  read: (path) => buffer(bucket().openDownloadStream(new mongoose.Types.ObjectId(path))),
  remove: (path) => bucket().delete(new mongoose.Types.ObjectId(path)),
};
const bucket = () => new mongoose.mongo.GridFSBucket(mongoose.connection.db!, { bucketName: 'resumeFiles' });

/** Files are uploaded as `authenticated`, so they have no public URL. Reads go through a short-lived signed one. */
const cloudinaryStorage: FileStorage = {
  driver: 'cloudinary',
  save: (data) =>
    new Promise((resolve, reject) => {
      cloudinary.uploader
        .upload_stream({ resource_type: 'raw', type: 'authenticated', folder: 'interviewiq/resumes' }, (err, res) =>
          res ? resolve(res.public_id) : reject(new Error(err?.message ?? 'Cloudinary upload failed')),
        )
        .end(data);
    }),
  async read(path) {
    const url = cloudinary.utils.private_download_url(path, '', {
      resource_type: 'raw',
      type: 'authenticated',
      expires_at: Math.floor(Date.now() / 1000) + 60,
    });
    const res = await fetch(url, { signal: AbortSignal.timeout(20_000) });
    if (!res.ok) throw new Error(`Cloudinary download failed (${res.status})`);
    return Buffer.from(await res.arrayBuffer());
  },
  async remove(path) {
    await cloudinary.uploader.destroy(path, { resource_type: 'raw', type: 'authenticated' });
  },
};

const useCloudinary = Boolean(env.CLOUDINARY_CLOUD_NAME && env.CLOUDINARY_API_KEY && env.CLOUDINARY_API_SECRET);
if (useCloudinary) {
  cloudinary.config({
    cloud_name: env.CLOUDINARY_CLOUD_NAME,
    api_key: env.CLOUDINARY_API_KEY,
    api_secret: env.CLOUDINARY_API_SECRET,
    secure: true,
  });
}

/** Where new files go. Existing files are read from whichever driver stored them. */
export const storage = useCloudinary ? cloudinaryStorage : gridfs;
export const storageFor = (driver: FileStorage['driver']) => (driver === 'cloudinary' ? cloudinaryStorage : gridfs);
