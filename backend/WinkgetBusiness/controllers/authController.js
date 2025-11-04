const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const Admin = require("../models/Admin");
const Vendor = require("../models/Vendor");
const User = require("../../WinkgetExpress/models/User");
const { uploadBuffer } = require("../utils/cloudinary");
const { cloudinary } = require("../utils/cloudinary");

function signToken(user) {
  console.log("jwtSecret",process.env.JWT_SECRET);
  return jwt.sign(
    {
      id: user._id.toString(),
      role: user.role,
      name: user.name,
      email: user.email,
    },
    process.env.JWT_SECRET,
    { expiresIn: "7d" }
  );
}

// Set secure HTTP-only cookie
function setAuthCookie(res, token) {
  res.cookie("authToken", token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict",
    maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days
    path: "/",
  });
}

// Clear auth cookie
function clearAuthCookie(res) {
  res.clearCookie("authToken", {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict",
    path: "/",
  });
}

// General signup
const signup = async (req, res) => {
  try {
    const { role, name, email, password, storeName, websiteUrl } = req.body;
    if (!role || !name || !email || !password)
      return res.status(400).json({ message: "Missing fields" });
    const passwordHash = await bcrypt.hash(password, 10);
    if (role === "admin") {
      // Allow creating first admin only
      const adminCount = await Admin.countDocuments();
      if (adminCount > 0)
        return res.status(409).json({
          message: "Admin account already exists. Please log in instead.",
        });
      const exists = await Admin.findOne({ email });
      if (exists)
        return res.status(409).json({ message: "Email already in use" });
      const admin = await Admin.create({
        name,
        email,
        passwordHash,
        role: "admin",
      });
      const token = signToken(admin);
      return res.json({
        token,
        user: {
          id: admin._id,
          role: "admin",
          name: admin.name,
          email: admin.email,
        },
      });
    }
    
    // User registration (regular users)
    if (role === "user") {
      const { phone } = req.body;
      const exists = await User.findOne({ email });
      if (exists)
        return res.status(409).json({ message: "Email already in use" });
      
      const newUser = await User.create({
        name,
        email,
        phone: phone || undefined,
        passwordHash,
        role: "user",
      });
      const token = signToken(newUser);
      // Return all user fields including profileImage, address (even if null initially)
      const userData = {
        id: newUser._id,
        role: "user",
        name: newUser.name,
        email: newUser.email,
        phone: newUser.phone !== undefined ? newUser.phone : null,
        profileImage: newUser.profileImage !== undefined ? newUser.profileImage : null,
        address: newUser.address !== undefined ? newUser.address : null,
        createdAt: newUser.createdAt || new Date(),
      };
      console.log("Signup - User data being returned:", JSON.stringify(userData, null, 2));
      return res.json({
        token,
        user: userData,
      });
    }
    
    if (role === "vendor") {
      if (!storeName)
        return res.status(400).json({ message: "storeName required" });
      const exists = await Vendor.findOne({ 
        $or: [
          { email },
          { ownerEmail: email },
          { storeName },
          { shopName: storeName }
        ] 
      });
      if (exists)
        return res.status(409).json({ message: "Email or store name already in use" });
      
      // Create vendor with proper field names
      const vendor = await Vendor.create({
        ownerName: name,
        name: name, // backward compatibility
        ownerEmail: email,
        email: email, // backward compatibility
        passwordHash,
        role: "vendor",
        shopName: storeName,
        storeName: storeName, // backward compatibility
        websiteUrl: websiteUrl,
        websiteLink: websiteUrl, // backward compatibility
        isApproved: false,
        approved: false, // backward compatibility
      });
      const token = signToken(vendor);
      return res.json({
        token,
        user: {
          id: vendor._id,
          role: "vendor",
          name: vendor.ownerName || vendor.name,
          email: vendor.ownerEmail || vendor.email,
          ownerName: vendor.ownerName,
          ownerEmail: vendor.ownerEmail,
          shopName: vendor.shopName,
          storeName: vendor.storeName,
          approved: vendor.isApproved || vendor.approved,
        },
      });
    }
    return res.status(400).json({ message: "Invalid role" });
  } catch (err) {
    console.error("❌ Signup error:", err);
    console.error("❌ Error details:", {
      message: err.message,
      stack: err.stack,
      code: err.code,
      name: err.name
    });
    res.status(500).json({ 
      message: "Server error",
      error: process.env.NODE_ENV === 'development' ? err.message : undefined
    });
  }
};

