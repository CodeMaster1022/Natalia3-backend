const express = require('express');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const { authenticate } = require('../middleware/auth');
const {
  getProfile,
  createProfile,
  updateProfile,
  deleteProfile,
  uploadPhoto
} = require('../controller/profileController');

const router = express.Router();

// Ensure uploads directory exists
const uploadsDir = path.join(__dirname, '../uploads/profiles');
if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir, { recursive: true });
}

// Configure multer for file uploads
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, uploadsDir);
  },
  filename: (req, file, cb) => {
    // Generate unique filename
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    cb(null, `profile-${req.user.id}-${uniqueSuffix}${path.extname(file.originalname)}`);
  }
});

const fileFilter = (req, file, cb) => {
  // Check file type
  if (file.mimetype.startsWith('image/')) {
    cb(null, true);
  } else {
    cb(new Error('Only image files are allowed'), false);
  }
};

const upload = multer({
  storage,
  fileFilter,
  limits: {
    fileSize: 5 * 1024 * 1024, // 5MB limit
  }
});

// No validation rules - allowing flexible profile creation

// Routes
// @route   GET /api/profile
// @desc    Get user profile
// @access  Private
router.get('/', authenticate, getProfile);

// @route   POST /api/profile
// @desc    Create user profile
// @access  Private
router.post('/', authenticate, createProfile);

// @route   PUT /api/profile
// @desc    Update user profile
// @access  Private
router.put('/', authenticate, updateProfile);

// @route   DELETE /api/profile
// @desc    Delete user profile
// @access  Private
router.delete('/', authenticate, deleteProfile);

// @route   POST /api/profile/upload-photo
// @desc    Upload profile photo
// @access  Private
router.post('/upload-photo', authenticate, upload.single('photo'), uploadPhoto);

// Error handling middleware for multer
router.use((error, req, res, next) => {
  if (error instanceof multer.MulterError) {
    if (error.code === 'LIMIT_FILE_SIZE') {
      return res.status(400).json({
        success: false,
        message: 'File too large. Maximum size is 5MB.'
      });
    }
  }
  
  if (error.message === 'Only image files are allowed') {
    return res.status(400).json({
      success: false,
      message: 'Only image files are allowed'
    });
  }
  
  next(error);
});

module.exports = router; 