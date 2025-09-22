const mongoose = require('mongoose');

// Legal Guardian sub-schema
const legalGuardianSchema = new mongoose.Schema({
  firstname: {
    type: String,
    required: [true, 'Guardian first name is required'],
    trim: true,
    maxlength: [50, 'First name must be less than 50 characters']
  },
  lastname: {
    type: String,
    required: [true, 'Guardian last name is required'],
    trim: true,
    maxlength: [50, 'Last name must be less than 50 characters']
  },
  idNumber: {
    type: String,
    required: [true, 'Guardian ID number is required'],
    trim: true,
    maxlength: [20, 'ID number must be less than 20 characters']
  },
  relationship: {
    type: String,
    required: [true, 'Relationship is required'],
    enum: ['parent', 'legal_guardian', 'grandparent', 'uncle', 'aunt', 'sibling', 'other'],
    default: 'parent'
  },
  phone: {
    type: String,
    required: [true, 'Guardian phone number is required'],
    trim: true,
    match: [/^[\+]?[1-9][\d]{0,15}$/, 'Please provide a valid phone number']
  },
  gender: {
    type: String,
    enum: ['male', 'female', 'other', 'prefer_not_to_say'],
    required: [true, 'Guardian gender is required']
  },
  email: {
    type: String,
    required: [true, 'Guardian email is required'],
    trim: true,
    lowercase: true,
    match: [
      /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
      'Please provide a valid email address'
    ]
  },
  address: {
    type: String,
    required: [true, 'Guardian address is required'],
    trim: true,
    maxlength: [200, 'Address must be less than 200 characters']
  },
  country: {
    type: String,
    required: [true, 'Guardian country is required'],
    trim: true,
    maxlength: [50, 'Country must be less than 50 characters']
  }
}, {
  _id: true // Allow sub-documents to have their own _id
});

// Main Profile schema
const profileSchema = new mongoose.Schema({
  user: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
    unique: true // One profile per user
  },
  firstname: {
    type: String,
    required: [true, 'First name is required'],
    trim: true,
    maxlength: [50, 'First name must be less than 50 characters']
  },
  lastname: {
    type: String,
    required: [true, 'Last name is required'],
    trim: true,
    maxlength: [50, 'Last name must be less than 50 characters']
  },
  idNumber: {
    type: String,
    required: [true, 'ID number is required'],
    unique: true,
    trim: true,
    maxlength: [20, 'ID number must be less than 20 characters']
  },
  gender: {
    type: String,
    enum: ['male', 'female', 'other', 'prefer_not_to_say'],
    required: [true, 'Gender is required']
  },
  birthday: {
    type: Date,
    required: [true, 'Birthday is required'],
    validate: {
      validator: function(date) {
        return date <= new Date();
      },
      message: 'Birthday cannot be in the future'
    }
  },
  status: {
    type: String,
    enum: ['active', 'inactive', 'pending', 'suspended'],
    default: 'pending'
  },
  photo: {
    type: String,
    trim: true,
    validate: {
      validator: function(v) {
        if (!v) return true; // Allow empty values
        // Validate URL format (including Cloudinary URLs) or local file path
        return /^(https?:\/\/.*\.(jpg|jpeg|png|gif|webp|svg))|(https?:\/\/res\.cloudinary\.com\/.*\/)|(\/.*\.(jpg|jpeg|png|gif|webp|svg))$/i.test(v);
      },
      message: 'Please provide a valid photo URL or file path (jpg, jpeg, png, gif, webp, svg)'
    }
  },
  photoPublicId: {
    type: String,
    trim: true,
    // Store Cloudinary public ID for deletion purposes
  },
  legalGuardian: [legalGuardianSchema], // Array of legal guardians
  // Social media links
  socialMedia: {
    facebook: {
      type: String,
      trim: true,
      validate: {
        validator: function(v) {
          if (!v) return true; // Allow empty values
          return /^https?:\/\/(www\.)?facebook\.com\/.*/.test(v);
        },
        message: 'Please provide a valid Facebook URL'
      }
    },
    twitter: {
      type: String,
      trim: true,
      validate: {
        validator: function(v) {
          if (!v) return true; // Allow empty values
          return /^https?:\/\/(www\.)?(twitter\.com|x\.com)\/.*/.test(v);
        },
        message: 'Please provide a valid Twitter/X URL'
      }
    },
    tiktok: {
      type: String,
      trim: true,
      validate: {
        validator: function(v) {
          if (!v) return true; // Allow empty values
          return /^https?:\/\/(www\.)?tiktok\.com\/.*/.test(v);
        },
        message: 'Please provide a valid TikTok URL'
      }
    }
  }
}, {
  timestamps: true
});

// Indexes for better query performance
// Note: user and idNumber indexes are automatically created by unique: true
profileSchema.index({ status: 1 });

// Calculate age from birthday
profileSchema.virtual('age').get(function() {
  if (!this.birthday) return null;
  
  const today = new Date();
  const birthDate = new Date(this.birthday);
  let age = today.getFullYear() - birthDate.getFullYear();
  const monthDiff = today.getMonth() - birthDate.getMonth();
  
  if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < birthDate.getDate())) {
    age--;
  }
  
  return age;
});

// Check if user is a minor (under 18)
profileSchema.virtual('isMinor').get(function() {
  return this.age < 18;
});

// Get full name
profileSchema.virtual('fullName').get(function() {
  return `${this.firstname} ${this.lastname}`;
});

// Ensure virtuals are included in JSON output
profileSchema.set('toJSON', { virtuals: true });
profileSchema.set('toObject', { virtuals: true });

// Middleware to validate legal guardians for minors
profileSchema.pre('save', function(next) {
  if (this.isMinor && (!this.legalGuardian || this.legalGuardian.length === 0)) {
    return next(new Error('Legal guardian information is required for users under 18'));
  }
  next();
});

module.exports = mongoose.model('Profile', profileSchema); 