// Admin signup (first admin only)
const signupAdmin = async (req, res) => {
  try {
    const { name, email, password } = req.body || {};
    if (!name || !email || !password)
      return res.status(400).json({ message: "Missing fields" });

    // Check if admin already exists
    const adminCount = await Admin.countDocuments();
    console.log(adminCount);
    // if (adminCount > 0) return res.status(409).json({ message: 'Admin account already exists. Please log in instead.' });

    // Check for existing email
    const exists = await Admin.findOne({ email });
    if (exists)
      return res.status(409).json({ message: "Email already in use" });

    // Hash password properly
    const passwordHash = await bcrypt.hash(password, 12);

    // Create admin with only hashed password (no plain text)
    const admin = await Admin.create({
      name,
      email,
      passwordHash, // Only store hashed password
      role: "admin",
    });

    // Generate token and set cookie
    const token = signToken(admin);
    setAuthCookie(res, token);

    return res.status(201).json({
      token,
      user: {
        id: admin._id,
        role: "admin",
        name: admin.name,
        email: admin.email,
      },
    });
  } catch (err) {
    console.error("Admin signup error:", err);
    if (err.code === 11000) {
      return res.status(409).json({ message: "Email already exists" });
    }
    res.status(500).json({ message: "Server error" });
  }
};

