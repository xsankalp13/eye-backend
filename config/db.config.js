import mysql from 'mysql2/promise';
import dotenv from 'dotenv';

dotenv.config();

// Create and export the MySQL connection pool
const pool = mysql.createPool({
  host: process.env.DB_HOST,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME,
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0
});

pool.getConnection()
.then(connection => {
    console.log('Successfully connected to MySQL database.');
    connection.release();
})
.catch(err => {
    console.error('Error connecting to MySQL:', err.message);
}) 

export default pool;