const Vendor = require("../models/Vendor");
const Product = require("../models/Product");
const bcrypt = require("bcryptjs");
const { uploadBuffer } = require("../utils/cloudinary");

// List vendors (with optional approved filter and search)
const getVendors = async (req, res) => {
  try {
    const {
      approved,
      category,
      city,
      search,
      limit = 20,
      page = 1,
    } = req.query;
    const filter = {};

    if (approved === "true") filter.isApproved = true;
    if (approved === "false") filter.isApproved = false;
    if (category) filter.category = category;
    if (city) filter["businessAddress.city"] = city;

    // Text search
    if (search) {
      filter.$text = { $search: search };
    }

    const skip = (page - 1) * limit;
    const vendors = await Vendor.find(filter)
      .select("-password -passwordHash") // Exclude password fields
      .sort({ averageRating: -1, createdAt: -1 })
      .skip(skip)
      .limit(parseInt(limit))
      .populate("reviews.userId", "name email");

    const total = await Vendor.countDocuments(filter);

    res.json({
      vendors,
      pagination: {
        total,
        page: parseInt(page),
        limit: parseInt(limit),
        pages: Math.ceil(total / limit),
      },
    });
  } catch (err) {
    console.error("Error fetching vendors:", err);
    res.status(500).json({ message: "Server error" });
  }
};

// Get vendor by id with products
const getVendorById = async (req, res) => {
  try {
    const { includeProducts = false, productLimit = 10 } = req.query;
    console.log(req.params.id);
    let vendor = await Vendor.findById(req.params.id)
      .select("-password -passwordHash")
      .populate("reviews.userId", "name email");

    if (!vendor) return res.status(404).json({ message: "Vendor not found" });

    if (includeProducts === "true") {
      const products = await Product.find({
        vendorRef: req.params.id,
        isActive: true,
      })
        .sort({ createdAt: -1 })
        .limit(parseInt(productLimit))
        .select("-vendorRef");

      vendor = vendor.toObject();
      vendor.products = products;
    }

    res.json(vendor);
  } catch (err) {
    console.error("Error fetching vendor:", err);
    res.status(500).json({ message: "Server error" });
  }
};

// Get current vendor profile (authenticated vendor)
const getCurrentVendor = async (req, res) => {
  try {
    const vendor = await Vendor.findById(req.user.id)
      .select("-password -passwordHash")
      .populate("reviews.userId", "name email");

    if (!vendor) return res.status(404).json({ message: "Vendor not found" });

    // Get vendor's products count
    const productCount = await Product.countDocuments({
      vendorRef: req.user.id,
    });
    const activeProductCount = await Product.countDocuments({
      vendorRef: req.user.id,
      isActive: true,
    });

    const vendorData = vendor.toObject();
    vendorData.stats = {
      totalProducts: productCount,
      activeProducts: activeProductCount,
      totalSold: await Product.aggregate([
        { $match: { vendorRef: req.user.id } },
        { $group: { _id: null, total: { $sum: "$sold" } } },
      ]).then((result) => result[0]?.total || 0),
    };

    res.json(vendorData);
  } catch (err) {
    console.error("Error fetching current vendor:", err);
    res.status(500).json({ message: "Server error" });
  }
};

// Update current vendor profile
const updateCurrentVendor = async (req, res) => {
  try {
    const updateData = { ...req.body };

    // Remove sensitive fields that shouldn't be updated directly
    delete updateData.password;
    delete updateData.passwordHash;
    delete updateData.isApproved;
    delete updateData.role;
    delete updateData.reviews;
    delete updateData.averageRating;
    delete updateData.totalReviews;

    console.log(
      "🔁 updateCurrentVendor called by:",
      req.user?.id,
      "updateData:",
      JSON.stringify(updateData)
    );
    const vendor = await Vendor.findByIdAndUpdate(req.user.id, updateData, {
      new: true,
      runValidators: true,
    }).select("-password -passwordHash");

    console.log(
      "🔁 updateCurrentVendor result for user:",
      req.user?.id,
      "vendorId:",
      vendor?._id
    );

    if (!vendor) return res.status(404).json({ message: "Vendor not found" });

    res.json(vendor);
  } catch (err) {
    console.error("Error updating vendor:", err);
    if (err.name === "ValidationError") {
      return res
        .status(400)
        .json({ message: "Validation error", errors: err.errors });
    }
    res.status(500).json({ message: "Server error" });
  }
};

