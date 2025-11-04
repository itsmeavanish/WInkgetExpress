require('dotenv').config();
const cloudinary = require('cloudinary').v2;

const {
  CLOUD_NAME = '',
  CLOUDINARY_CLOUD_NAME = '',
  API_KEY = '',
  CLOUDINARY_API_KEY = '',
  API_SECRET = '',
  CLOUDINARY_API_SECRET = '',
  FOLDER_NAME = 'winkget'
} = process.env;

// Support both naming conventions
const cloudName = CLOUD_NAME || CLOUDINARY_CLOUD_NAME;
const apiKey = API_KEY || CLOUDINARY_API_KEY;
const apiSecret = API_SECRET || CLOUDINARY_API_SECRET;

if (!cloudName || !apiKey || !apiSecret) {
  console.warn('Cloudinary credentials missing. Image uploads will fail.');
}

cloudinary.config({
  cloud_name: cloudName,
  api_key: apiKey,
  api_secret: apiSecret,
});

function uploadBuffer(buffer, filename, folder = FOLDER_NAME) {
  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      { folder, resource_type: 'image', public_id: undefined, filename_override: filename },
      (error, result) => {
        if (error) return reject(error);
        resolve(result);
      }
    );
    stream.end(buffer);
  });
}

// Upload from base64/data URI
function uploadDataURI(dataURI, folder = FOLDER_NAME) {
  return new Promise((resolve, reject) => {
    if (!cloudName || !apiKey || !apiSecret) {
      return reject(new Error('Cloudinary credentials not configured'));
    }
    
    cloudinary.uploader.upload(
      dataURI,
      {
        folder,
        resource_type: 'image',
      },
      (error, result) => {
        if (error) {
          console.error('Cloudinary upload error:', error);
          return reject(error);
        }
        resolve(result);
      }
    );
  });
}

module.exports = { cloudinary, uploadBuffer, uploadDataURI };

