import React, { useState, useEffect } from "react";
import { useApp } from "../context/AppContext";
import { getVendorProfile, getVendorStats } from "../services/vendorService";
import {
  getVendorProducts,
  createProduct,
  updateProduct,
  deleteProduct,
} from "../services/productService";
import VendorProfileForm from "../components/VendorProfileForm";
import MobileVendorPreview from "../components/MobileVendorPreview";
import ProductForm from "../components/ProductForm";
import ProductCard from "../components/ProductCard";
import PendingApprovalModal from "../components/PendingApprovalModal";

export default function VendorDashboard() {
  const { state, dispatch } = useApp();
  const [activeTab, setActiveTab] = useState("overview");
  const [vendor, setVendor] = useState(null);
  const [vendorStats, setVendorStats] = useState(null);
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showProductForm, setShowProductForm] = useState(false);
  const [editingProduct, setEditingProduct] = useState(null);
  const [showPendingModal, setShowPendingModal] = useState(false);
  const [showProfileSidebar, setShowProfileSidebar] = useState(false);
  const [previewData, setPreviewData] = useState(null);

  useEffect(() => {
    loadVendorData();
  }, []);

  const loadVendorData = async () => {
    try {
      setLoading(true);
      const [profileData, statsData, productsData] = await Promise.all([
        getVendorProfile(),
        getVendorStats(),
        getVendorProducts(),
      ]);

      setVendor(profileData);
      setVendorStats(statsData);
      setProducts(productsData.products || []);

      // Update preview if sidebar is open
      if (showProfileSidebar && profileData) {
        setPreviewData(profileData);
      }

      // Check if vendor is approved
      if (profileData && !profileData.isApproved) {
        setShowPendingModal(true);
      }
    } catch (error) {
      console.error("Failed to load vendor data:", error);
    } finally {
      setLoading(false);
    }
  };

  const handleProductSubmit = async (productData) => {
    try {
      if (editingProduct) {
        // Update existing product
        const productId = editingProduct._id || editingProduct.id;
        const updated = await updateProduct(productId, productData);
        setProducts((prev) =>
          prev.map((p) =>
            (p._id || p.id) === productId ? { ...updated, id: updated._id } : p
          )
        );
      } else {
        // Create new product
        const created = await createProduct(productData);
        setProducts((prev) => [{ ...created, id: created._id }, ...prev]);
      }
      setShowProductForm(false);
      setEditingProduct(null);
      // Refresh products list
      const productsData = await getVendorProducts();
      setProducts(productsData.products || []);
    } catch (error) {
      console.error("Failed to save product:", error);
    }
  };

  const handleEditProduct = (product) => {
    setEditingProduct(product);
    setShowProductForm(true);
  };

  const handleDeleteProduct = async (product) => {
    if (!confirm(`Delete ${product.title || product.name}?`)) return;
    try {
      const productId = product._id || product.id;
      await deleteProduct(productId);
      setProducts((prev) => prev.filter((p) => (p._id || p.id) !== productId));
      // Refresh products list
      const productsData = await getVendorProducts();
      setProducts(productsData.products || []);
    } catch (error) {
      console.error("Failed to delete product:", error);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-96">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
          <div className="text-lg text-gray-600">
            Loading vendor dashboard...
          </div>
          <div className="text-sm text-gray-500 mt-2">
            Please wait while we fetch your data
          </div>
        </div>
      </div>
    );
  }

  if (!vendor) {
    return (
      <div className="text-center py-8">
        <div className="text-red-600">Failed to load vendor data</div>
        <button
          onClick={loadVendorData}
          className="mt-4 px-4 py-2 bg-blue-600 text-white rounded"
        >
          Retry
        </button>
      </div>
    );
  }

  return (
    <div className="flex gap-6">
      {/* Profile Full-Page Modal */}
      {showProfileSidebar && (
        <>
          <div
            className="fixed inset-0 bg-black bg-opacity-50 z-40"
            onClick={() => setShowProfileSidebar(false)}
          ></div>
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 overflow-y-auto">
            <div className="bg-white rounded-xl shadow-2xl w-full max-w-7xl max-h-[95vh] overflow-hidden relative flex flex-col lg:flex-row">
              {/* Mobile Preview (no heading) - appears on top on small screens */}
              <div className="order-first lg:order-none flex flex-col items-center justify-center bg-gray-100 p-4 lg:p-6 lg:border-r border-b lg:border-b-0 w-full lg:w-[480px] flex-shrink-0 overflow-y-auto">
                <div className="flex-shrink-0">
                  <MobileVendorPreview vendorData={previewData || vendor} />
                </div>
              </div>

              {/* Right Side - Form */}
              <div className="flex-1 flex flex-col min-w-0">
                <div className="sticky top-0 bg-white border-b px-6 py-4 flex items-center justify-between z-10">
                  <div className="flex items-center gap-4">
                    <h2 className="text-xl font-semibold">Edit Profile</h2>
                    <span className="hidden lg:inline text-xs text-gray-500">
                      (See preview on left)
                    </span>
                  </div>
                  <button
                    onClick={() => {
                      setShowProfileSidebar(false);
                      setPreviewData(null);
                    }}
                    className="text-gray-500 hover:text-gray-700 text-3xl leading-none"
                  >
                    ×
                  </button>
                </div>
                <div className="p-6 overflow-y-auto flex-1">
                  <VendorProfileForm
                    vendor={vendor}
                    onUpdate={async (updatedVendor) => {
                      // Reload vendor data from server to get fresh posts from database
                      await loadVendorData();
                      // Update preview with the latest vendor data immediately
                      if (updatedVendor && updatedVendor.businessPosts) {
                        setPreviewData((prev) => ({
                          ...prev,
                          businessPosts: updatedVendor.businessPosts,
                        }));
                      }
                      // Don't close the sidebar - allow user to continue editing
                    }}
                    compact={false}
                    onFormChange={(formData) => {
                      // Update preview in real-time as form changes
                      setPreviewData({
                        ...vendor,
                        ...formData,
                      });
                    }}
                  />
                </div>
              </div>
            </div>
          </div>
        </>
      )}

      <div className="flex-1 space-y-6">
        {/* Pending Approval Modal */}
        <PendingApprovalModal
          isOpen={showPendingModal}
          onClose={() => setShowPendingModal(false)}
        />

        {/* Header */}
        <div className="bg-white p-8 rounded-xl border shadow-sm">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-2xl font-bold">{vendor.shopName}</h1>
              <p className="text-gray-600">Welcome back, {vendor.ownerName}</p>
              <div className="flex items-center mt-2 gap-2">
                <span
                  className={`px-2 py-1 rounded-full text-xs ${
                    vendor.isApproved
                      ? "bg-green-100 text-green-800"
                      : "bg-yellow-100 text-yellow-800"
                  }`}
                >
                  {vendor.isApproved ? "Approved" : "Pending Approval"}
                </span>
              </div>
            </div>
            <div className="flex items-center gap-4">
              <button
                onClick={() => setShowProfileSidebar(true)}
                className="px-4 py-2 bg-gray-100 text-gray-700 rounded-md hover:bg-gray-200 text-sm"
              >
                Edit Profile
              </button>
              {vendor.ownerPic && (
                <img
                  src={vendor.ownerPic}
                  alt="Profile"
                  className="w-16 h-16 rounded-full object-cover cursor-pointer"
                  onClick={() => setShowProfileSidebar(true)}
                />
              )}
            </div>
          </div>
        </div>

        {/* Stats Overview */}
        {vendorStats && (
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <div className="bg-white p-4 rounded-lg border">
              <div className="text-2xl font-bold">
                {vendorStats.overall.totalProducts}
              </div>
              <div className="text-sm text-gray-600">Total Products</div>
            </div>
            <div className="bg-white p-4 rounded-lg border">
              <div className="text-2xl font-bold">
                {vendorStats.overall.totalSold}
              </div>
              <div className="text-sm text-gray-600">Units Sold</div>
            </div>
            <div className="bg-white p-4 rounded-lg border">
              <div className="text-2xl font-bold">
                ₹{vendorStats.overall.totalRevenue?.toFixed(2) || 0}
              </div>
              <div className="text-sm text-gray-600">Total Revenue</div>
            </div>
            <div className="bg-white p-4 rounded-lg border">
              <div className="text-2xl font-bold">
                {vendor.averageRating?.toFixed(1) || 0}
              </div>
              <div className="text-sm text-gray-600">Average Rating</div>
            </div>
          </div>
        )}

        {/* Navigation Tabs */}
        <div className="bg-white rounded-xl border shadow-sm">
          <div className="border-b border-gray-100">
            <nav className="flex space-x-8 px-8">
              {[
                { id: "overview", label: "Overview" },
                { id: "products", label: "Products", restricted: true },
                { id: "profile", label: "Profile" },
                { id: "analytics", label: "Analytics", restricted: true },
              ].map((tab) => (
                <button
                  key={tab.id}
                  onClick={() => {
                    if (tab.restricted && !vendor.isApproved) {
                      setShowPendingModal(true);
                      return;
                    }
                    setActiveTab(tab.id);
                  }}
                  className={`py-4 px-1 border-b-2 font-medium text-sm ${
                    activeTab === tab.id
                      ? "border-blue-500 text-blue-600"
                      : tab.restricted && !vendor.isApproved
                      ? "border-transparent text-gray-400 cursor-not-allowed"
                      : "border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300"
                  }`}
                  disabled={tab.restricted && !vendor.isApproved}
                >
                  {tab.label}
                  {tab.restricted && !vendor.isApproved && (
                    <span className="ml-1 text-xs">🔒</span>
                  )}
                </button>
              ))}
            </nav>
          </div>

          <div className="p-8">
            {/* Overview Tab */}
            {activeTab === "overview" && (
              <div className="space-y-6">
                <div className="grid md:grid-cols-2 gap-6">
                  <div>
                    <h3 className="text-lg font-semibold mb-4">
                      Recent Products
                    </h3>
                    <div className="space-y-3">
                      {products.slice(0, 5).map((product) => (
                        <div
                          key={product._id || product.id}
                          className="flex items-center space-x-3 p-3 border rounded"
                        >
                          {product.images?.[0] && (
                            <img
                              src={product.images[0]}
                              alt={product.title || product.name}
                              className="w-12 h-12 object-cover rounded"
                            />
                          )}
                          <div className="flex-1">
                            <div className="font-medium">
                              {product.title || product.name}
                            </div>
                            <div className="text-sm text-gray-600">
                              ₹{product.price}
                            </div>
                          </div>
                          <div className="text-sm text-gray-500">
                            {product.units || product.stock} in stock
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div>
                    <h3 className="text-lg font-semibold mb-4">
                      Business Information
                    </h3>
                    <div className="space-y-3">
                      <div>
                        <span className="font-medium">Category:</span>{" "}
                        {vendor.category || "Not set"}
                      </div>
                      <div>
                        <span className="font-medium">Location:</span>{" "}
                        {vendor.businessAddress?.city || "Not set"}
                      </div>
                      <div>
                        <span className="font-medium">Contact:</span>{" "}
                        {vendor.businessContact ||
                          vendor.registeredContact ||
                          "Not set"}
                      </div>
                      <div>
                        <span className="font-medium">Website:</span>
                        {vendor.websiteLink ? (
                          <a
                            href={vendor.websiteLink}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-blue-600 hover:underline ml-1"
                          >
                            {vendor.websiteLink}
                          </a>
                        ) : (
                          " Not set"
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Products Tab */}
            {activeTab === "products" && (
              <div className="space-y-6">
                {!vendor.isApproved ? (
                  <div className="text-center py-12">
                    <div className="mx-auto flex items-center justify-center h-16 w-16 rounded-full bg-yellow-100 mb-4">
                      <svg
                        className="h-8 w-8 text-yellow-600"
                        fill="none"
                        stroke="currentColor"
                        viewBox="0 0 24 24"
                      >
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth={2}
                          d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z"
                        />
                      </svg>
                    </div>
                    <h3 className="text-lg font-medium text-gray-900 mb-2">
                      Access Restricted
                    </h3>
                    <p className="text-gray-600 mb-4">
                      Product management is available after your application is
                      approved.
                    </p>
                    <button
                      onClick={() => setShowPendingModal(true)}
                      className="px-4 py-2 bg-blue-600 text-white rounded hover:bg-blue-700"
                    >
                      Check Application Status
                    </button>
                  </div>
                ) : (
                  <>
                    <div className="flex items-center justify-between">
                      <h3 className="text-lg font-semibold">
                        Products Management
                      </h3>
                      <button
                        onClick={() => {
                          setEditingProduct(null);
                          setShowProductForm(true);
                        }}
                        className="px-4 py-2 bg-blue-600 text-white rounded hover:bg-blue-700"
                      >
                        Add Product
                      </button>
                    </div>

                    {showProductForm && (
                      <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
                        <div className="bg-white rounded-lg shadow-xl max-w-4xl w-full max-h-[90vh] overflow-y-auto">
                          <div className="sticky top-0 bg-white border-b px-6 py-4 flex items-center justify-between">
                            <h4 className="text-xl font-semibold">
                              {editingProduct
                                ? "Edit Product"
                                : "Add New Product"}
                            </h4>
                            <button
                              onClick={() => {
                                setShowProductForm(false);
                                setEditingProduct(null);
                              }}
                              className="text-gray-500 hover:text-gray-700 text-2xl"
                            >
                              ×
                            </button>
                          </div>
                          <div className="p-6">
                            <ProductForm
                              initialValues={editingProduct}
                              onSubmit={handleProductSubmit}
                              onCancel={() => {
                                setShowProductForm(false);
                                setEditingProduct(null);
                              }}
                            />
                          </div>
                        </div>
                      </div>
                    )}

                    <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
                      {products.map((product) => (
                        <ProductCard
                          key={product._id || product.id}
                          product={product}
                          onEdit={handleEditProduct}
                          onDelete={handleDeleteProduct}
                        />
                      ))}
                    </div>

                    {products.length === 0 && (
                      <div className="text-center py-8 text-gray-500">
                        No products found. Add your first product to get
                        started!
                      </div>
                    )}
                  </>
                )}
              </div>
            )}

            {/* Profile Tab */}
            {activeTab === "profile" && (
              <div className="space-y-6">
                <div className="flex items-center justify-between">
                  <h3 className="text-lg font-semibold">Profile Management</h3>
                  <button
                    onClick={() => setShowProfileSidebar(true)}
                    className="px-4 py-2 bg-blue-600 text-white rounded hover:bg-blue-700 text-sm"
                  >
                    Edit Profile
                  </button>
                </div>
                <div className="bg-white p-6 rounded-lg border">
                  <div className="grid md:grid-cols-2 gap-4">
                    <div>
                      <span className="text-sm font-medium text-gray-500">
                        Owner Name:
                      </span>
                      <p className="text-gray-900">{vendor.ownerName}</p>
                    </div>
                    <div>
                      <span className="text-sm font-medium text-gray-500">
                        Shop Name:
                      </span>
                      <p className="text-gray-900">{vendor.shopName}</p>
                    </div>
                    <div>
                      <span className="text-sm font-medium text-gray-500">
                        Email:
                      </span>
                      <p className="text-gray-900">{vendor.ownerEmail}</p>
                    </div>
                    <div>
                      <span className="text-sm font-medium text-gray-500">
                        Category:
                      </span>
                      <p className="text-gray-900">
                        {vendor.category || "Not set"}
                      </p>
                    </div>
                    {vendor.businessAddress && (
                      <div className="md:col-span-2">
                        <span className="text-sm font-medium text-gray-500">
                          Address:
                        </span>
                        <p className="text-gray-900">
                          {[
                            vendor.businessAddress.street,
                            vendor.businessAddress.city,
                            vendor.businessAddress.state,
                            vendor.businessAddress.pincode,
                          ]
                            .filter(Boolean)
                            .join(", ") || "Not set"}
                        </p>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* Analytics Tab */}
            {activeTab === "analytics" && (
              <div className="space-y-6">
                {!vendor.isApproved ? (
                  <div className="text-center py-12">
                    <div className="mx-auto flex items-center justify-center h-16 w-16 rounded-full bg-yellow-100 mb-4">
                      <svg
                        className="h-8 w-8 text-yellow-600"
                        fill="none"
                        stroke="currentColor"
                        viewBox="0 0 24 24"
                      >
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth={2}
                          d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z"
                        />
                      </svg>
                    </div>
                    <h3 className="text-lg font-medium text-gray-900 mb-2">
                      Access Restricted
                    </h3>
                    <p className="text-gray-600 mb-4">
                      Analytics are available after your application is
                      approved.
                    </p>
                    <button
                      onClick={() => setShowPendingModal(true)}
                      className="px-4 py-2 bg-blue-600 text-white rounded hover:bg-blue-700"
                    >
                      Check Application Status
                    </button>
                  </div>
                ) : vendorStats ? (
                  <>
                    <h3 className="text-lg font-semibold">Analytics</h3>

                    <div className="grid md:grid-cols-2 gap-6">
                      <div className="bg-white p-6 rounded-lg border">
                        <h4 className="font-semibold mb-4">
                          Sales by Category
                        </h4>
                        <div className="space-y-3">
                          {vendorStats.byCategory.map((cat) => (
                            <div
                              key={cat._id}
                              className="flex justify-between items-center"
                            >
                              <span>{cat._id || "Uncategorized"}</span>
                              <div className="flex items-center space-x-2">
                                <span className="text-sm text-gray-600">
                                  {cat.totalSold} sold
                                </span>
                                <div className="w-20 bg-gray-200 rounded-full h-2">
                                  <div
                                    className="bg-blue-600 h-2 rounded-full"
                                    style={{
                                      width: `${
                                        (cat.totalSold /
                                          Math.max(
                                            ...vendorStats.byCategory.map(
                                              (c) => c.totalSold
                                            )
                                          )) *
                                        100
                                      }%`,
                                    }}
                                  ></div>
                                </div>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>

                      <div className="bg-white p-6 rounded-lg border">
                        <h4 className="font-semibold mb-4">
                          Performance Metrics
                        </h4>
                        <div className="space-y-4">
                          <div>
                            <div className="flex justify-between">
                              <span>Average Price</span>
                              <span>
                                ₹
                                {vendorStats.overall.averagePrice?.toFixed(2) ||
                                  0}
                              </span>
                            </div>
                          </div>
                          <div>
                            <div className="flex justify-between">
                              <span>Total Units</span>
                              <span>{vendorStats.overall.totalUnits}</span>
                            </div>
                          </div>
                          <div>
                            <div className="flex justify-between">
                              <span>Conversion Rate</span>
                              <span>
                                {vendorStats.overall.totalUnits > 0
                                  ? (
                                      (vendorStats.overall.totalSold /
                                        vendorStats.overall.totalUnits) *
                                      100
                                    ).toFixed(1)
                                  : 0}
                                %
                              </span>
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>
                  </>
                ) : (
                  <div className="text-center py-8 text-gray-500">
                    No analytics data available yet.
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