// Vendor signup
const signupVendor = async (req, res) => {
  try {
    const {
      ownerName,
      shopName,
      aboutBusiness,
      ownerEmail,
      businessEmail,
      businessContact,
      registeredContact,
      password,
      dob,
      gender,
      businessAddress,
      ownerAddress,
      category,
      websiteLink,
      socialLinks,
    } = req.body || {};

    console.log("🔍 Vendor signup attempt:", {
      ownerName,
      ownerEmail,
      shopName,
    });
    console.log("📝 Full request body:", JSON.stringify(req.body, null, 2));

    if (!ownerName || !ownerEmail || !password || !shopName) {
      return res.status(400).json({
        message:
          "Missing required fields: ownerName, ownerEmail, password, shopName",
      });
    }

    // Check for existing vendor
    console.log("🔍 Checking for existing email:", ownerEmail);
    const existingEmail = await Vendor.findOne({
      $or: [
        { ownerEmail },
        { email: ownerEmail }, // Backward compatibility
      ],
    });

    console.log("🔍 Checking for existing shop name:", shopName);
    const existingShopName = await Vendor.findOne({
      $or: [
        { shopName },
        { storeName: shopName }, // Backward compatibility
      ],
    });

    console.log(
      "📧 Existing email result:",
      existingEmail ? "FOUND" : "NOT FOUND"
    );
    console.log(
      "🏪 Existing shop name result:",
      existingShopName ? "FOUND" : "NOT FOUND"
    );

    if (existingEmail) {
      console.log("❌ Email conflict detected:", existingEmail._id);
      return res.status(409).json({
        message: "Email already in use",
        field: "ownerEmail",
        value: ownerEmail,
      });
    }

    if (existingShopName) {
      console.log("❌ Shop name conflict detected:", existingShopName._id);
      return res.status(409).json({
        message: "Shop name already in use",
        field: "shopName",
        value: shopName,
      });
    }

    // Hash password with higher salt rounds for security
    const passwordHash = await bcrypt.hash(password, 12);

    const vendorData = {
      // New schema fields
      ownerName,
      shopName,
      aboutBusiness,
      ownerEmail,
      businessEmail,
      businessContact,
      registeredContact,
      passwordHash, // Only store hashed password, NO plain text
      dob: dob ? new Date(dob) : undefined,
      gender: gender && gender.trim() ? gender : undefined, // Only set if not empty
      businessAddress,
      ownerAddress,
      category,
      websiteLink,
      socialLinks,
      // Media (set below if uploaded)
      // Compliance
      gstinNumber: req.body.gstinNumber,
      gstinDocUrl: req.body.gstinDocUrl,
      role: "vendor",
      isApproved: false,

      // Backward compatibility fields
      name: ownerName,
      email: ownerEmail,
      storeName: shopName,
      websiteUrl: websiteLink,
      approved: false,
      briefInfo: aboutBusiness,
    };

    // Handle file uploads from multipart form-data (memory buffers via multer)
    try {
      if (req.files && req.files.ownerPic && req.files.ownerPic[0]) {
        const up = await uploadBuffer(req.files.ownerPic[0].buffer, `owner_${Date.now()}`);
        vendorData.ownerPic = up.secure_url || up.url;
      } else if (req.file && req.file.fieldname === 'ownerPic') {
        const up = await uploadBuffer(req.file.buffer, `owner_${Date.now()}`);
        vendorData.ownerPic = up.secure_url || up.url;
      }
      if (req.files && req.files.profileBanner && req.files.profileBanner[0]) {
        const up2 = await uploadBuffer(req.files.profileBanner[0].buffer, `banner_${Date.now()}`);
        vendorData.profileBanner = up2.secure_url || up2.url;
      }
      if (req.files && req.files.gstinDoc && req.files.gstinDoc[0]) {
        const up3 = await uploadBuffer(req.files.gstinDoc[0].buffer, `gst_${Date.now()}`);
        vendorData.gstinDocUrl = up3.secure_url || up3.url;
      }
    } catch (uploadErr) {
      console.error('Cloudinary upload failed:', uploadErr);
      // proceed without blocking signup; client can re-upload later
    }

    console.log(
      "✅ Creating vendor with data:",
      JSON.stringify(vendorData, null, 2)
    );
    const vendor = await Vendor.create(vendorData);
    console.log("✅ Vendor created successfully:", vendor._id);

    // Generate token and set secure cookie
    const token = signToken(vendor);
    setAuthCookie(res, token);
    console.log("✅ Token generated and cookie set for vendor:", vendor._id);

    return res.status(201).json({
      token,
      user: {
        id: vendor._id,
        role: "vendor",
        ownerName: vendor.ownerName,
        shopName: vendor.shopName,
        ownerEmail: vendor.ownerEmail,
        isApproved: vendor.isApproved,
        category: vendor.category,
      },
    });
  } catch (err) {
    console.error("Vendor signup error:", err);
    if (err.code === 11000) {
      // MongoDB duplicate key error
      const field = err.keyPattern?.ownerEmail
        ? "ownerEmail"
        : err.keyPattern?.shopName
        ? "shopName"
        : err.keyPattern?.email
        ? "ownerEmail"
        : err.keyPattern?.storeName
        ? "shopName"
        : "unknown";

      return res.status(409).json({
        message: `${
          field === "ownerEmail" ? "Email" : "Shop name"
        } already exists`,
        field,
        duplicateValue:
          err.keyValue?.[field] ||
          err.keyValue?.ownerEmail ||
          err.keyValue?.shopName,
      });
    }
    if (err.name === "ValidationError") {
      return res
        .status(400)
        .json({ message: "Validation error", errors: err.errors });
    }
    res.status(500).json({ message: "Server error" });
  }
};

