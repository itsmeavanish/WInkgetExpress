import React, { useState, useEffect } from "react";
import {
  updateVendorProfile,
  updateVendorImages,
  uploadVendorImage,
} from "../services/vendorService";

export default function VendorProfileForm({
  vendor,
  onUpdate,
  compact = false,
  onFormChange,
}) {
  const [formData, setFormData] = useState({
    // Basic Information
    ownerName: "",
    shopName: "",
    aboutBusiness: "",

    // Contact Information
    ownerEmail: "",
    businessEmail: "",
    businessContact: "",
    registeredContact: "",

    // Personal Information
    dob: "",
    gender: "",

    // Address Information
    businessAddress: {
      street: "",
      city: "",
      state: "",
      pincode: "",
      country: "India",
    },
    ownerAddress: {
      street: "",
      city: "",
      state: "",
      pincode: "",
      country: "India",
    },

    // Business Information
    category: "",

    // Social Links
    socialLinks: {
      whatsapp: "",
      instagram: "",
      facebook: "",
      telegram: "",
    },
    websiteLink: "",

    // Media
    profileBanner: "",
    ownerPic: "",
    businessPosts: [],
  });

  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");

  useEffect(() => {
    if (vendor) {
      const initialData = {
        ownerName: vendor.ownerName || "",
        shopName: vendor.shopName || "",
        aboutBusiness: vendor.aboutBusiness || "",
        ownerEmail: vendor.ownerEmail || "",
        businessEmail: vendor.businessEmail || "",
        businessContact: vendor.businessContact || "",
        registeredContact: vendor.registeredContact || "",
        dob: vendor.dob ? new Date(vendor.dob).toISOString().split("T")[0] : "",
        gender: vendor.gender || "",
        businessAddress: vendor.businessAddress || {
          street: "",
          city: "",
          state: "",
          pincode: "",
          country: "India",
        },
        ownerAddress: vendor.ownerAddress || {
          street: "",
          city: "",
          state: "",
          pincode: "",
          country: "India",
        },
        category: vendor.category || "",
        socialLinks: vendor.socialLinks || {
          whatsapp: "",
          instagram: "",
          facebook: "",
          telegram: "",
        },
        websiteLink: vendor.websiteLink || "",
        profileBanner: vendor.profileBanner || "",
        ownerPic: vendor.ownerPic || "",
        businessPosts: vendor.businessPosts || [],
        averageRating: vendor.averageRating || 0,
      };
      setFormData(initialData);
      onFormChange?.(initialData);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [vendor]);

  const handleChange = (e) => {
    const { name, value } = e.target;
    let updatedData;
    if (name.includes(".")) {
      const [parent, child] = name.split(".");
      updatedData = {
        ...formData,
        [parent]: { ...formData[parent], [child]: value },
      };
    } else {
      updatedData = { ...formData, [name]: value };
    }
    setFormData(updatedData);
    onFormChange?.(updatedData);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setMessage("");

    try {
      const updated = await updateVendorProfile(formData);
      console.log("Profile update response:", updated);
      // Persist the returned vendor to localStorage and inform parent
      try {
        localStorage.setItem("wb_user", JSON.stringify(updated));
      } catch (e) {}
      setMessage("Profile updated successfully!");
      onUpdate?.(updated);
    } catch (error) {
      setMessage(`Error: ${error.message}`);
    } finally {
      setLoading(false);
    }
  };

  const handleImageUpload = async (type, imageUrl) => {
    try {
      const imageData = { [type]: imageUrl };
      await updateVendorImages(imageData);
      setFormData((prev) => ({ ...prev, [type]: imageUrl }));
      setMessage("Image updated successfully!");
    } catch (error) {
      setMessage(`Error updating image: ${error.message}`);
    }
  };

  const containerClass = compact ? "space-y-4" : "space-y-6";
  const sectionClass = compact
    ? "bg-white p-4 rounded-lg border"
    : "bg-white p-6 rounded-lg border";
  const inputClass = compact
    ? "w-full rounded-md border px-2 py-1.5 text-sm"
    : "w-full rounded-md border px-3 py-2";

  return (
    <div className={containerClass}>
      {message && (
        <div
          className={`p-4 rounded-md ${
            message.includes("Error")
              ? "bg-red-50 text-red-700"
              : "bg-green-50 text-green-700"
          }`}
        >
          {message}
        </div>
      )}

      <form onSubmit={handleSubmit} className={containerClass}>
        {/* Basic Information */}
        <div className={sectionClass}>
          <h3
            className={`${
              compact ? "text-base" : "text-lg"
            } font-semibold mb-3`}
          >
            Basic Information
          </h3>
          <div
            className={`grid ${
              compact ? "grid-cols-1" : "md:grid-cols-2"
            } gap-3`}
          >
            <div>
              <label
                className={`block ${
                  compact ? "text-xs" : "text-sm"
                } font-medium mb-1`}
              >
                Owner Name *
              </label>
              <input
                name="ownerName"
                value={formData.ownerName}
                onChange={handleChange}
                className={inputClass + " bg-gray-50 cursor-not-allowed"}
                required
                readOnly
              />
            </div>
            <div>
              <label
                className={`block ${
                  compact ? "text-xs" : "text-sm"
                } font-medium mb-1`}
              >
                Shop Name *
              </label>
              <input
                name="shopName"
                value={formData.shopName}
                onChange={handleChange}
                className={inputClass}
                required
              />
            </div>
            <div className={compact ? "" : "md:col-span-2"}>
              <label
                className={`block ${
                  compact ? "text-xs" : "text-sm"
                } font-medium mb-1`}
              >
                About Business
              </label>
              <textarea
                name="aboutBusiness"
                value={formData.aboutBusiness}
                onChange={handleChange}
                className={inputClass}
                rows={compact ? "2" : "3"}
              />
            </div>
          </div>
        </div>

        {/* Contact Information */}
        <div className={sectionClass}>
          <h3
            className={`${
              compact ? "text-base" : "text-lg"
            } font-semibold mb-3`}
          >
            Contact Information
          </h3>
          <div
            className={`grid ${
              compact ? "grid-cols-1" : "md:grid-cols-2"
            } gap-3`}
          >
            <div>
              <label
                className={`block ${
                  compact ? "text-xs" : "text-sm"
                } font-medium mb-1`}
              >
                Owner Email *
              </label>
              <input
                name="ownerEmail"
                type="email"
                value={formData.ownerEmail}
                onChange={handleChange}
                className={inputClass + " bg-gray-50 cursor-not-allowed"}
                required
                readOnly
              />
            </div>
            <div>
              <label
                className={`block ${
                  compact ? "text-xs" : "text-sm"
                } font-medium mb-1`}
              >
                Business Email
              </label>
              <input
                name="businessEmail"
                type="email"
                value={formData.businessEmail}
                onChange={handleChange}
                className={inputClass}
              />
            </div>
            <div>
              <label
                className={`block ${
                  compact ? "text-xs" : "text-sm"
                } font-medium mb-1`}
              >
                Business Contact
              </label>
              <input
                name="businessContact"
                value={formData.businessContact}
                onChange={handleChange}
                className={inputClass}
              />
            </div>
            <div>
              <label
                className={`block ${
                  compact ? "text-xs" : "text-sm"
                } font-medium mb-1`}
              >
                Registered Contact
              </label>
              <input
                name="registeredContact"
                value={formData.registeredContact}
                onChange={handleChange}
                className={inputClass}
              />
            </div>
          </div>
        </div>

        {/* Business Address */}
        <div className={sectionClass}>
          <h3
            className={`${
              compact ? "text-base" : "text-lg"
            } font-semibold mb-3`}
          >
            Business Address
          </h3>
          <div
            className={`grid ${
              compact ? "grid-cols-1" : "md:grid-cols-2"
            } gap-3`}
          >
            <div>
              <label
                className={`block ${
                  compact ? "text-xs" : "text-sm"
                } font-medium mb-1`}
              >
                Street
              </label>
              <input
                name="businessAddress.street"
                value={formData.businessAddress.street}
                onChange={handleChange}
                className={inputClass}
              />
            </div>
            <div>
              <label
                className={`block ${
                  compact ? "text-xs" : "text-sm"
                } font-medium mb-1`}
              >
                City
              </label>
              <input
                name="businessAddress.city"
                value={formData.businessAddress.city}
                onChange={handleChange}
                className={inputClass}
              />
            </div>
            <div>
              <label
                className={`block ${
                  compact ? "text-xs" : "text-sm"
                } font-medium mb-1`}
              >
                State
              </label>
              <input
                name="businessAddress.state"
                value={formData.businessAddress.state}
                onChange={handleChange}
                className={inputClass}
              />
            </div>
            <div>
              <label
                className={`block ${
                  compact ? "text-xs" : "text-sm"
                } font-medium mb-1`}
              >
                Pincode
              </label>
              <input
                name="businessAddress.pincode"
                value={formData.businessAddress.pincode}
                onChange={handleChange}
                className={inputClass}
              />
            </div>
          </div>
        </div>

        {/* Social Links */}
        <div className={sectionClass}>
          <h3
            className={`${
              compact ? "text-base" : "text-lg"
            } font-semibold mb-3`}
          >
            Social Links
          </h3>
          <div
            className={`grid ${
              compact ? "grid-cols-1" : "md:grid-cols-2"
            } gap-3`}
          >
            <div>
              <label
                className={`block ${
                  compact ? "text-xs" : "text-sm"
                } font-medium mb-1`}
              >
                WhatsApp
              </label>
              <input
                name="socialLinks.whatsapp"
                value={formData.socialLinks.whatsapp}
                onChange={handleChange}
                className={inputClass}
                placeholder="https://wa.me/..."
              />
            </div>
            <div>
              <label
                className={`block ${
                  compact ? "text-xs" : "text-sm"
                } font-medium mb-1`}
              >
                Instagram
              </label>
              <input
                name="socialLinks.instagram"
                value={formData.socialLinks.instagram}
                onChange={handleChange}
                className={inputClass}
                placeholder="https://instagram.com/..."
              />
            </div>
            <div>
              <label
                className={`block ${
                  compact ? "text-xs" : "text-sm"
                } font-medium mb-1`}
              >
                Facebook
              </label>
              <input
                name="socialLinks.facebook"
                value={formData.socialLinks.facebook}
                onChange={handleChange}
                className={inputClass}
                placeholder="https://facebook.com/..."
              />
            </div>
            <div>
              <label
                className={`block ${
                  compact ? "text-xs" : "text-sm"
                } font-medium mb-1`}
              >
                Website
              </label>
              <input
                name="websiteLink"
                value={formData.websiteLink}
                onChange={handleChange}
                className={inputClass}
                placeholder="https://..."
              />
            </div>
          </div>
        </div>

        {/* Image Management */}
        <div className={sectionClass}>
          <h3
            className={`${
              compact ? "text-base" : "text-lg"
            } font-semibold mb-3`}
          >
            Images
          </h3>
          <div className="flex flex-row gap-4 overflow-x-auto md:overflow-x-visible">
            {/* Upload Form - Left Side */}
            <div className="flex-1 min-w-0 md:max-w-md">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div>
                  <label
                    className={`block ${
                      compact ? "text-xs" : "text-sm"
                    } font-medium mb-1`}
                  >
                    Profile Banner
                  </label>
                  <input
                    type="file"
                    accept="image/*"
                    className={`${inputClass} mb-2`}
                    onChange={async (e) => {
                      const f = e.target.files?.[0];
                      if (!f) return;
                      try {
                        setMessage("Uploading banner...");
                        const { url, public_id } = await uploadVendorImage(
                          f,
                          "profileBanner"
                        );
                        await updateVendorImages({
                          profileBanner: url,
                          profileBannerPublicId: public_id,
                        });
                        const updated = {
                          ...formData,
                          profileBanner: url,
                        };
                        setFormData(updated);
                        onFormChange?.(updated);
                        setMessage("Banner uploaded successfully!");
                      } catch (err) {
                        setMessage(`Upload failed: ${err.message}`);
                      }
                    }}
                  />
                </div>
                <div>
                  <label
                    className={`block ${
                      compact ? "text-xs" : "text-sm"
                    } font-medium mb-1`}
                  >
                    Profile Photo (Owner)
                  </label>
                  <input
                    type="file"
                    accept="image/*"
                    className={`${inputClass} mb-2`}
                    onChange={async (e) => {
                      const f = e.target.files?.[0];
                      if (!f) return;
                      try {
                        setMessage("Uploading profile photo...");
                        const { url, public_id } = await uploadVendorImage(
                          f,
                          "ownerPic"
                        );
                        await updateVendorImages({
                          ownerPic: url,
                          ownerPicPublicId: public_id,
                        });
                        const updated = {
                          ...formData,
                          ownerPic: url,
                        };
                        setFormData(updated);
                        onFormChange?.(updated);
                        setMessage("Profile photo uploaded successfully!");
                      } catch (err) {
                        setMessage(`Upload failed: ${err.message}`);
                      }
                    }}
                  />
                </div>
              </div>
            </div>
            {/* Uploaded Images Preview - Right Side (Mobile & Desktop) */}
            {/* previews removed per UX: uploaded images won't show thumbnails here */}
          </div>
        </div>

        <div className={`flex ${compact ? "justify-center" : "justify-end"}`}>
          <button
            type="submit"
            disabled={loading}
            className={`${
              compact ? "px-4 py-1.5 text-sm" : "px-6 py-2"
            } bg-blue-600 text-white rounded-md hover:bg-blue-700 disabled:opacity-50`}
          >
            {loading ? "Updating..." : "Update Profile"}
          </button>
        </div>
      </form>
    </div>
  );
}
