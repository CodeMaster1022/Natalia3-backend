const Profile = require('../models/Profile');
const User = require('../models/User');

// Get user profile
const getProfile = async (req, res) => {
  try {
    const userId = req.user._id;

    // Find profile by user ID
    const profile = await Profile.findOne({ user: userId }).populate('user', 'firstname lastname email');

    if (!profile) {
      return res.status(404).json({
        success: false,
        message: 'Profile not found'
      });
    }

    res.json({
      success: true,
      message: 'Profile retrieved successfully',
      data: {
        profile
      }
    });
  } catch (error) {
    console.error('Get profile error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error while retrieving profile'
    });
  }
};

// Create new profile
const createProfile = async (req, res) => {
  try {
    const userId = req.user._id;
    const {
      firstname,
      lastname,
      idNumber,
      gender,
      birthday,
      photo,
      socialMedia,
      legalGuardian
    } = req.body;

    // Check if profile already exists
    const existingProfile = await Profile.findOne({ user: userId });
    if (existingProfile) {
      return res.status(400).json({
        success: false,
        message: 'Profile already exists for this user'
      });
    }

    // Check if ID number is already in use
    const existingIdNumber = await Profile.findOne({ idNumber });
    if (existingIdNumber) {
      return res.status(400).json({
        success: false,
        message: 'ID number is already in use'
      });
    }

    // Create new profile
    const profile = new Profile({
      user: userId,
      firstname,
      lastname,
      idNumber,
      gender,
      birthday,
      photo,
      socialMedia: socialMedia || {},
      legalGuardian: legalGuardian || []
    });

    await profile.save();

    // Update user with profile reference
    await User.findByIdAndUpdate(userId, { profile: profile._id });

    // Populate user data before returning
    await profile.populate('user', 'firstname lastname email');

    res.status(201).json({
      success: true,
      message: 'Profile created successfully',
      data: {
        profile
      }
    });
  } catch (error) {
    console.error('Create profile error:', error);
    
    if (error.name === 'ValidationError') {
      return res.status(400).json({
        success: false,
        message: 'Validation error',
        errors: Object.values(error.errors).map(err => ({
          msg: err.message,
          param: err.path
        }))
      });
    }

    res.status(500).json({
      success: false,
      message: 'Server error while creating profile'
    });
  }
};

// Update existing profile
const updateProfile = async (req, res) => {
  try {

    const userId = req.user._id;
    const {
      firstname,
      lastname,
      idNumber,
      gender,
      birthday,
      photo,
      socialMedia,
      legalGuardian
    } = req.body;

    // Find existing profile
    const profile = await Profile.findOne({ user: userId });
    if (!profile) {
      return res.status(404).json({
        success: false,
        message: 'Profile not found'
      });
    }

    // Check if ID number is being changed and if it's already in use
    if (idNumber !== profile.idNumber) {
      const existingIdNumber = await Profile.findOne({ 
        idNumber, 
        _id: { $ne: profile._id } 
      });
      if (existingIdNumber) {
        return res.status(400).json({
          success: false,
          message: 'ID number is already in use'
        });
      }
    }

    // Update profile fields
    profile.firstname = firstname;
    profile.lastname = lastname;
    profile.idNumber = idNumber;
    profile.gender = gender;
    profile.birthday = birthday;
    if (photo !== undefined) profile.photo = photo;
    profile.socialMedia = socialMedia || {};
    profile.legalGuardian = legalGuardian || [];

    await profile.save();

    // Populate user data before returning
    await profile.populate('user', 'firstname lastname email');

    res.json({
      success: true,
      message: 'Profile updated successfully',
      data: {
        profile
      }
    });
  } catch (error) {
    console.error('Update profile error:', error);
    
    if (error.name === 'ValidationError') {
      return res.status(400).json({
        success: false,
        message: 'Validation error',
        errors: Object.values(error.errors).map(err => ({
          msg: err.message,
          param: err.path
        }))
      });
    }

    res.status(500).json({
      success: false,
      message: 'Server error while updating profile'
    });
  }
};

// Delete profile
const deleteProfile = async (req, res) => {
  try {
    const userId = req.user._id;

    // Find and delete profile
    const profile = await Profile.findOneAndDelete({ user: userId });
    if (!profile) {
      return res.status(404).json({
        success: false,
        message: 'Profile not found'
      });
    }

    // Remove profile reference from user
    await User.findByIdAndUpdate(userId, { $unset: { profile: 1 } });

    res.json({
      success: true,
      message: 'Profile deleted successfully'
    });
  } catch (error) {
    console.error('Delete profile error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error while deleting profile'
    });
  }
};

// Upload profile photo
const uploadPhoto = async (req, res) => {
  try {
    const userId = req.user._id;

    if (!req.file) {
      return res.status(400).json({
        success: false,
        message: 'No file uploaded'
      });
    }

    // Find profile
    const profile = await Profile.findOne({ user: userId });
    if (!profile) {
      return res.status(404).json({
        success: false,
        message: 'Profile not found'
      });
    }

    // Import Cloudinary upload function
    const { uploadToCloudinary, deleteFromCloudinary } = require('../config/cloudinary');

    // If profile already has a photo, delete the old one from Cloudinary
    if (profile.photo && profile.photoPublicId) {
      try {
        await deleteFromCloudinary(profile.photoPublicId);
      } catch (deleteError) {
        console.error('Error deleting old photo:', deleteError);
        // Continue with upload even if delete fails
      }
    }

    // Upload new photo to Cloudinary
    const cloudinaryResult = await uploadToCloudinary(req.file, {
      public_id: `profile_${userId}_${Date.now()}`
    });

    // Update profile with Cloudinary URL and public ID
    profile.photo = cloudinaryResult.url;
    profile.photoPublicId = cloudinaryResult.publicId; // Store for future deletion
    await profile.save();

    // Clean up temporary file
    const fs = require('fs');
    if (fs.existsSync(req.file.path)) {
      fs.unlinkSync(req.file.path);
    }

    res.json({
      success: true,
      message: 'Photo uploaded successfully',
      data: {
        photoUrl: cloudinaryResult.url,
        photoDetails: {
          width: cloudinaryResult.width,
          height: cloudinaryResult.height,
          format: cloudinaryResult.format,
          size: cloudinaryResult.bytes
        }
      }
    });
  } catch (error) {
    console.error('Upload photo error:', error);
    
    // Clean up temporary file in case of error
    if (req.file && req.file.path) {
      const fs = require('fs');
      if (fs.existsSync(req.file.path)) {
        fs.unlinkSync(req.file.path);
      }
    }

    res.status(500).json({
      success: false,
      message: 'Server error while uploading photo'
    });
  }
};

module.exports = {
  getProfile,
  createProfile,
  updateProfile,
  deleteProfile,
  uploadPhoto
}; 