// Login
const login = async (req, res) => {
  try {
    const { email, password, role } = req.body;

    if (!email || !password || !role) {
      return res.status(400).json({ message: "Missing credentials or role" });
    }

    console.log("🔐 Login attempt:", { email, role });

    // Find user based on role and email
    let Model;
    if (role === "admin") {
      Model = Admin;
    } else if (role === "user") {
      Model = User;
    } else {
      Model = Vendor;
    }
    
    const findQuery = role === "vendor" ? {
      $or: [
        { email },
        { ownerEmail: email }, // Support new schema field
      ]
    } : { email };
    
    const user = await Model.findOne(findQuery).select("+passwordHash"); // Explicitly select passwordHash

    if (!user) {
      console.log("❌ User not found:", email);
      return res.status(401).json({ message: "Invalid credentials" });
    }

    // Log user data retrieved from database during login
    if (role === "user") {
      console.log("Login - User found in database:", {
        id: user._id,
        name: user.name,
        email: user.email,
        phone: user.phone,
        profileImage: user.profileImage,
        address: user.address,
        hasPhone: !!user.phone,
        hasProfileImage: !!user.profileImage,
        hasAddress: !!user.address,
      });
    }

    // Verify password
    const isPasswordValid = await bcrypt.compare(password, user.passwordHash);
    if (!isPasswordValid) {
      console.log("❌ Invalid password for user:", email);
      return res.status(401).json({ message: "Invalid credentials" });
    }

    // Generate token and set secure cookie
    const token = signToken(user);
    setAuthCookie(res, token);

    console.log("✅ Login successful for user:", email);

    // Return appropriate user data based on role
    let userData;
    if (role === "admin") {
      userData = {
        id: user._id,
        role: user.role,
        name: user.name,
        email: user.email,
      };
     } else if (role === "user") {
       // Return all user fields including profileImage, address, etc.
       userData = {
         id: user._id,
         role: user.role,
         name: user.name,
         email: user.email,
         phone: user.phone !== undefined && user.phone !== null ? user.phone : null,
         profileImage: user.profileImage !== undefined && user.profileImage !== null ? user.profileImage : null,
         address: user.address !== undefined && user.address !== null ? user.address : null,
         createdAt: user.createdAt || new Date(),
       };
       console.log("Login - User data being returned:", JSON.stringify(userData, null, 2));
    } else {
      userData = {
        id: user._id,
        role: user.role,
        ownerName: user.ownerName || user.name,
        shopName: user.shopName || user.storeName,
        ownerEmail: user.ownerEmail || user.email,
        isApproved: user.isApproved || user.approved,
        category: user.category,
      };
    }

    res.json({
      token,
      user: userData,
      message: "Login successful",
    });
  } catch (err) {
    console.error("Login error:", err);
    res.status(500).json({ message: "Server error" });
  }
};

// Logout
const logout = async (req, res) => {
  try {
    clearAuthCookie(res);
    console.log("✅ Logout successful");
    res.json({ message: "Logout successful" });
    
  } catch (err) {
    console.error("Logout error:", err);
    res.status(500).json({ message: "Server error" });
  }
};

// Verify token and get current user
const getCurrentUser = async (req, res) => {
  try {
    // This should be called after verifyToken middleware
    const user = req.user;

    if (!user) {
      console.error("getCurrentUser: No user in request");
      return res.status(401).json({ message: "Not authenticated" });
    }

    if (!user.id) {
      console.error("getCurrentUser: No user ID in JWT token");
      return res.status(400).json({ message: "Invalid token: missing user ID" });
    }

    // Return appropriate user data based on role
    let userData;
    if (user.role === "admin") {
      const admin = await Admin.findById(user.id).select("-passwordHash");
      userData = {
        id: admin._id,
        role: admin.role,
        name: admin.name,
        email: admin.email,
      };
    } else if (user.role === "user") {
      try {
        if (!User) {
          console.error("User model is not imported/available");
          return res.status(500).json({ message: "Database model error" });
        }
        
        const regularUser = await User.findById(user.id).select("-passwordHash -password");
        
        if (!regularUser) {
          console.error("User not found with ID:", user.id);
          // Try finding by email as fallback
          if (user.email) {
            const userByEmail = await User.findOne({ email: user.email }).select("-passwordHash -password");
            if (userByEmail) {
              const fallbackUser = userByEmail;
              userData = {
                id: fallbackUser._id || fallbackUser.id,
                role: fallbackUser.role || "user",
                name: fallbackUser.name || "",
                email: fallbackUser.email || "",
                phone: fallbackUser.phone !== undefined ? fallbackUser.phone : null,
                profileImage: fallbackUser.profileImage !== undefined ? fallbackUser.profileImage : null,
                address: fallbackUser.address !== undefined ? fallbackUser.address : null,
                createdAt: fallbackUser.createdAt || new Date(),
              };
            } else {
              return res.status(404).json({ message: "User not found" });
            }
          } else {
            return res.status(404).json({ message: "User not found" });
          }
        } else {
          // Explicitly get all fields to ensure nothing is missed
          userData = {
            id: regularUser._id || regularUser.id,
            role: regularUser.role || "user",
            name: regularUser.name || "",
            email: regularUser.email || "",
            phone: regularUser.phone !== undefined && regularUser.phone !== null ? regularUser.phone : null,
            profileImage: regularUser.profileImage !== undefined && regularUser.profileImage !== null ? regularUser.profileImage : null,
            address: regularUser.address !== undefined && regularUser.address !== null ? regularUser.address : null,
            createdAt: regularUser.createdAt || new Date(),
          };
        }
      } catch (dbError) {
        console.error("Database error in getCurrentUser:", dbError);
        console.error("Error details:", {
          name: dbError.name,
          message: dbError.message,
          stack: dbError.stack
        });
        throw dbError; // Re-throw to be caught by outer catch
      }
    } else {
      const vendor = await Vendor.findById(user.id).select("-passwordHash");
      userData = {
        id: vendor._id,
        role: vendor.role,
        ownerName: vendor.ownerName || vendor.name,
        shopName: vendor.shopName || vendor.storeName,
        ownerEmail: vendor.ownerEmail || vendor.email,
        isApproved: vendor.isApproved || vendor.approved,
        category: vendor.category,
      };
    }

    // Ensure userData is defined before sending response
    if (!userData) {
      console.error("userData is undefined - this should not happen");
      return res.status(500).json({ 
        message: "Failed to fetch user data",
        error: "User data was not properly retrieved"
      });
    }

    res.json({ user: userData });
  } catch (err) {
    console.error("Get current user error:", err);
    console.error("Error name:", err.name);
    console.error("Error message:", err.message);
    console.error("Error stack:", err.stack);
    
    // More specific error handling
    if (err.name === 'CastError' || err.message?.includes('Cast to ObjectId')) {
      return res.status(400).json({ 
        message: "Invalid user ID format",
        error: err.message 
      });
    }
    
    res.status(500).json({ 
      message: "Server error",
      error: process.env.NODE_ENV === 'development' ? err.message : 'Internal server error'
    });
  }
};