// Upload vendor documents
const uploadDocument = async (req, res) => {
  try {
    const { type, documentUrl, documentName } = req.body;

    if (!type || !documentUrl || !documentName) {
      return res
        .status(400)
        .json({ message: "Type, documentUrl, and documentName are required" });
    }

    const document = {
      type,
      documentUrl,
      documentName,
      uploadedAt: new Date(),
      verified: false,
    };

    const vendor = await Vendor.findByIdAndUpdate(
      req.user.id,
      { $push: { documents: document } },
      { new: true }
    ).select("-password -passwordHash");

    if (!vendor) return res.status(404).json({ message: "Vendor not found" });

    res.json(vendor);
  } catch (err) {
    console.error("Error uploading document:", err);
    res.status(500).json({ message: "Server error" });
  }
};

// Update business images
const updateBusinessImages = async (req, res) => {
  try {
    const { businessPosts, profileBanner, ownerPic, gstinDocUrl, gstinNumber } =
      req.body;
    const updateData = {};

    if (businessPosts) updateData.businessPosts = businessPosts;
    if (profileBanner) updateData.profileBanner = profileBanner;
    if (ownerPic) updateData.ownerPic = ownerPic;
    if (gstinDocUrl) updateData.gstinDocUrl = gstinDocUrl;
    if (gstinNumber) updateData.gstinNumber = gstinNumber;

    const vendor = await Vendor.findByIdAndUpdate(req.user.id, updateData, {
      new: true,
    }).select("-password -passwordHash");

    if (!vendor) return res.status(404).json({ message: "Vendor not found" });

    res.json(vendor);
  } catch (err) {
    console.error("Error updating business images:", err);
    res.status(500).json({ message: "Server error" });
  }
};

// Admin: Approve vendor
const approveVendor = async (req, res) => {
  try {
    const vendor = await Vendor.findByIdAndUpdate(
      req.params.id,
      { isApproved: true },
      { new: true }
    ).select("-password -passwordHash");

    if (!vendor) return res.status(404).json({ message: "Vendor not found" });
    res.json(vendor);
  } catch (err) {
    console.error("Error approving vendor:", err);
    res.status(500).json({ message: "Server error" });
  }
};

// Admin: Reject vendor
const rejectVendor = async (req, res) => {
  try {
    const vendor = await Vendor.findByIdAndUpdate(
      req.params.id,
      { isApproved: false },
      { new: true }
    ).select("-password -passwordHash");

    if (!vendor) return res.status(404).json({ message: "Vendor not found" });
    res.json(vendor);
  } catch (err) {
    console.error("Error rejecting vendor:", err);
    res.status(500).json({ message: "Server error" });
  }
};

