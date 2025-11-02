import express from 'express';
import dotenv from 'dotenv';
import cors from 'cors';

// Import your main router
import imageRoutes from './routes/image.routes.js';

dotenv.config();
const PORT = process.env.PORT || 3001;

const app = express();

// middlewares
app.use(cors());
app.use(express.json());

// --- Main API Routes ---
// All routes defined in image.routes.js will be prefixed with /api/eye
app.use('/api/eye', imageRoutes);

// Simple health-check route
app.get('/health', (req, res) => {
  res.status(200).json({ status: 'UP' });
});

// --- Start Server ---
app.listen(PORT, () => {
  console.log(`Backend server running on http://localhost:${PORT}`);
});