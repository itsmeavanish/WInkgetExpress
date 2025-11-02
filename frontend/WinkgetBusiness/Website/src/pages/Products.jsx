import React, { useMemo, useState } from "react";
import { useApp } from "../context/AppContext.jsx";
import ProductCard from "../components/ProductCard.jsx";
import ProductForm from "../components/ProductForm.jsx";
import PendingApprovalModal from "../components/PendingApprovalModal.jsx";
import {
  createProduct,
  updateProduct as updateProductService,
  deleteProduct as deleteProductService,
  getVendorProducts,
} from "../services/productService.js";
import { useEffect } from "react";

export default function Products() {
  const { state, dispatch } = useApp();
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState(null);
  const [showPendingModal, setShowPendingModal] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const products = useMemo(() => state.products, [state.products]);

  useEffect(() => {
    (async () => {
      try {
        setLoading(true);
        const response = await getVendorProducts();

        // Handle response format from getVendorProducts
        let list = [];
        if (response && Array.isArray(response.products)) {
          list = response.products;
        } else if (Array.isArray(response)) {
          list = response;
        } else if (response && Array.isArray(response.data)) {
          list = response.data;
        } else {
          console.warn(
            "Unexpected response format from getVendorProducts:",
            response
          );
          list = [];
        }

        // normalize to id field for UI and replace existing products list
        const normalized = list.map((p) => ({ ...p, id: p._id }));
        dispatch({ type: "SET_PRODUCTS", payload: normalized });
      } catch (err) {
        console.error("Error fetching products:", err);
        setError(err.message || "Failed to fetch products");
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const handleAdd = () => {
    // Check if vendor is approved
    if (state.auth.vendor && !state.auth.vendor.isApproved) {
      setShowPendingModal(true);
      return;
    }
    setEditing(null);
    setShowForm(true);
  };

  const handleSubmit = async (values) => {
    try {
      setLoading(true);
      if (editing) {
        const productId = editing.id || editing._id;
        const updatedServer = await updateProductService(productId, values);
        const updated = { ...updatedServer, id: updatedServer._id };
        dispatch({ type: "UPDATE_PRODUCT", payload: updated });
      } else {
        const created = await createProduct(values);
        const newProduct = { ...created, id: created._id };
        dispatch({ type: "ADD_PRODUCT", payload: newProduct });
      }
      setShowForm(false);
      setEditing(null);
      // Refresh products list
      const response = await getVendorProducts();
      const list = response?.products || response || [];
      const normalized = list.map((p) => ({ ...p, id: p._id }));
      dispatch({ type: "SET_PRODUCTS", payload: normalized });
    } catch (err) {
      console.error("Error saving product:", err);
      setError(err.message || "Failed to save product");
    } finally {
      setLoading(false);
    }
  };

  const handleEdit = (product) => {
    // Check if vendor is approved
    if (state.auth.vendor && !state.auth.vendor.isApproved) {
      setShowPendingModal(true);
      return;
    }
    setEditing(product);
    setShowForm(true);
  };

  const handleDelete = async (product) => {
    // Check if vendor is approved
    if (state.auth.vendor && !state.auth.vendor.isApproved) {
      setShowPendingModal(true);
      return;
    }
    if (!confirm(`Delete ${product.name || product.title}?`)) return;
    try {
      setLoading(true);
      const productId = product.id || product._id;
      await deleteProductService(productId);
      dispatch({ type: "DELETE_PRODUCT", payload: productId });
      // Refresh products list
      const response = await getVendorProducts();
      const list = response?.products || response || [];
      const normalized = list.map((p) => ({ ...p, id: p._id }));
      dispatch({ type: "SET_PRODUCTS", payload: normalized });
    } catch (err) {
      console.error("Error deleting product:", err);
      setError(err.message || "Failed to delete product");
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-96">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
          <div className="text-lg text-gray-600">Loading products...</div>
          <div className="text-sm text-gray-500 mt-2">
            Please wait while we fetch your products
          </div>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="text-center py-12">
        <div className="text-red-600 text-lg mb-4">{error}</div>
        <button
          onClick={() => window.location.reload()}
          className="px-6 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
        >
          Retry
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Pending Approval Modal */}
      <PendingApprovalModal
        isOpen={showPendingModal}
        onClose={() => setShowPendingModal(false)}
      />

      <div className="flex items-center justify-between">
        <h1 className="text-xl font-semibold">Products</h1>
        <button
          onClick={handleAdd}
          className="px-3 py-2 text-sm rounded-md bg-primary-600 text-white"
        >
          Add Product
        </button>
      </div>

      {showForm && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-lg shadow-xl max-w-4xl w-full max-h-[90vh] overflow-y-auto">
            <div className="sticky top-0 bg-white border-b px-6 py-4 flex items-center justify-between">
              <h3 className="text-xl font-semibold">
                {editing ? "Edit Product" : "Add Product"}
              </h3>
              <button
                onClick={() => {
                  setShowForm(false);
                  setEditing(null);
                }}
                className="text-gray-500 hover:text-gray-700 text-2xl"
              >
                ×
              </button>
            </div>
            <div className="p-6">
              <ProductForm
                initialValues={editing || undefined}
                onSubmit={handleSubmit}
                onCancel={() => {
                  setShowForm(false);
                  setEditing(null);
                }}
              />
            </div>
          </div>
        </div>
      )}

      {/* Show restricted access message if not approved */}
      {state.auth.vendor && !state.auth.vendor.isApproved ? (
        <div className="bg-white border rounded-lg p-8 text-center">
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
            Product management is available after your application is approved.
          </p>
          <button
            onClick={() => setShowPendingModal(true)}
            className="px-4 py-2 bg-blue-600 text-white rounded hover:bg-blue-700"
          >
            Check Application Status
          </button>
        </div>
      ) : (
        <div className="grid md:grid-cols-2 xl:grid-cols-3 gap-4">
          {products.map((p) => (
            <ProductCard
              key={p.id}
              product={p}
              onEdit={handleEdit}
              onDelete={handleDelete}
            />
          ))}
        </div>
      )}
    </div>
  );
}