// Admin: Create vendor
const createVendor = async (req, res) => {
  try {
    console.log("🔍 Admin creating vendor - Request body keys:", Object.keys(req.body || {}));
    console.log("🔍 Request files:", req.files ? Object.keys(req.files) : 'No files');
    
    // Parse JSON string fields from FormData
    let businessAddress = req.body.businessAddress;
    let ownerAddress = req.body.ownerAddress;
    let socialLinks = req.body.socialLinks;
    
    // Parse JSON strings if they exist
    try {
      if (typeof businessAddress === 'string' && businessAddress.trim()) {
        businessAddress = JSON.parse(businessAddress);
      } else if (!businessAddress || (typeof businessAddress === 'object' && Object.keys(businessAddress).length === 0)) {
        businessAddress = undefined;
      }
    } catch (e) {
      console.warn('Failed to parse businessAddress:', e);
      businessAddress = undefined;
    }
    
    try {
      if (typeof ownerAddress === 'string' && ownerAddress.trim()) {
        ownerAddress = JSON.parse(ownerAddress);
      } else if (!ownerAddress || (typeof ownerAddress === 'object' && Object.keys(ownerAddress).length === 0)) {
        ownerAddress = undefined;
      }
    } catch (e) {
      console.warn('Failed to parse ownerAddress:', e);
      ownerAddress = undefined;
    }
    
    try {
      if (typeof socialLinks === 'string' && socialLinks.trim()) {
        socialLinks = JSON.parse(socialLinks);
      } else if (!socialLinks || (typeof socialLinks === 'object' && Object.keys(socialLinks).length === 0)) {
        socialLinks = undefined;
      }
    } catch (e) {
      console.warn('Failed to parse socialLinks:', e);
      socialLinks = undefined;
    }

    // Extract form fields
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
      category,
      websiteLink,
      gstinNumber,
      isApproved,
    } = req.body || {};

    console.log("🔍 Extracted fields:", {
      ownerName: ownerName ? 'present' : 'missing',
      shopName: shopName ? 'present' : 'missing',
      ownerEmail: ownerEmail ? 'present' : 'missing',
      password: password ? 'present' : 'missing',
    });

    // Validate required fields
    if (!ownerName || !ownerEmail || !password || !shopName) {
      const missing = [];
      if (!ownerName) missing.push('ownerName');
      if (!ownerEmail) missing.push('ownerEmail');
      if (!password) missing.push('password');
      if (!shopName) missing.push('shopName');
      
      return res.status(400).json({
        message: `Missing required fields: ${missing.join(', ')}`,
        missingFields: missing,
      });
    }

    // Check for existing vendor
    const existingEmail = await Vendor.findOne({
      $or: [
        { ownerEmail },
        { email: ownerEmail }, // Backward compatibility
      ],
    });

    const existingShopName = await Vendor.findOne({
      $or: [
        { shopName },
        { storeName: shopName }, // Backward compatibility
      ],
    });

    if (existingEmail) {
      return res.status(409).json({
        message: "Email already in use",
        field: "ownerEmail",
        value: ownerEmail,
      });
    }

    if (existingShopName) {
      return res.status(409).json({
        message: "Shop name already in use",
        field: "shopName",
        value: shopName,
      });
    }

    // Hash password
    const passwordHash = await bcrypt.hash(password, 12);

    // Build vendor data
    const vendorData = {
      // New schema fields
      ownerName,
      shopName,
      aboutBusiness: aboutBusiness || undefined,
      ownerEmail,
      businessEmail: businessEmail || undefined,
      businessContact: businessContact || undefined,
      registeredContact: registeredContact || undefined,
      passwordHash,
      dob: dob ? new Date(dob) : undefined,
      gender: gender && gender.trim() ? gender : undefined,
      businessAddress: businessAddress || undefined,
      ownerAddress: ownerAddress || undefined,
      category: category || undefined,
      websiteLink: websiteLink || undefined,
      socialLinks: socialLinks || undefined,
      gstinNumber: gstinNumber || undefined,
      role: "vendor",
      // Admin creates vendors as approved by default
      // Only set to false if explicitly 'false' or false, otherwise default to true
      isApproved: isApproved === 'false' || isApproved === false ? false : true,
      
      // Backward compatibility fields
      name: ownerName,
      email: ownerEmail,
      storeName: shopName,
      websiteUrl: websiteLink,
      approved: isApproved === 'false' || isApproved === false ? false : true,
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
      // proceed without blocking creation; admin can re-upload later
    }

    console.log("✅ Creating vendor with data:", {
      ownerName: vendorData.ownerName,
      shopName: vendorData.shopName,
      ownerEmail: vendorData.ownerEmail,
      isApproved: vendorData.isApproved,
    });

    const vendor = await Vendor.create(vendorData);
    const vendorResponse = vendor.toObject();
    delete vendorResponse.password;
    delete vendorResponse.passwordHash;
    
    console.log("✅ Vendor created successfully:", vendor._id);
    
    res.status(201).json(vendorResponse);
  } catch (err) {
    console.error("Error creating vendor:", err);
    if (err.code === 11000) {
      return res
        .status(409)
        .json({ message: "Email or shop name already exists" });
    }
    if (err.name === "ValidationError") {
      return res
        .status(400)
        .json({ message: "Validation error", errors: err.errors });
    }
    res.status(500).json({ message: "Server error", error: process.env.NODE_ENV === 'development' ? err.message : undefined });
  }
};

// Admin: Update vendor
const updateVendor = async (req, res) => {
  try {
    const vendor = await Vendor.findByIdAndUpdate(req.params.id, req.body, {
      new: true,
      runValidators: true,
    }).select("-password -passwordHash");

    if (!vendor) return res.status(404).json({ message: "Vendor not found" });
    res.json(vendor);
  } catch (err) {
    console.error("Error updating vendor:", err);
    if (err.name === "ValidationError") {
      return res
        .status(400)
        .json({ message: "Validation error", errors: err.errors });
    }
    res.status(500).json({ message: "Server error" });
  }
};

