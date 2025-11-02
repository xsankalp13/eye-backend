import { v4 as uuidv4 } from 'uuid';
import { ImageModel } from '../models/image.model.js';
import { uploadToCloudinary } from '../services/cloudinary.service.js';
import { analyzeImageByUrl } from '../services/gemini.service.js';
import eventEmitter from '../services/event.service.js';
import cloudinary from '../config/cloudinary.config.js';
import pineconeIndex from '../config/pinecone.config.js';
import { EmbeddingService } from '../services/embedding.service.js';
import { PineconeService } from '../services/pinecone.service.js';

/**
 * Helper function to run the full process in the background.
 * This lets us send the 202 response immediately.
 */
const _processUpload = async (fileBuffer, jobId) => {
  let cdnUrl;
  try {
    // --- Step 1: Upload to Cloudinary ---
    eventEmitter.emit(jobId, { 
      type: 'status', 
      message: 'Step 1/5: Uploading to Cloudinary...' 
    });
    const cloudinaryResult = await uploadToCloudinary(fileBuffer, jobId);
    cdnUrl = cloudinaryResult.secure_url;
    if (!cdnUrl) throw new Error('Cloudinary upload failed.');

    // --- Step 2: Get Metadata from LLM ---
    eventEmitter.emit(jobId, { 
      type: 'status', 
      message: 'Step 2/5: Analyzing image with AI...' 
    });
    const metadata = await analyzeImageByUrl(cdnUrl);
    console.log("--- GEMINI METADATA ---", JSON.stringify(metadata, null, 2));


    // --- Step 3: Create Searchable Embeddings (Multiple Vectors) ---
    eventEmitter.emit(jobId, { 
      type: 'status', 
      message: 'Step 3/5: Creating AI embeddings...' 
    });
    
    // Create multiple, focused text blocks for embedding
    const descText = metadata.description.detailed_description;
    const keywordText = metadata.keywords.join(', ');
    const subjectText = metadata.description.main_subject;

    // Get vectors for each text block
    const descVector = await EmbeddingService.getEmbedding(descText);
    const keywordVector = await EmbeddingService.getEmbedding(keywordText);
    const subjectVector = await EmbeddingService.getEmbedding(subjectText);


    // --- Step 4: Save Vectors to Pinecone ---
    eventEmitter.emit(jobId, { 
      type: 'status', 
      message: 'Step 4/5: Saving to vector database...' 
    });
    
    // Upsert all vectors. They get unique IDs but point to the same image_uuid
    // This provides multiple "entry points" for a search
    await PineconeService.upsert(`${jobId}-desc`, descVector, { image_uuid: jobId });
    await PineconeService.upsert(`${jobId}-keywords`, keywordVector, { image_uuid: jobId });
    await PineconeService.upsert(`${jobId}-subject`, subjectVector, { image_uuid: jobId });


    // --- Step 5: Save to MySQL Database ---
    eventEmitter.emit(jobId, { 
      type: 'status', 
      message: 'Step 5/5: Saving to main database...' 
    });
    
    await ImageModel.create(jobId, cdnUrl, metadata); 
    
    // --- Step 6: Complete ---
    eventEmitter.emit(jobId, { 
      type: 'complete', 
      message: 'Analysis complete!',
      data: { 
        image_uuid: jobId,
        cloudinary_url: cdnUrl,
        metadata: metadata 
      }
    });

  } catch (error) {
    console.error(`Error in job ${jobId}:`, error);
    eventEmitter.emit(jobId, { 
      type: 'error', 
      message: error.message || 'An unknown error occurred.' 
    });
  }
};


export class ImageController {
  
  /**
   * 1. Handles the initial POST request.
   * Responds 202 (Accepted) immediately with a jobId.
   */
  static async initiateUpload(req, res) {
    if (!req.file) {
      return res.status(400).json({ error: "No file was uploaded." });
    }

    const jobId = uuidv4();

    // Start the process in the background.
    // We DO NOT await this. This is the key.
    _processUpload(req.file.buffer, jobId);
    
    // Respond immediately
    res.status(202).json({ jobId: jobId });
  }

