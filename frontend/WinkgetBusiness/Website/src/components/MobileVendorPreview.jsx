import React, { useState } from "react";
import { updateVendorProfile } from "../services/vendorService";

export default function MobileVendorPreview({ vendorData }) {
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");

  if (!vendorData) {
    return (
      <div className="w-[375px] h-[560px] bg-gray-100 rounded-lg shadow-2xl border-8 border-gray-800 mx-auto overflow-hidden">
        <div className="flex items-center justify-center h-full text-gray-400">
          Loading preview...
        </div>
      </div>
    );
  }

  const getDisplayName = () => {
    return vendorData.shopName || vendorData.ownerName || "Business Name";
  };

  const getAddress = () => {
    if (!vendorData.businessAddress) return "Address not set";
    const { street, city, state, pincode } = vendorData.businessAddress;
    const parts = [street, city, state, pincode].filter(Boolean);
    return parts.length > 0 ? parts.join(", ") : "Address not set";
  };

  const getRating = () => {
    return vendorData.averageRating?.toFixed(1) || "0.0";
  };

  return (
    <div className="w-[375px] h-[560px] bg-white rounded-lg shadow-2xl border-8 border-gray-800 mx-auto overflow-hidden">
      {/* Status Bar */}
      <div className="bg-black text-white text-[10px] px-3 py-1 flex justify-between items-center">
        <span>1:22</span>
        <div className="flex items-center gap-1">
          <span>Vo NR</span>
          <span>5G+</span>
          <span>🔋</span>
        </div>
      </div>

      {/* App Bar */}
      <div className="bg-white border-b flex items-center justify-between px-4 py-2">
        <button className="text-gray-700 text-xl">←</button>
        <div className="flex gap-4">
          <button className="text-gray-700">📤</button>
          <button className="text-gray-700">⋮</button>
        </div>
      </div>

      {/* Cover Image */}
      <div className="relative">
        {vendorData.profileBanner ? (
          <img
            src={vendorData.profileBanner}
            alt="Cover"
            className="w-full h-[200px] object-cover"
          />
        ) : (
          <div className="w-full h-[200px] bg-gradient-to-br from-purple-400 to-blue-500 flex items-center justify-center text-white text-sm">
            Cover Image
          </div>
        )}

        {/* Profile Picture Overlay */}
        <div className="absolute -bottom-12 left-4">
          <div className="w-24 h-24 rounded-full border-4 border-white bg-white overflow-hidden">
            {vendorData.ownerPic ? (
              <img
                src={vendorData.ownerPic}
                alt="Profile"
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="w-full h-full bg-gray-200 flex items-center justify-center text-2xl font-bold text-gray-400">
                {getDisplayName().charAt(0).toUpperCase()}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Content Area */}
      <div className="pt-16 px-4 pb-4">
        {/* Business Name and Rating */}
        <div className="flex items-start justify-between mb-2">
          <div className="flex-1">
            <h2 className="text-lg font-bold text-gray-900 mb-1">
              {getDisplayName()}
            </h2>
            <div className="flex items-center gap-2 mb-2">
              <div className="flex items-center gap-1 bg-yellow-50 px-2 py-0.5 rounded">
                <span className="text-yellow-500 text-xs">⭐</span>
                <span className="text-xs text-gray-700">
                  Rating : {getRating()}
                </span>
              </div>
              <span className="bg-green-100 text-green-800 text-xs px-2 py-0.5 rounded">
                Active
              </span>
            </div>
          </div>
        </div>

        {/* Address */}
        <div className="flex items-start gap-2 mb-4">
          <span className="text-gray-600 text-xs">📍</span>
          <p className="text-xs text-gray-700 flex-1 leading-tight">
            {getAddress()}
          </p>
        </div>

        {/* Availability & Verification */}
        <div className="flex items-center gap-4 mb-4">
          <div className="flex items-center gap-1">
            <span className="text-gray-600 text-xs">🕐</span>
            <span className="text-xs text-gray-700">24/7</span>
          </div>
          <div className="flex items-center gap-1">
            <span className="text-green-600 text-xs">✓</span>
            <span className="text-xs text-gray-700">Verified</span>
          </div>
        </div>

        {/* Quick Actions */}
        <div className="flex justify-around mb-4 py-3 bg-gray-50 rounded-lg">
          <button className="flex flex-col items-center gap-1">
            <div className="w-12 h-12 rounded-full bg-purple-600 flex items-center justify-center text-white">
              📞
            </div>
            <span className="text-xs text-gray-700">Call</span>
          </button>
          <button className="flex flex-col items-center gap-1">
            <div className="w-12 h-12 rounded-full bg-green-500 flex items-center justify-center text-white">
              💬
            </div>
            <span className="text-xs text-gray-700">Whatsapp</span>
          </button>
          <button className="flex flex-col items-center gap-1">
            <div className="w-12 h-12 rounded-full bg-blue-600 flex items-center justify-center text-white">
              📍
            </div>
            <span className="text-xs text-gray-700">Location</span>
          </button>
          <button className="flex flex-col items-center gap-1">
            <div className="w-12 h-12 rounded-full bg-purple-600 flex items-center justify-center text-white">
              📤
            </div>
            <span className="text-xs text-gray-700">Share</span>
          </button>
        </div>

        {/* Tabs */}
        <div className="flex border-b mb-3">
          <button className="px-4 py-2 border-b-2 border-purple-600 text-purple-600 text-sm font-medium">
            Posts
          </button>
          <button className="px-4 py-2 text-gray-500 text-sm">
            Marketplace
          </button>
          <button className="px-4 py-2 text-gray-500 text-sm">Website</button>
        </div>

        {/* Business Posts Section */}
        <div className="mb-3">
          <div className="flex items-center justify-between mb-2">
            <h3 className="text-sm font-semibold text-gray-900">
              Business Posts ({vendorData.businessPosts?.length || 0})
            </h3>
            {vendorData.businessPosts && vendorData.businessPosts.length > 0 ? (
              <span className="bg-green-100 text-green-800 text-xs px-2 py-0.5 rounded">
                Live
              </span>
            ) : (
              <span className="bg-yellow-100 text-yellow-800 text-xs px-2 py-0.5 rounded">
                Demo
              </span>
            )}
          </div>
          <div className="flex gap-2 overflow-x-auto">
            {vendorData.businessPosts && vendorData.businessPosts.length > 0 ? (
              vendorData.businessPosts.slice(0, 2).map((post, idx) => {
                // Handle both new format (object) and old format (string)
                const postImage = typeof post === "string" ? post : post.image;
                const postTitle = typeof post === "string" ? "Business Post" : (post.title || "Post Title");
                const postDate = typeof post === "string" 
                  ? "Recent" 
                  : (post.createdAt 
                    ? new Date(post.createdAt).toISOString().split("T")[0] 
                    : post.date || "Recent");
                
                return (
                  <div
                    key={post._id || idx}
                    className="flex-shrink-0 w-[140px] bg-white border rounded-lg overflow-hidden"
                  >
                    {postImage && (
                      <img
                        src={postImage}
                        alt={postTitle}
                        className="w-full h-24 object-cover"
                      />
                    )}
                    <div className="p-2">
                      <p className="text-xs font-medium text-gray-900 mb-1 truncate">
                        {postTitle}
                      </p>
                      <div className="flex items-center gap-2 text-[10px] text-gray-500">
                        <span>❤️ {post.likes || 0}</span>
                        <span>💬 {post.comments || 0}</span>
                      </div>
                      <p className="text-[10px] text-gray-400 mt-1">
                        {postDate}
                      </p>
                    </div>
                  </div>
                );
              })
            ) : (
              <div className="flex-shrink-0 w-[140px] bg-gray-100 border-2 border-dashed rounded-lg flex items-center justify-center h-32">
                <p className="text-xs text-gray-400 text-center px-2">
                  No posts yet
                </p>
              </div>
            )}
          </div>
        </div>

        {/* About Tab */}
        <div className="border-b mb-2">
          <button className="px-4 py-2 border-b-2 border-purple-600 text-purple-600 text-sm font-medium">
            About
          </button>
          <button className="px-4 py-2 text-gray-500 text-sm">Services</button>
        </div>

        {/* About Content */}
        <div className="text-xs text-gray-700">
          {vendorData.aboutBusiness || "No business description available."}
        </div>
      </div>

      {/* Single Update Button (replaces bottom nav) */}
      <div className="absolute bottom-0 left-0 right-0 bg-white border-t py-3 flex items-center justify-center">
        <div className="w-full max-w-xs px-4">
          {message && (
            <div className="mb-2 text-center text-sm text-green-600">
              {message}
            </div>
          )}
          <button
            onClick={async () => {
              if (!vendorData) return;
              setSaving(true);
              setMessage("");
              try {
                // Sanitize payload: send only fields allowed to be updated
                const allowed = [
                  "shopName",
                  "aboutBusiness",
                  "businessContact",
                  "registeredContact",
                  "businessEmail",
                  "websiteLink",
                  "category",
                  "socialLinks",
                  "businessAddress",
                  "ownerAddress",
                  "profileBanner",
                  "ownerPic",
                  "businessPosts",
                  "gstinNumber",
                ];
                const payload = {};
                for (const key of allowed) {
                  if (vendorData[key] !== undefined)
                    payload[key] = vendorData[key];
                }

                const res = await updateVendorProfile(payload);
                // If vendorService returned the updated vendor object, persist message
                setMessage("Profile updated successfully");
                window.alert("Profile updated successfully");
                console.log("Update response", res);
              } catch (err) {
                console.error("Update failed", err);
                // Prefer detailed validation errors if available
                let msg = err?.message || "Update failed";
                if (err?.details) {
                  try {
                    if (err.details.errors) {
                      // Mongoose validation error shape
                      const fieldMsgs = Object.keys(err.details.errors).map(
                        (k) => err.details.errors[k].message
                      );
                      msg = fieldMsgs.join("; ");
                    } else if (typeof err.details === "object") {
                      msg = JSON.stringify(err.details);
                    } else {
                      msg = String(err.details);
                    }
                  } catch (e) {
                    // ignore
                  }
                }
                setMessage(msg);
                window.alert(msg);
              } finally {
                setSaving(false);
              }
            }}
            className={`w-full ${
              saving ? "bg-gray-400" : "bg-blue-600 hover:bg-blue-700"
            } text-white py-2 rounded-md`}
            disabled={saving}
          >
            {saving ? "Updating..." : "Update Profile"}
          </button>
        </div>
      </div>
    </div>
  );
}