// Admin: Delete vendor
const deleteVendor = async (req, res) => {
  try {
    // Check if vendor has products
    const productCount = await Product.countDocuments({
      vendorRef: req.params.id,
    });
    if (productCount > 0) {
      return res.status(400).json({
        message:
          "Cannot delete vendor with existing products. Please delete products first.",
      });
    }

    const vendor = await Vendor.findByIdAndDelete(req.params.id);
    if (!vendor) return res.status(404).json({ message: "Vendor not found" });

    res.json({ success: true });
  } catch (err) {
    console.error("Error deleting vendor:", err);
    res.status(500).json({ message: "Server error" });
  }
};

// Get vendor statistics
const getVendorStats = async (req, res) => {
  try {
    const vendorId = req.user.id;

    const stats = await Product.aggregate([
      { $match: { vendorRef: vendorId } },
      {
        $group: {
          _id: null,
          totalProducts: { $sum: 1 },
          totalUnits: { $sum: "$units" },
          totalSold: { $sum: "$sold" },
          averagePrice: { $avg: "$price" },
          totalRevenue: { $sum: { $multiply: ["$sold", "$price"] } },
        },
      },
    ]);

    const categoryStats = await Product.aggregate([
      { $match: { vendorRef: vendorId } },
      {
        $group: {
          _id: "$category",
          count: { $sum: 1 },
          totalSold: { $sum: "$sold" },
        },
      },
      { $sort: { count: -1 } },
    ]);

    const result = {
      overall: stats[0] || {
        totalProducts: 0,
        totalUnits: 0,
        totalSold: 0,
        averagePrice: 0,
        totalRevenue: 0,
      },
      byCategory: categoryStats,
    };

    res.json(result);
  } catch (err) {
    console.error("Error fetching vendor stats:", err);
    res.status(500).json({ message: "Server error" });
  }
};

// Get vendors by category (public route) - Case-insensitive filtering
const getVendorsByCategory = async (req, res) => {
  try {
    const { category } = req.params;
    const { limit = 20, page = 1, city } = req.query;

    console.log("🔍 getVendorsByCategory called with:", {
      category,
      limit,
      page,
      city,
    });

    // Validate category parameter
    if (!category || category.trim() === "") {
      console.log("❌ Invalid category parameter");
      return res.status(400).json({
        success: false,
        message: "Category parameter is required",
        vendors: [],
        totalFound: 0,
      });
    }

    // Case-insensitive category filtering using regex
    const filter = {
      category: { $regex: new RegExp(`^${category.trim()}$`, "i") }, // Case-insensitive exact match
      isApproved: true, // Only show approved vendors
    };

    // Optional city filter (also case-insensitive)
    if (city && city.trim() !== "") {
      filter["businessAddress.city"] = { $regex: new RegExp(city.trim(), "i") };
    }

    const skip = (page - 1) * limit;

    console.log("🔍 MongoDB filter:", JSON.stringify(filter, null, 2));

    // Query the WB_Vendor collection in MongoDB
    const vendors = await Vendor.find(filter)
      .select("-password -passwordHash -password") // Exclude all password fields
      .sort({ averageRating: -1, createdAt: -1 }) // Sort by rating first, then by creation date
      .skip(skip)
      .limit(parseInt(limit))
      .populate("reviews.userId", "name email"); // Populate review user details

    const total = await Vendor.countDocuments(filter);

    console.log(`✅ Found ${vendors.length} vendors out of ${total} total`);

    // Enhanced JSON response with proper error handling
    res.json({
      success: true,
      vendors,
      category: category.trim(),
      totalFound: total,
      pagination: {
        total,
        page: parseInt(page),
        limit: parseInt(limit),
        pages: Math.ceil(total / limit),
      },
      message:
        total > 0
          ? `${total} vendor${
              total === 1 ? "" : "s"
            } found in "${category}" category`
          : `No vendors found in "${category}" category`,
      filters: {
        category: category.trim(),
        city: city ? city.trim() : null,
        approved: true,
      },
    });
  } catch (err) {
    console.error("Error fetching vendors by category:", err);

    // Proper error handling for different error types
    if (err.name === "CastError") {
      return res.status(400).json({
        success: false,
        message: "Invalid category parameter format",
        vendors: [],
        totalFound: 0,
      });
    }

    res.status(500).json({
      success: false,
      message: "Server error while fetching vendors",
      vendors: [],
      totalFound: 0,
      error: process.env.NODE_ENV === "development" ? err.message : undefined,
    });
  }
};

