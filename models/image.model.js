import pool from '../config/db.config.js';

export class ImageModel {

    /**
   * Creates a new image record in the database.
   * @param {string} imageUuid - The generated UUID.
   * @param {string} cloudinaryUrl - The URL from Cloudinary.
   * @returns {Promise<object>} The result of the database query.
   */
    static async create(imageUuid, cloudinaryUrl, metadata) {
        // We must stringify the JSON object to insert it
        const metadataString = JSON.stringify(metadata);
    
        const sql = "INSERT INTO images (image_uuid, cloudinary_url, metadata) VALUES (?, ?, ?)";
    
        let connection;
        try {
            connection = await pool.getConnection();
            const [result] = await connection.execute(sql, [imageUuid, cloudinaryUrl, metadataString]);
            return result;
        } catch (error) {
            console.error("Error in ImageModel.create:", error);
            throw new Error('Failed to save image metadata to database.');
        } finally {
            if (connection) {
            connection.release();
            }
        }
    }

    /**
     * --- ADD THIS METHOD ---
     * Finds all image records by a list of UUIDs.
     * @param {string[]} uuids - An array of image_uuid strings.
     * @returns {Promise<Array<object>>} A list of image objects (id, image_uuid, cloudinary_url, etc.).
     */
    static async findByUuids(uuids) {
        if (!uuids || uuids.length === 0) {
            return []; // Return an empty array if Pinecone finds no matches
        }

        console.log('inside model: ', uuids)
        // The '?' will be replaced by a list of values: ('uuid1', 'uuid2', ...)
        const sql = `SELECT image_uuid, cloudinary_url FROM images WHERE image_uuid IN (${uuids.map(() => '?').join(', ')})`;
        
        let connection;
        try {
            connection = await pool.getConnection();
            // We pass the array of UUIDs directly, and the mysql2 driver handles formatting
            const [rows] = await connection.execute(sql, uuids);
            return rows;
        } catch (error) {
            console.error("Error in ImageModel.findByUuids:", error);
            throw new Error('Failed to fetch image data from database.');
        } finally {
            if (connection) {
                connection.release();
            }
        }
    }


    /**
     * --- ADD THIS METHOD ---
     * Deletes all records from the 'images' table.
     * TRUNCATE is faster and resets the auto-increment counter.
     */
    static async deleteAll() {
        const sql = "TRUNCATE TABLE images";
        let connection;
        try {
            connection = await pool.getConnection();
            await connection.execute(sql);
            console.log("ImageModel: Table 'images' truncated successfully.");
        } catch (error) {
            console.error("Error in ImageModel.deleteAll:", error);
            throw new Error('Failed to clear images table.');
        } finally {
            if (connection) {
                connection.release();
            }
        }
    }



    // TODOs: 
    // static async findByUuid(uuid) { ... }
    // static async getAll() { ... }
}