// Update current user profile
const updateCurrentUser = async (req, res) => {
  try {
    const user = req.user;

    if (!user) {
      return res.status(401).json({ message: "Not authenticated" });
    }

    // Only allow regular users to update their profile
    if (user.role !== "user") {
      return res.status(403).json({ message: "Profile update only available for regular users" });
    }

    const { name, profileImage, address } = req.body;
    console.log("updateCurrentUser - Received data:", { name, profileImage, address });
    const updateData = {};

    // Only allow updating name, profileImage, and address
    if (name !== undefined) updateData.name = name.trim();
    if (profileImage !== undefined) updateData.profileImage = profileImage?.trim() || undefined;
    if (address !== undefined) {
      // User model stores address as a STRING, not an object
      // Convert to string if needed
      if (typeof address === 'string') {
        // If it's already a string, use it directly (trim empty strings)
        updateData.address = address.trim() || undefined;
      } else if (typeof address === 'object' && address !== null) {
        // Legacy support: if address is an object, try to extract street or join all parts
        const addressParts = [];
        if (address.street?.trim()) addressParts.push(address.street.trim());
        if (address.city?.trim()) addressParts.push(address.city.trim());
        if (address.state?.trim()) addressParts.push(address.state.trim());
        if (address.zipCode?.trim()) addressParts.push(address.zipCode.trim());
        if (address.country?.trim()) addressParts.push(address.country.trim());
        
        // Join parts with comma and space, or use undefined if empty
        updateData.address = addressParts.length > 0 ? addressParts.join(', ') : undefined;
      } else {
        updateData.address = undefined;
      }
    }
    
    console.log("updateCurrentUser - Prepared updateData:", JSON.stringify(updateData, null, 2));

    // Remove sensitive fields that shouldn't be updated
    delete updateData.email;
    delete updateData.phone;
    delete updateData.password;
    delete updateData.passwordHash;
    delete updateData.role;

    console.log("updateCurrentUser - Updating user with ID:", user.id);
    const updatedUser = await User.findByIdAndUpdate(
      user.id,
      updateData,
      { new: true, runValidators: true }
    ).select("-passwordHash");

    if (!updatedUser) {
      console.error("updateCurrentUser - User not found with ID:", user.id);
      return res.status(404).json({ message: "User not found" });
    }

    console.log("updateCurrentUser - User updated successfully");
    const userData = {
      id: updatedUser._id,
      role: updatedUser.role,
      name: updatedUser.name,
      email: updatedUser.email,
      phone: updatedUser.phone,
      profileImage: updatedUser.profileImage,
      address: updatedUser.address,
      createdAt: updatedUser.createdAt,
    };

    console.log("updateCurrentUser - Returning updated user data:", JSON.stringify(userData, null, 2));
    res.json({ user: userData });
  } catch (err) {
    console.error("Update user profile error:", err);
    console.error("Error name:", err.name);
    console.error("Error message:", err.message);
    console.error("Error stack:", err.stack);
    
    if (err.name === "ValidationError") {
      console.error("Validation errors:", err.errors);
      return res.status(400).json({ 
        message: "Validation error", 
        errors: err.errors 
      });
    }
    
    res.status(500).json({ 
      message: "Server error",
      error: process.env.NODE_ENV === 'development' ? err.message : 'Internal server error'
    });
  }
};