// Add business post
const addBusinessPost = async (req, res) => {
  try {
    const { title, description } = req.body;
    let imageUrl = req.body.image;

    if (!title) {
      return res.status(400).json({ message: "Title is required" });
    }

    // Handle image upload if file is provided
    if (req.file && req.file.buffer) {
      try {
        const uploadResult = await uploadBuffer(
          req.file.buffer,
          `business_post_${Date.now()}`,
          "winkget/vendors/posts"
        );
        imageUrl = uploadResult.secure_url || uploadResult.url;
      } catch (uploadErr) {
        console.error("Post image upload failed:", uploadErr);
        return res.status(500).json({ message: "Failed to upload image" });
      }
    }

    if (!imageUrl) {
      return res.status(400).json({ message: "Image is required" });
    }

    const newPost = {
      title,
      description: description || "",
      image: imageUrl,
      createdAt: new Date(),
    };

    const vendor = await Vendor.findByIdAndUpdate(
      req.user.id,
      { $push: { businessPosts: newPost } },
      { new: true }
    ).select("-password -passwordHash");

    if (!vendor) return res.status(404).json({ message: "Vendor not found" });

    res.json(vendor);
  } catch (err) {
    console.error("Error adding business post:", err);
    res.status(500).json({ message: "Server error" });
  }
};

// Update business post
const updateBusinessPost = async (req, res) => {
  try {
    const { postId } = req.params;
    const { title, description } = req.body;
    let imageUrl = req.body.image;

    const vendor = await Vendor.findById(req.user.id);
    if (!vendor) return res.status(404).json({ message: "Vendor not found" });

    const postIndex = vendor.businessPosts.findIndex(
      (post) => String(post._id) === String(postId)
    );

    if (postIndex === -1) {
      return res.status(404).json({ message: "Post not found" });
    }

    // Handle image upload if file is provided
    if (req.file && req.file.buffer) {
      try {
        const uploadResult = await uploadBuffer(
          req.file.buffer,
          `business_post_${Date.now()}`,
          "winkget/vendors/posts"
        );
        imageUrl = uploadResult.secure_url || uploadResult.url;
      } catch (uploadErr) {
        console.error("Post image upload failed:", uploadErr);
        return res.status(500).json({ message: "Failed to upload image" });
      }
    }

    // Update post fields
    if (title) vendor.businessPosts[postIndex].title = title;
    if (description !== undefined) vendor.businessPosts[postIndex].description = description;
    if (imageUrl) vendor.businessPosts[postIndex].image = imageUrl;

    await vendor.save();

    const updatedVendor = await Vendor.findById(req.user.id).select("-password -passwordHash");
    res.json(updatedVendor);
  } catch (err) {
    console.error("Error updating business post:", err);
    res.status(500).json({ message: "Server error" });
  }
};

// Delete business post
const deleteBusinessPost = async (req, res) => {
  try {
    const { postId } = req.params;

    const vendor = await Vendor.findById(req.user.id);
    if (!vendor) return res.status(404).json({ message: "Vendor not found" });

    const postIndex = vendor.businessPosts.findIndex(
      (post) => String(post._id) === String(postId)
    );

    if (postIndex === -1) {
      return res.status(404).json({ message: "Post not found" });
    }

    vendor.businessPosts.splice(postIndex, 1);
    await vendor.save();

    const updatedVendor = await Vendor.findById(req.user.id).select("-password -passwordHash");
    res.json(updatedVendor);
  } catch (err) {
    console.error("Error deleting business post:", err);
    res.status(500).json({ message: "Server error" });
  }
};

module.exports = {
  getVendors,
  getVendorById,
  getCurrentVendor,
  updateCurrentVendor,
  uploadDocument,
  updateBusinessImages,
  approveVendor,
  rejectVendor,
  createVendor,
  updateVendor,
  deleteVendor,
  getVendorStats,
  getVendorsByCategory,
  addBusinessPost,
  updateBusinessPost,
  deleteBusinessPost,
};
