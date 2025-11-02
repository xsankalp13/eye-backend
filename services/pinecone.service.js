import pineconeIndex from '../config/pinecone.config.js';

// --- Define your namespace ---
const PINECONE_NAMESPACE = "ns1";

export class PineconeService {

  /**
   * Upserts a vector into the Pinecone index.
   * @param {string} id - The unique ID for this vector (e.g., "uuid-desc").
   * @param {number[]} vector - The embedding vector.
   * @param {object} metadata - Metadata, must include image_uuid.
   */
  static async upsert(id, vector, metadata = {}) {
    try {
      // --- Use the namespace ---
      await pineconeIndex.namespace(PINECONE_NAMESPACE).upsert([
        {
          id: id,
          values: vector,
          metadata: { 
            image_uuid: metadata.image_uuid, // Ensure image_uuid is passed
            ...metadata 
          }
        }
      ]);
      console.log(`Pinecone: Successfully upserted vector ${id} into namespace ${PINECONE_NAMESPACE}`);
    } catch (error) {
      console.error("Error in PineconeService.upsert:", error);
      throw new Error("Failed to upsert vector to Pinecone.");
    }
  }
  
  /**
   * Queries the Pinecone index for similar vectors.
   * @param {number[]} vector - The query vector.
   * @param {number} topK - The number of results to return.
   * @returns {Promise<Array<string>>} A unique list of image UUIDs.
   */
  static async query(vector, topK = 5) {
    try {
      // --- Use the namespace ---
      const queryResponse = await pineconeIndex.namespace(PINECONE_NAMESPACE).query({
        vector: vector,
        topK: topK, // We ask for topK results
        includeMetadata: true 
      });
      
      // Get the list of metadata objects from the matches
      const metadataResults = queryResponse.matches.map(match => match.metadata);
      
      // --- De-duplicate the results ---
      // Get a *unique* list of image_uuids
      const uniqueUuids = [...new Set(metadataResults.map(meta => meta.image_uuid))];
      
      console.log(uniqueUuids);
      return uniqueUuids;


    } catch (error) {
      console.error("Error in PineconeService.query:", error);
      throw new Error("Failed to query Pinecone.");
    }
  }
}