  /**
   * 2. Handles the GET request for SSE.
   * Keeps the connection open and sends events.
   */
  static async getUploadStatus(req, res) {
    const { jobId } = req.params;
    console.log(`Client connected for SSE on job: ${jobId}`);

    // Set headers for SSE
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders(); // Send headers immediately

    const listener = (data) => {
      // Format data for SSE: "data: {json}\n\n"
      res.write(`data: ${JSON.stringify(data)}\n\n`);
      
      // If job is done or errored, close the connection
      if (data.type === 'complete' || data.type === 'error') {
        res.end();
        eventEmitter.removeListener(jobId, listener);
      }
    };

    // Attach the listener for this specific job
    eventEmitter.on(jobId, listener);

    // Handle client disconnect
    req.on('close', () => {
      console.log(`Client disconnected from job: ${jobId}`);
      eventEmitter.removeListener(jobId, listener);
      res.end();
    });
  }

  /**
   * Handles a text-based search request.
   */
  static async searchImages(req, res) {
    const { query } = req.body; // Get search query from request body
    
    if (!query) {
      return res.status(400).json({ error: "Search query is required." });
    }
    
    console.log(`SearchController: Received search query: "${query}"`);
    
    try {
      // 1. Vectorize the user's search query
      const queryVector = await EmbeddingService.getEmbedding(query);
      
      // 2. Query Pinecone for the top 5 matching UUIDs
      const imageUuids = await PineconeService.query(queryVector, 5);
      
      console.log('Inside controller: ',imageUuids);

      if (imageUuids.length === 0) {
        return res.status(200).json({
          message: "Search successful, but no matches found.",
          results: [] // Return an empty array
        });
      }

      // 3. Fetch the full image data (including URLs) from MySQL
      const imageRecords = await ImageModel.findByUuids(imageUuids);

      console.log('Inside controller: ',imageRecords);
      // (Optional) Preserve the order returned by Pinecone
      const sortedResults = imageUuids.map(uuid => 
        imageRecords.find(record => record.image_uuid === uuid)
      ).filter(Boolean); // .filter(Boolean) removes any nulls if a UUID wasn't found in MySQL

      res.status(200).json({
        message: "Search successful",
        results: sortedResults 
      });
      
    } catch (error) {
      console.error("Error in searchImages controller:", error);
      res.status(500).json({ error: "Search failed." });
    }
  }


  /**
   * 🚨 DANGER: Flushes all images from Cloudinary folder, wipes local DB,
   * and clears the Pinecone vector index.
   * Secured by a secret query parameter.
   */
  static async flushAllImages(req, res) {
    console.log('ImageController: Received flush request...');
    
    // 1. Get the secret key from the query string
    const { secret } = req.query;

    // 2. Security Check
    if (!secret || secret !== process.env.ADMIN_SECRET_KEY) {
      console.warn('ImageController: FAILED flush attempt (invalid secret).');
      return res.status(403).json({ error: 'Forbidden: Invalid or missing secret key.' });
    }

    try {
      const folderName = 'USER_1'; 
      const namespace = "ns1"; 

      // 1. Flush Cloudinary
      console.log(`ImageController: Deleting all resources from Cloudinary folder: ${folderName}`);
      const cloudinaryResult = await cloudinary.api.delete_resources_by_prefix(folderName);
      console.log('ImageController: Cloudinary flush result:', cloudinaryResult);

      // 2. Clear local MySQL
      console.log('ImageController: Clearing local MySQL table...');
      await ImageModel.deleteAll();

      // 3. UPDATED: Clear Pinecone Namespace
      console.log(`ImageController: Clearing Pinecone namespace: ${namespace}...`);
      await pineconeIndex.namespace(namespace).deleteAll();
      console.log('ImageController: Pinecone namespace cleared.');

      // 4. Send success response
      res.status(200).json({
        message: 'All images, database records, and vector namespaces have been successfully flushed.',
        cloudinary_result: cloudinaryResult
      });

    } catch (error) {
      console.error("Error in flushAllImages controller:", error.message);
      res.status(500).json({ error: "Flush operation failed." });
    }
  }
}