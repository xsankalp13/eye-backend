import { Router } from 'express';
import { ImageController } from '../controllers/image.controller.js';
import upload from '../middleware/multer.middleware.js';

const router = Router();

// Define the route
// POST /api/eye/upload
router.post(
  '/upload', 
  upload.single('image'), // 1. Multer middleware runs first
  ImageController.initiateUpload // 2. Controller handles the request
);

// 2. The GET endpoint to subscribe to status updates
router.get(
  '/upload/status/:jobId',
  ImageController.getUploadStatus
);



/**
 * Handles semantic search for images.
 */
router.post(
  '/search',
  ImageController.searchImages
);

/**
 * 🚨 DANGER: Admin route to flush all data.
 * Secured with a query param.
 */
router.delete(
  '/flush',
  ImageController.flushAllImages
);

export default router;