// Upload profile image
const uploadProfileImage = async (req, res) => {
  try {
    const user = req.user;

    if (!user) {
      return res.status(401).json({ message: "Not authenticated" });
    }

    // Only allow regular users to update their profile image
    if (user.role !== "user") {
      return res.status(403).json({ message: "Profile image update only available for regular users" });
    }

    const { file } = req.body;

    if (!file) {
      return res.status(400).json({ message: "Image file is required" });
    }

    // Check if file is a base64 data URI
    if (!file.startsWith('data:image/')) {
      return res.status(400).json({ message: "Invalid image format. Expected base64 data URI." });
    }

    // Extract base64 data from data URI
    const base64Data = file.split(',')[1] || file;
    const imageBuffer = Buffer.from(base64Data, 'base64');

    // Generate unique filename for the user's profile image
    const filename = `user_profiles/${user.id}/${Date.now()}`;

    // Upload to Cloudinary
    let uploadResult;
    try {
      uploadResult = await new Promise((resolve, reject) => {
        cloudinary.uploader.upload_stream(
          {
            folder: 'winkget/user_profiles',
            public_id: `${user.id}/${Date.now()}`,
            resource_type: 'image',
            transformation: [
              { width: 500, height: 500, crop: 'fill', gravity: 'face' },
              { quality: 'auto', fetch_format: 'auto' }
            ]
          },
          (error, result) => {
            if (error) return reject(error);
            resolve(result);
          }
        ).end(imageBuffer);
      });
    } catch (uploadError) {
      console.error("Cloudinary upload error:", uploadError);
      return res.status(500).json({ message: "Failed to upload image to cloud storage", error: uploadError.message });
    }

    const imageUrl = uploadResult.secure_url || uploadResult.url;

    if (!imageUrl) {
      return res.status(500).json({ message: "Failed to get image URL from upload service" });
    }

    // Update user's profileImage in database
    const updatedUser = await User.findByIdAndUpdate(
      user.id,
      { profileImage: imageUrl },
      { new: true, runValidators: true }
    ).select("-passwordHash -password");

    if (!updatedUser) {
      return res.status(404).json({ message: "User not found" });
    }

    const userData = {
      id: updatedUser._id,
      role: updatedUser.role,
      name: updatedUser.name,
      email: updatedUser.email,
      phone: updatedUser.phone,
      profileImage: updatedUser.profileImage,
      address: updatedUser.address,
      createdAt: updatedUser.createdAt,
    };

    res.json({
      success: true,
      message: "Profile image uploaded successfully",
      profileImage: imageUrl,
      user: userData
    });
  } catch (err) {
    console.error("Upload profile image error:", err);
    console.error("Error name:", err.name);
    console.error("Error message:", err.message);
    console.error("Error stack:", err.stack);
    
    res.status(500).json({ 
      message: "Server error",
      error: process.env.NODE_ENV === 'development' ? err.message : 'Internal server error'
    });
  }
};

module.exports = {
  signup,
  signupAdmin,
  signupVendor,
  login,
  logout,
  getCurrentUser,
  updateCurrentUser,
  uploadProfileImage,
};
