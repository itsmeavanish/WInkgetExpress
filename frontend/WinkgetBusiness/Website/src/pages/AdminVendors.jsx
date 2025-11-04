import React, { useEffect, useState } from "react";
import { API_BASE_URL, endpoints } from "../apiConfig.js";

function authHeaders() {
  const token = localStorage.getItem("wb_token");
  return token
    ? { Authorization: `Bearer ${token}`, "Content-Type": "application/json" }
    : { "Content-Type": "application/json" };
}

export default function AdminVendors() {
  const [vendors, setVendors] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [selectedVendor, setSelectedVendor] = useState(null);
  const [loadingVendorDetails, setLoadingVendorDetails] = useState(false);

  async function loadVendors() {
    try {
      setLoading(true);
      const res = await fetch(`${API_BASE_URL}${endpoints.business.vendors}`, {
        headers: authHeaders(),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || "Failed to load vendors");
      // The API returns { vendors: [...], pagination: {...} }
      setVendors(data.vendors || []);
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadVendors();
  }, []);

  async function approveVendor(id) {
    try {
      const res = await fetch(
        `${API_BASE_URL}${endpoints.business.vendors}/${id}/approve`,
        { method: "PATCH", headers: authHeaders() }
      );
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || "Failed to approve");
      // The approve endpoint returns the updated vendor object directly
      setVendors((prev) => prev.map((v) => (v._id === id ? data : v)));
      // Update selected vendor if it's the same one
      if (selectedVendor && selectedVendor._id === id) {
        setSelectedVendor(data);
      }
    } catch (error) {
      alert(error.message || "Failed to approve vendor");
    }
  }

  async function viewVendorDetails(vendor) {
    try {
      setLoadingVendorDetails(true);
      const res = await fetch(
        `${API_BASE_URL}${endpoints.business.vendors}/${vendor._id}`,
        { headers: authHeaders() }
      );
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || "Failed to load vendor details");
      setSelectedVendor(data);
    } catch (error) {
      alert(error.message || "Failed to load vendor details");
      setLoadingVendorDetails(false);
    } finally {
      setLoadingVendorDetails(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-semibold">Vendors</h1>
        <button
          onClick={loadVendors}
          className="px-3 py-2 text-sm rounded-md border"
        >
          Refresh
        </button>
      </div>

      {loading && <p>Loading...</p>}
      {error && <p className="text-red-600 text-sm">{error}</p>}

      <div className="grid md:grid-cols-2 xl:grid-cols-3 gap-4">
        {vendors.length === 0 ? (
          <div className="col-span-full text-center py-8 text-gray-500">
            No vendors found
          </div>
        ) : (
          vendors.map((v) => (
            <div
              key={v._id}
              className="bg-white border rounded-lg p-4 space-y-2"
            >
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="font-semibold">
                    {v.name || v.ownerName} • {v.storeName || v.shopName}
                  </h3>
                  <p className="text-xs text-gray-500">
                    {v.email || v.ownerEmail}
                  </p>
                </div>
                <span
                  className={`text-xs px-2 py-0.5 rounded-full ${
                    v.approved || v.isApproved
                      ? "bg-green-100 text-green-700"
                      : "bg-yellow-100 text-yellow-700"
                  }`}
                >
                  {v.approved || v.isApproved ? "Approved" : "Pending"}
                </span>
              </div>
              {(v.websiteUrl || v.websiteLink) && (
                <a
                  href={v.websiteUrl || v.websiteLink}
                  target="_blank"
                  rel="noreferrer"
                  className="text-sm text-primary-700 underline"
                >
                  Open Website
                </a>
              )}
              <div className="flex gap-2">
                <button
                  onClick={() => viewVendorDetails(v)}
                  className="px-3 py-1.5 text-sm rounded-md bg-blue-600 text-white hover:bg-blue-700"
                >
                  View Details
                </button>
                {!(v.approved || v.isApproved) && (
                  <button
                    onClick={() => approveVendor(v._id)}
                    className="px-3 py-1.5 text-sm rounded-md bg-primary-600 text-white hover:bg-primary-700"
                  >
                    Approve
                  </button>
                )}
              </div>
            </div>
          ))
        )}
      </div>

      {/* Vendor Details Modal */}
      {selectedVendor && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-lg shadow-xl max-w-4xl w-full max-h-[90vh] overflow-y-auto">
            <div className="sticky top-0 bg-white border-b px-6 py-4 flex items-center justify-between">
              <h3 className="text-xl font-semibold">Vendor Details</h3>
              <button
                onClick={() => setSelectedVendor(null)}
                className="text-gray-500 hover:text-gray-700 text-2xl"
              >
                ×
              </button>
            </div>
            <div className="p-6">
              {loadingVendorDetails ? (
                <div className="text-center py-8">
                  <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
                  <div className="text-gray-600">Loading vendor details...</div>
                </div>
              ) : (
                <div className="space-y-6">
                  {/* Basic Information */}
                  <div className="bg-gray-50 p-4 rounded-lg">
                    <h4 className="font-semibold mb-3">Basic Information</h4>
                    <div className="grid md:grid-cols-2 gap-4 text-sm">
                      <div>
                        <span className="font-medium">Owner Name:</span>{" "}
                        {selectedVendor.ownerName || selectedVendor.name || "N/A"}
                      </div>
                      <div>
                        <span className="font-medium">Shop Name:</span>{" "}
                        {selectedVendor.shopName || selectedVendor.storeName || "N/A"}
                      </div>
                      <div className="md:col-span-2">
                        <span className="font-medium">About Business:</span>{" "}
                        {selectedVendor.aboutBusiness || selectedVendor.briefInfo || "N/A"}
                      </div>
                    </div>
                  </div>

                  {/* Contact Information */}
                  <div className="bg-gray-50 p-4 rounded-lg">
                    <h4 className="font-semibold mb-3">Contact Information</h4>
                    <div className="grid md:grid-cols-2 gap-4 text-sm">
                      <div>
                        <span className="font-medium">Owner Email:</span>{" "}
                        {selectedVendor.ownerEmail || selectedVendor.email || "N/A"}
                      </div>
                      <div>
                        <span className="font-medium">Business Email:</span>{" "}
                        {selectedVendor.businessEmail || "N/A"}
                      </div>
                      <div>
                        <span className="font-medium">Business Contact:</span>{" "}
                        {selectedVendor.businessContact || "N/A"}
                      </div>
                      <div>
                        <span className="font-medium">Registered Contact:</span>{" "}
                        {selectedVendor.registeredContact || "N/A"}
                      </div>
                    </div>
                  </div>

                  {/* Address Information */}
                  {selectedVendor.businessAddress && (
                    <div className="bg-gray-50 p-4 rounded-lg">
                      <h4 className="font-semibold mb-3">Business Address</h4>
                      <div className="grid md:grid-cols-2 gap-4 text-sm">
                        <div className="md:col-span-2">
                          <span className="font-medium">Street:</span>{" "}
                          {selectedVendor.businessAddress.street || "N/A"}
                        </div>
                        <div>
                          <span className="font-medium">City:</span>{" "}
                          {selectedVendor.businessAddress.city || "N/A"}
                        </div>
                        <div>
                          <span className="font-medium">State:</span>{" "}
                          {selectedVendor.businessAddress.state || "N/A"}
                        </div>
                        <div>
                          <span className="font-medium">Pincode:</span>{" "}
                          {selectedVendor.businessAddress.pincode || "N/A"}
                        </div>
                        <div>
                          <span className="font-medium">Country:</span>{" "}
                          {selectedVendor.businessAddress.country || "N/A"}
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Business Information */}
                  <div className="bg-gray-50 p-4 rounded-lg">
                    <h4 className="font-semibold mb-3">Business Information</h4>
                    <div className="grid md:grid-cols-2 gap-4 text-sm">
                      <div className="md:col-span-2">
                        <span className="font-medium">Category:</span>{" "}
                        {selectedVendor.category || "N/A"}
                      </div>
                      <div className="md:col-span-2">
                        <span className="font-medium">Website:</span>{" "}
                        {selectedVendor.websiteLink || selectedVendor.websiteUrl ? (
                          <a
                            href={selectedVendor.websiteLink || selectedVendor.websiteUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="text-blue-600 hover:underline"
                          >
                            {selectedVendor.websiteLink || selectedVendor.websiteUrl}
                          </a>
                        ) : (
                          "N/A"
                        )}
                      </div>
                      <div>
                        <span className="font-medium">GSTIN Number:</span>{" "}
                        {selectedVendor.gstinNumber || "N/A"}
                      </div>
                      <div>
                        <span className="font-medium">Status:</span>{" "}
                        <span
                          className={`px-2 py-1 rounded-full text-xs ${
                            selectedVendor.isApproved || selectedVendor.approved
                              ? "bg-green-100 text-green-700"
                              : "bg-yellow-100 text-yellow-700"
                          }`}
                        >
                          {selectedVendor.isApproved || selectedVendor.approved
                            ? "Approved"
                            : "Pending"}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Social Links */}
                  {selectedVendor.socialLinks && Object.keys(selectedVendor.socialLinks).length > 0 && (
                    <div className="bg-gray-50 p-4 rounded-lg">
                      <h4 className="font-semibold mb-3">Social Media Links</h4>
                      <div className="grid md:grid-cols-2 gap-4 text-sm">
                        {selectedVendor.socialLinks.whatsapp && (
                          <div>
                            <span className="font-medium">WhatsApp:</span>{" "}
                            <a
                              href={selectedVendor.socialLinks.whatsapp}
                              target="_blank"
                              rel="noreferrer"
                              className="text-blue-600 hover:underline"
                            >
                              {selectedVendor.socialLinks.whatsapp}
                            </a>
                          </div>
                        )}
                        {selectedVendor.socialLinks.instagram && (
                          <div>
                            <span className="font-medium">Instagram:</span>{" "}
                            <a
                              href={selectedVendor.socialLinks.instagram}
                              target="_blank"
                              rel="noreferrer"
                              className="text-blue-600 hover:underline"
                            >
                              {selectedVendor.socialLinks.instagram}
                            </a>
                          </div>
                        )}
                        {selectedVendor.socialLinks.facebook && (
                          <div>
                            <span className="font-medium">Facebook:</span>{" "}
                            <a
                              href={selectedVendor.socialLinks.facebook}
                              target="_blank"
                              rel="noreferrer"
                              className="text-blue-600 hover:underline"
                            >
                              {selectedVendor.socialLinks.facebook}
                            </a>
                          </div>
                        )}
                        {selectedVendor.socialLinks.telegram && (
                          <div>
                            <span className="font-medium">Telegram:</span>{" "}
                            <a
                              href={selectedVendor.socialLinks.telegram}
                              target="_blank"
                              rel="noreferrer"
                              className="text-blue-600 hover:underline"
                            >
                              {selectedVendor.socialLinks.telegram}
                            </a>
                          </div>
                        )}
                      </div>
                    </div>
                  )}

                  {/* Media */}
                  {(selectedVendor.ownerPic || selectedVendor.profileBanner) && (
                    <div className="bg-gray-50 p-4 rounded-lg">
                      <h4 className="font-semibold mb-3">Media</h4>
                      <div className="grid md:grid-cols-2 gap-4">
                        {selectedVendor.ownerPic && (
                          <div>
                            <span className="font-medium text-sm block mb-2">Profile Photo:</span>
                            <img
                              src={selectedVendor.ownerPic}
                              alt="Profile"
                              className="w-32 h-32 object-cover rounded border"
                            />
                          </div>
                        )}
                        {selectedVendor.profileBanner && (
                          <div>
                            <span className="font-medium text-sm block mb-2">Banner Image:</span>
                            <img
                              src={selectedVendor.profileBanner}
                              alt="Banner"
                              className="w-full h-32 object-cover rounded border"
                            />
                          </div>
                        )}
                      </div>
                    </div>
                  )}

                  {/* Documents */}
                  {selectedVendor.gstinDocUrl && (
                    <div className="bg-gray-50 p-4 rounded-lg">
                      <h4 className="font-semibold mb-3">Documents</h4>
                      <div>
                        <span className="font-medium text-sm block mb-2">GSTIN Document:</span>
                        {selectedVendor.gstinDocUrl.match(/\.(pdf)$/i) ? (
                          <div className="mt-2">
                            <a
                              href={selectedVendor.gstinDocUrl}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700"
                            >
                              <svg
                                className="w-5 h-5 mr-2"
                                fill="none"
                                stroke="currentColor"
                                viewBox="0 0 24 24"
                              >
                                <path
                                  strokeLinecap="round"
                                  strokeLinejoin="round"
                                  strokeWidth={2}
                                  d="M7 21h10a2 2 0 002-2V9.414a1 1 0 00-.293-.707l-5.414-5.414A1 1 0 0012.586 3H7a2 2 0 00-2 2v14a2 2 0 002 2z"
                                />
                              </svg>
                              View GSTIN Document (PDF)
                            </a>
                          </div>
                        ) : (
                          <div>
                            <img
                              src={selectedVendor.gstinDocUrl}
                              alt="GSTIN Document"
                              className="max-w-full h-auto rounded border"
                              style={{ maxHeight: "400px" }}
                            />
                            <a
                              href={selectedVendor.gstinDocUrl}
                              target="_blank"
                              rel="noreferrer"
                              className="mt-2 inline-block text-blue-600 hover:underline text-sm"
                            >
                              Open in new tab
                            </a>
                          </div>
                        )}
                      </div>
                    </div>
                  )}

                  {/* Personal Information */}
                  {(selectedVendor.dob || selectedVendor.gender) && (
                    <div className="bg-gray-50 p-4 rounded-lg">
                      <h4 className="font-semibold mb-3">Personal Information</h4>
                      <div className="grid md:grid-cols-2 gap-4 text-sm">
                        {selectedVendor.dob && (
                          <div>
                            <span className="font-medium">Date of Birth:</span>{" "}
                            {new Date(selectedVendor.dob).toLocaleDateString()}
                          </div>
                        )}
                        {selectedVendor.gender && (
                          <div>
                            <span className="font-medium">Gender:</span>{" "}
                            {selectedVendor.gender}
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
