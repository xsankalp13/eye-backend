import cloudinary from '../config/cloudinary.config.js';
import streamifier from 'streamifier';

const temp_user = 'USER_1';
// Helper function to upload a buffer to Cloudinary
export const uploadToCloudinary = (fileBuffer, publicId) => {
  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      {
        folder: `${temp_user}-image`, // TODO: Replace with the userID
        public_id: publicId,
        resource_type: 'image'
      },
      (error, result) => {
        if (error) {
          return reject(error);
        }
        resolve(result);
      }
    );
    streamifier.createReadStream(fileBuffer).pipe(stream);
  });
};