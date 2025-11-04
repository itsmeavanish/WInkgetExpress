import React, { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { API_BASE_URL, endpoints } from "../apiConfig";
import { getEcommerceCategories, getB2BCategories, getProductCategoriesByType } from "../services/categoryService";
import { createProduct } from "../services/productService";
import SpecEditor from "../components/SpecEditor";

function authHeaders() {
  const token = localStorage.getItem("wb_token");
  return token
    ? { Authorization: `Bearer ${token}`, "Content-Type": "application/json" }
    : { "Content-Type": "application/json" };
}

export default function AdminAddProduct() {
  const navigate = useNavigate();
  const [vendors, setVendors] = useState([]);
  const [selectedVendor, setSelectedVendor] = useState("");
  const [categoryType, setCategoryType] = useState("ecommerce"); // 'ecommerce' or 'b2b'
  const [categories, setCategories] = useState([]);
  const [loadingVendors, setLoadingVendors] = useState(true);
  const [loadingCategories, setLoadingCategories] = useState(false);
  const [showProductForm, setShowProductForm] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(false);

  const [values, setValues] = useState({
    title: "",
    description: "",
    category: "",
    categoryId: "",
    subcategory: "",
    subcategoryId: "",
    secondarySubcategory: "",
    secondarySubcategoryId: "",
    nodePath: [], // Array of node IDs for recursive node selection
    price: "",
    maxSellingPrice: "",
    purchasedPrice: "",
    units: "",
    brand: "",
    color: "",
    tags: "",
    recommended: false,
    weightPerUnit: "",
    size: "",
    capacity: "",
    length: "",
    images: [],
    specifications: "{}",
  });

  const [localFiles, setLocalFiles] = useState([]);

  // Load vendors on component mount
  useEffect(() => {
    const loadVendors = async () => {
      try {
        setLoadingVendors(true);
        const res = await fetch(`${API_BASE_URL}${endpoints.business.vendors}`, {
          headers: authHeaders(),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.message || "Failed to load vendors");
        setVendors(data.vendors || []);
      } catch (e) {
        setError(e.message);
      } finally {
        setLoadingVendors(false);
      }
    };
    loadVendors();
  }, []);

  // Load categories when category type changes
  useEffect(() => {
    if (showProductForm && categoryType) {
      loadCategories();
    }
  }, [categoryType, showProductForm]);

  const loadCategories = async () => {
    try {
      setLoadingCategories(true);
      const categoriesData = await getProductCategoriesByType(categoryType);
      setCategories(categoriesData);
    } catch (error) {
      console.error("Failed to load categories:", error);
      setError("Failed to load categories");
    } finally {
      setLoadingCategories(false);
    }
  };

  // Helper function to get selected category object
  const getSelectedCategory = () => {
    if (!values.categoryId) return null;
    return categories.find((cat) => cat._id === values.categoryId);
  };

  // Helper function to get selected subcategory object
  const getSelectedSubcategory = () => {
    const category = getSelectedCategory();
    if (!category || !values.subcategoryId) return null;
    return category.subcategories?.find((sub) => sub._id === values.subcategoryId);
  };

  // Helper function to find node by path
  const findNodeByPath = (nodes, path) => {
    if (!nodes || path.length === 0) return null;
    let current = nodes.find((n) => String(n._id) === String(path[0]));
    if (!current) return null;
    for (let i = 1; i < path.length; i++) {
      if (!current.children) return null;
      current = current.children.find((n) => String(n._id) === String(path[i]));
      if (!current) return null;
    }
    return current;
  };

  // Handle node selection change (recursive)
  const handleNodeChange = (level, nodeId) => {
    const category = getSelectedCategory();
    if (!category) return;

    // Build path up to this level
    const newPath = values.nodePath.slice(0, level);
    if (nodeId) {
      newPath.push(nodeId);
    }

    setValues((prev) => ({
      ...prev,
      nodePath: newPath,
    }));
  };

  // Render recursive node dropdowns
  const renderNodeDropdowns = (nodes, level = 0) => {
    if (!nodes || nodes.length === 0) return null;

    const category = getSelectedCategory();
    if (!category) return null;

    // Get the full path up to this level from values
    const pathUpToLevel = values.nodePath.slice(0, level);
    const currentNodeId = values.nodePath[level] || "";

    // Get the current node's children if a node is selected at this level
    const getCurrentNodesForLevel = () => {
      if (level === 0) {
        return category.nodes || [];
      }
      // Find the parent node based on path up to this level
      const parentNode = findNodeByPath(category.nodes || [], pathUpToLevel);
      return parentNode?.children || [];
    };

    const currentNodes = getCurrentNodesForLevel();
    if (!currentNodes || currentNodes.length === 0) return null;

    // Get selected node to check if it has children
    const selectedNode = currentNodeId
      ? findNodeByPath(category.nodes || [], [...pathUpToLevel, currentNodeId])
      : null;

    return (
      <div key={`node-level-${level}`} className="mb-4">
        <label className="block text-sm font-medium mb-1">
          {level === 0 ? "Category Node" : `Sub-node ${level}`}
        </label>
        <select
          value={currentNodeId}
          onChange={(e) => handleNodeChange(level, e.target.value)}
          className="w-full rounded-md border px-3 py-2"
          disabled={!values.categoryId}
        >
          <option value="">
            Select {level === 0 ? "Node" : `Sub-node ${level}`}
          </option>
          {currentNodes.map((node) => (
            <option key={node._id} value={node._id}>
              {node.name}
            </option>
          ))}
        </select>
        {selectedNode &&
          selectedNode.children &&
          selectedNode.children.length > 0 && (
            <div className="mt-2 ml-4">
              {renderNodeDropdowns(selectedNode.children, level + 1)}
            </div>
          )}
      </div>
    );
  };

  const handleVendorSelect = (e) => {
    setSelectedVendor(e.target.value);
  };

  const handleCategoryTypeChange = (e) => {
    setCategoryType(e.target.value);
    // Reset category selections when type changes
      setValues((prev) => ({
        ...prev,
        category: "",
        categoryId: "",
        subcategory: "",
        subcategoryId: "",
        secondarySubcategory: "",
        secondarySubcategoryId: "",
        nodePath: [],
      }));
  };

  const handleCategoryChange = (e) => {
    const categoryId = e.target.value;
    const category = categories.find((cat) => cat._id === categoryId);
    setValues((prev) => ({
      ...prev,
      categoryId,
      category: category?.name || "",
      subcategory: "",
      subcategoryId: "",
      secondarySubcategory: "",
      secondarySubcategoryId: "",
      nodePath: [],
    }));
  };

  const handleSubcategoryChange = (e) => {
    const subcategoryId = e.target.value;
    const category = getSelectedCategory();
    const subcategory = category?.subcategories?.find((sub) => sub._id === subcategoryId);
    setValues((prev) => ({
      ...prev,
      subcategoryId,
      subcategory: subcategory?.name || "",
      secondarySubcategory: "",
      secondarySubcategoryId: "",
      nodePath: [],
    }));
  };

  const handleSecondarySubcategoryChange = (e) => {
    const secondarySubcategoryId = e.target.value;
    const subcategory = getSelectedSubcategory();
    const secondarySubcategory = subcategory?.secondarySubcategories?.find(
      (sec) => sec._id === secondarySubcategoryId
    );
    setValues((prev) => ({
      ...prev,
      secondarySubcategoryId,
      secondarySubcategory: secondarySubcategory?.name || "",
      nodePath: [],
    }));
  };

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;
    setValues((prev) => ({
      ...prev,
      [name]: type === "checkbox" ? checked : value,
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (
      !values.title ||
      !values.price ||
      !values.category ||
      !values.subcategory ||
      !selectedVendor
    )
      return setError("Please fill in all required fields");

    setLoading(true);
    setError("");
    try {
      // Build category string with node path if selected
      let categoryString = values.category;
      if (values.subcategory) {
        categoryString += ` > ${values.subcategory}`;
      }
      if (values.secondarySubcategory) {
        categoryString += ` > ${values.secondarySubcategory}`;
      }
      // Add node path if selected
      if (values.nodePath.length > 0) {
        const category = getSelectedCategory();
        const nodeNames = values.nodePath.map((nodeId, index) => {
          const path = values.nodePath.slice(0, index + 1);
          const node = findNodeByPath(category?.nodes || [], path);
          return node?.name || "";
        }).filter(Boolean);
        if (nodeNames.length > 0) {
          categoryString += ` > ${nodeNames.join(" > ")}`;
        }
      }

      const formData = new FormData();
      formData.append("title", values.title);
      formData.append("description", values.description);
      formData.append("category", categoryString);
      formData.append("subcategory", values.subcategory);
      if (values.secondarySubcategory)
        formData.append("secondarySubcategory", values.secondarySubcategory);
      formData.append("price", String(parseFloat(values.price)));
      if (values.maxSellingPrice)
        formData.append(
          "maxSellingPrice",
          String(parseFloat(values.maxSellingPrice))
        );
      if (values.purchasedPrice)
        formData.append(
          "purchasedPrice",
          String(parseFloat(values.purchasedPrice))
        );
      formData.append("units", String(parseInt(values.units, 10) || 0));
      if (values.weightPerUnit)
        formData.append(
          "weightPerUnit",
          String(parseFloat(values.weightPerUnit))
        );
      if (values.length)
        formData.append("length", String(parseFloat(values.length)));
      if (values.brand) formData.append("brand", values.brand);
      if (values.color) formData.append("color", values.color);
      if (values.size) formData.append("size", values.size);
      if (values.capacity) formData.append("capacity", values.capacity);
      if (values.recommended) formData.append("recommended", "true");
      const tagsArray = values.tags
        ? values.tags
            .split(",")
            .map((t) => t.trim())
            .filter(Boolean)
        : [];
      if (tagsArray.length) formData.append("tags", JSON.stringify(tagsArray));
      if (values.specifications)
        formData.append("specifications", values.specifications);

      // Add vendorRef for admin product creation
      formData.append("vendorRef", selectedVendor);

      // Append files for backend upload
      localFiles.forEach((file) => formData.append("images", file));

      await createProduct(formData);
      setSuccess(true);
      setTimeout(() => {
        navigate("/admin/vendors");
      }, 2000);
    } catch (err) {
      console.error("Error creating product:", err);
      setError(err.message || "Failed to create product");
    } finally {
      setLoading(false);
    }
  };

  const availableSubcategories = useMemo(() => {
    const category = getSelectedCategory();
    return category?.subcategories || [];
  }, [values.categoryId, categories]);

  const availableSecondarySubcategories = useMemo(() => {
    const subcategory = getSelectedSubcategory();
    return subcategory?.secondarySubcategories || [];
  }, [values.subcategoryId, categories]);

  if (success) {
    return (
      <div className="bg-white p-6 rounded-lg border text-center">
        <div className="text-green-600 text-xl font-semibold mb-2">
          ✓ Product Created Successfully!
        </div>
        <p className="text-gray-600">Redirecting...</p>
      </div>
    );
  }

  if (!showProductForm) {
    return (
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <h1 className="text-xl font-semibold">Add Product</h1>
        </div>

        <div className="bg-white p-6 rounded-lg border">
          <h3 className="text-lg font-semibold mb-4">Select Vendor</h3>
          {loadingVendors ? (
            <div className="text-center py-8">
              <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
              <div className="text-gray-600">Loading vendors...</div>
            </div>
          ) : (
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium mb-1">
                  Vendor *
                </label>
                <select
                  value={selectedVendor}
                  onChange={handleVendorSelect}
                  className="w-full rounded-md border px-3 py-2"
                  required
                >
                  <option value="">Select a vendor</option>
                  {vendors.map((vendor) => (
                    <option key={vendor._id} value={vendor._id}>
                      {vendor.shopName || vendor.storeName || vendor.name} -{" "}
                      {vendor.ownerEmail || vendor.email}
                      {vendor.isApproved ? " (Approved)" : " (Pending)"}
                    </option>
                  ))}
                </select>
              </div>
              {selectedVendor && (
                <div className="flex gap-2">
                  <button
                    onClick={() => setShowProductForm(true)}
                    className="px-6 py-2 bg-blue-600 text-white rounded hover:bg-blue-700"
                  >
                    Continue to Product Form
                  </button>
                  <button
                    onClick={() => {
                      setSelectedVendor("");
                      setShowProductForm(false);
                    }}
                    className="px-6 py-2 bg-gray-100 text-gray-700 rounded hover:bg-gray-200"
                  >
                    Cancel
                  </button>
                </div>
              )}
            </div>
          )}
          {error && <p className="text-red-500 text-sm mt-2">{error}</p>}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-semibold">Add Product</h1>
        <button
          onClick={() => {
            setShowProductForm(false);
            setSelectedVendor("");
          }}
          className="px-4 py-2 text-sm rounded-md border hover:bg-gray-50"
        >
          Back to Vendor Selection
        </button>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Selected Vendor Info */}
        <div className="bg-white p-4 rounded-lg border">
          <h3 className="text-sm font-semibold mb-2">Selected Vendor</h3>
          <p className="text-sm text-gray-600">
            {vendors.find((v) => v._id === selectedVendor)?.shopName ||
              vendors.find((v) => v._id === selectedVendor)?.storeName ||
              "Unknown Vendor"}
          </p>
        </div>

        {/* Category Type Selection */}
        <div className="bg-white p-4 rounded-lg border">
          <h3 className="text-lg font-semibold mb-4">Category Type</h3>
          <div>
            <label className="block text-sm font-medium mb-1">
              Category Type *
            </label>
            <select
              value={categoryType}
              onChange={handleCategoryTypeChange}
              className="w-full rounded-md border px-3 py-2"
              required
            >
              <option value="ecommerce">Ecommerce</option>
              <option value="b2b">B2B</option>
            </select>
          </div>
        </div>

        {/* Basic Information */}
        <div className="bg-white p-4 rounded-lg border">
          <h3 className="text-lg font-semibold mb-4">Basic Information</h3>
          <div className="grid sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <label className="block text-sm font-medium mb-1">
                Product Title *
              </label>
              <input
                name="title"
                value={values.title}
                onChange={handleChange}
                className="w-full rounded-md border px-3 py-2"
                required
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-sm font-medium mb-1">
                Description
              </label>
              <textarea
                name="description"
                value={values.description}
                onChange={handleChange}
                className="w-full rounded-md border px-3 py-2"
                rows="3"
              />
            </div>
          </div>
        </div>

        {/* Category Information */}
        <div className="bg-white p-4 rounded-lg border">
          <h3 className="text-lg font-semibold mb-4">Category Information</h3>
          {loadingCategories ? (
            <div className="text-center py-4">
              <div className="text-gray-600">Loading categories...</div>
            </div>
          ) : (
            <div className="grid sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-sm font-medium mb-1">
                  Category *
                </label>
                <select
                  value={values.categoryId}
                  onChange={handleCategoryChange}
                  className="w-full rounded-md border px-3 py-2"
                  required
                >
                  <option value="">Select Category</option>
                  {categories.map((cat) => (
                    <option key={cat._id} value={cat._id}>
                      {cat.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium mb-1">
                  Subcategory *
                </label>
                <select
                  value={values.subcategoryId}
                  onChange={handleSubcategoryChange}
                  className="w-full rounded-md border px-3 py-2"
                  required
                  disabled={!values.categoryId}
                >
                  <option value="">Select Subcategory</option>
                  {availableSubcategories.map((sub) => (
                    <option key={sub._id} value={sub._id}>
                      {sub.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium mb-1">
                  Secondary Subcategory
                </label>
                <select
                  value={values.secondarySubcategoryId}
                  onChange={handleSecondarySubcategoryChange}
                  className="w-full rounded-md border px-3 py-2"
                  disabled={!values.subcategoryId}
                >
                  <option value="">Select Secondary Subcategory</option>
                  {availableSecondarySubcategories.map((sec) => (
                    <option key={sec._id} value={sec._id}>
                      {sec.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          )}

          {/* Node Selection (Recursive) */}
          {values.categoryId && getSelectedCategory()?.nodes && getSelectedCategory().nodes.length > 0 && (
            <div className="mt-4 pt-4 border-t">
              <h4 className="text-sm font-semibold mb-3">Category Nodes</h4>
              {renderNodeDropdowns(getSelectedCategory().nodes)}
            </div>
          )}
        </div>

        {/* Pricing */}
        <div className="bg-white p-4 rounded-lg border">
          <h3 className="text-lg font-semibold mb-4">Pricing</h3>
          <div className="grid sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-sm font-medium mb-1">Price *</label>
              <input
                type="number"
                step="0.01"
                name="price"
                value={values.price}
                onChange={handleChange}
                className="w-full rounded-md border px-3 py-2"
                required
              />
            </div>
            <div>
              <label className="block text-sm font-medium mb-1">
                Max Selling Price
              </label>
              <input
                type="number"
                step="0.01"
                name="maxSellingPrice"
                value={values.maxSellingPrice}
                onChange={handleChange}
                className="w-full rounded-md border px-3 py-2"
              />
            </div>
            <div>
              <label className="block text-sm font-medium mb-1">
                Purchased Price
              </label>
              <input
                type="number"
                step="0.01"
                name="purchasedPrice"
                value={values.purchasedPrice}
                onChange={handleChange}
                className="w-full rounded-md border px-3 py-2"
              />
            </div>
          </div>
        </div>

        {/* Inventory & Details */}
        <div className="bg-white p-4 rounded-lg border">
          <h3 className="text-lg font-semibold mb-4">Inventory & Details</h3>
          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium mb-1">
                Units in Stock *
              </label>
              <input
                type="number"
                name="units"
                value={values.units}
                onChange={handleChange}
                className="w-full rounded-md border px-3 py-2"
                required
              />
            </div>
            <div>
              <label className="block text-sm font-medium mb-1">Brand</label>
              <input
                name="brand"
                value={values.brand}
                onChange={handleChange}
                className="w-full rounded-md border px-3 py-2"
              />
            </div>
            <div>
              <label className="block text-sm font-medium mb-1">Color</label>
              <input
                name="color"
                value={values.color}
                onChange={handleChange}
                className="w-full rounded-md border px-3 py-2"
              />
            </div>
            <div>
              <label className="block text-sm font-medium mb-1">Size</label>
              <input
                name="size"
                value={values.size}
                onChange={handleChange}
                className="w-full rounded-md border px-3 py-2"
              />
            </div>
          </div>
        </div>

        {/* Physical Attributes */}
        <div className="bg-white p-4 rounded-lg border">
          <h3 className="text-lg font-semibold mb-4">Physical Attributes</h3>
          <div className="grid sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-sm font-medium mb-1">
                Weight per Unit (kg)
              </label>
              <input
                type="number"
                step="0.01"
                name="weightPerUnit"
                value={values.weightPerUnit}
                onChange={handleChange}
                className="w-full rounded-md border px-3 py-2"
              />
            </div>
            <div>
              <label className="block text-sm font-medium mb-1">Capacity</label>
              <input
                name="capacity"
                value={values.capacity}
                onChange={handleChange}
                className="w-full rounded-md border px-3 py-2"
              />
            </div>
            <div>
              <label className="block text-sm font-medium mb-1">
                Length (cm)
              </label>
              <input
                type="number"
                step="0.01"
                name="length"
                value={values.length}
                onChange={handleChange}
                className="w-full rounded-md border px-3 py-2"
              />
            </div>
          </div>
        </div>

        {/* Media & Tags */}
        <div className="bg-white p-4 rounded-lg border">
          <h3 className="text-lg font-semibold mb-4">Media & Tags</h3>
          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium mb-1">
                Product Images
              </label>
              <input
                type="file"
                accept="image/*"
                multiple
                onChange={(e) => {
                  const files = e.target.files;
                  if (!files || files.length === 0) return;
                  setLocalFiles((prev) => [...prev, ...Array.from(files)]);
                }}
                className="w-full"
              />
              {localFiles.length > 0 && (
                <div className="mt-3 grid grid-cols-3 sm:grid-cols-4 gap-2">
                  {localFiles.map((file, idx) => {
                    const url = URL.createObjectURL(file);
                    return (
                      <div key={idx} className="relative">
                        <img
                          src={url}
                          alt={`product-${idx}`}
                          className="h-20 w-full object-cover rounded border"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            setLocalFiles((prev) =>
                              prev.filter((_, i) => i !== idx)
                            )
                          }
                          className="absolute -top-2 -right-2 bg-white border rounded-full h-6 w-6 text-xs"
                        >
                          ×
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
            <div>
              <label className="block text-sm font-medium mb-1">
                Tags (comma-separated)
              </label>
              <input
                name="tags"
                value={values.tags}
                onChange={handleChange}
                className="w-full rounded-md border px-3 py-2"
                placeholder="tag1, tag2, tag3"
              />
            </div>
            <div>
              <label className="block text-sm font-medium mb-1">
                Specifications
              </label>
              <SpecEditor
                value={values.specifications}
                onChange={(specJsonString) =>
                  setValues((prev) => ({
                    ...prev,
                    specifications: specJsonString,
                  }))
                }
              />
            </div>
            <div className="flex items-center">
              <input
                type="checkbox"
                name="recommended"
                checked={values.recommended}
                onChange={handleChange}
                className="mr-2"
              />
              <label className="text-sm font-medium">Mark as Recommended</label>
            </div>
          </div>
        </div>

        {error && (
          <div className="bg-red-50 border border-red-200 rounded p-4">
            <p className="text-red-600 text-sm">{error}</p>
          </div>
        )}

        <div className="flex justify-end gap-2">
          <button
            type="button"
            onClick={() => {
              setShowProductForm(false);
              setSelectedVendor("");
            }}
            className="px-4 py-2 text-sm rounded-md border hover:bg-gray-50"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={loading}
            className="px-4 py-2 text-sm rounded-md bg-blue-600 text-white hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {loading ? "Creating Product..." : "Save Product"}
          </button>
        </div>
      </form>
    </div>
  );
}

