import { useState, useEffect } from "react";
import { useApp } from "../context/AppContext";
import {
  addBusinessPost,
  updateBusinessPost,
  deleteBusinessPost,
  getVendorProfile,
} from "../services/vendorService";
import { Plus, Edit2, Trash2, Image as ImageIcon, X } from "lucide-react";

export default function VendorPosts() {
  const { state, dispatch } = useApp();
  const { vendor } = state.auth;
  const [posts, setPosts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [showForm, setShowForm] = useState(false);
  const [editingPost, setEditingPost] = useState(null);
  const [formData, setFormData] = useState({
    title: "",
    description: "",
    image: null,
    imagePreview: null,
  });

  useEffect(() => {
    loadPosts();
  }, []);

  const loadPosts = async () => {
    try {
      setLoading(true);
      setError(null);
      const vendorData = await getVendorProfile();
      if (vendorData && vendorData.businessPosts) {
        // Sort posts by createdAt (newest first)
        const sortedPosts = [...vendorData.businessPosts].sort((a, b) => {
          const dateA = a.createdAt ? new Date(a.createdAt) : new Date(0);
          const dateB = b.createdAt ? new Date(b.createdAt) : new Date(0);
          return dateB - dateA;
        });
        setPosts(sortedPosts);
      } else {
        setPosts([]);
      }
    } catch (err) {
      console.error("Error loading posts:", err);
      setError(err.message || "Failed to load posts");
    } finally {
      setLoading(false);
    }
  };

  const handleImageChange = (e) => {
    const file = e.target.files[0];
    if (file) {
      if (file.size > 5 * 1024 * 1024) {
        setError("Image size must be less than 5MB");
        return;
      }
      setFormData({
        ...formData,
        image: file,
        imagePreview: URL.createObjectURL(file),
      });
      setError(null);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!formData.title.trim()) {
      setError("Title is required");
      return;
    }
    if (!formData.image && !editingPost) {
      setError("Image is required");
      return;
    }

    try {
      setError(null);
      let result;
      if (editingPost) {
        // Update existing post
        result = await updateBusinessPost(
          editingPost._id || editingPost.id,
          {
            title: formData.title,
            description: formData.description,
          },
          formData.image
        );
      } else {
        // Create new post
        result = await addBusinessPost(
          {
            title: formData.title,
            description: formData.description,
          },
          formData.image
        );
      }

      // Reload posts after successful operation
      await loadPosts();

      // Reset form
      setFormData({
        title: "",
        description: "",
        image: null,
        imagePreview: null,
      });
      setEditingPost(null);
      setShowForm(false);

      // Update vendor in context if available
      if (result && result.businessPosts) {
        dispatch({
          type: "UPDATE_VENDOR",
          payload: result,
        });
      }
    } catch (err) {
      console.error("Error saving post:", err);
      setError(err.message || "Failed to save post");
    }
  };

  const handleEdit = (post) => {
    setEditingPost(post);
    setFormData({
      title: post.title || "",
      description: post.description || "",
      image: null,
      imagePreview: post.image || null,
    });
    setShowForm(true);
    setError(null);
  };

  const handleDelete = async (postId) => {
    if (!window.confirm("Are you sure you want to delete this post?")) {
      return;
    }

    try {
      setError(null);
      await deleteBusinessPost(postId);
      await loadPosts();

      // Update vendor in context
      const vendorData = await getVendorProfile();
      if (vendorData) {
        dispatch({
          type: "UPDATE_VENDOR",
          payload: vendorData,
        });
      }
    } catch (err) {
      console.error("Error deleting post:", err);
      setError(err.message || "Failed to delete post");
    }
  };

  const handleCancel = () => {
    setFormData({
      title: "",
      description: "",
      image: null,
      imagePreview: null,
    });
    setEditingPost(null);
    setShowForm(false);
    setError(null);
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-gray-500">Loading posts...</div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Business Posts</h1>
          <p className="text-gray-600 mt-1">
            Manage your business posts to engage with customers
          </p>
        </div>
        <button
          onClick={() => {
            setShowForm(true);
            setEditingPost(null);
            setFormData({
              title: "",
              description: "",
              image: null,
              imagePreview: null,
            });
            setError(null);
          }}
          className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition"
        >
          <Plus className="w-5 h-5" />
          Add New Post
        </button>
      </div>

      {error && (
        <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg">
          {error}
        </div>
      )}

      {showForm && (
        <div className="bg-white rounded-lg shadow-md p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-xl font-semibold">
              {editingPost ? "Edit Post" : "Create New Post"}
            </h2>
            <button
              onClick={handleCancel}
              className="text-gray-500 hover:text-gray-700"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Title <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                value={formData.title}
                onChange={(e) =>
                  setFormData({ ...formData, title: e.target.value })
                }
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                placeholder="Enter post title"
                required
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Description
              </label>
              <textarea
                value={formData.description}
                onChange={(e) =>
                  setFormData({ ...formData, description: e.target.value })
                }
                rows={4}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                placeholder="Enter post description (optional)"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Image {!editingPost && <span className="text-red-500">*</span>}
              </label>
              <div className="space-y-2">
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleImageChange}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                />
                {formData.imagePreview && (
                  <div className="relative w-full max-w-md">
                    <img
                      src={formData.imagePreview}
                      alt="Preview"
                      className="w-full h-48 object-cover rounded-lg border border-gray-300"
                    />
                  </div>
                )}
              </div>
              <p className="text-xs text-gray-500 mt-1">
                {editingPost
                  ? "Leave empty to keep current image"
                  : "Upload an image for your post (max 5MB)"}
              </p>
            </div>

            <div className="flex gap-3">
              <button
                type="submit"
                className="flex-1 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition"
              >
                {editingPost ? "Update Post" : "Create Post"}
              </button>
              <button
                type="button"
                onClick={handleCancel}
                className="px-4 py-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 transition"
              >
                Cancel
              </button>
            </div>
          </form>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {posts.length === 0 ? (
          <div className="col-span-full text-center py-12 bg-white rounded-lg shadow-sm">
            <ImageIcon className="w-16 h-16 mx-auto text-gray-400 mb-4" />
            <p className="text-gray-600 text-lg mb-2">No posts yet</p>
            <p className="text-gray-500 text-sm">
              Create your first post to engage with customers
            </p>
          </div>
        ) : (
          posts.map((post, index) => (
            <div
              key={post._id || post.id || index}
              className="bg-white rounded-lg shadow-md overflow-hidden hover:shadow-lg transition"
            >
              <div className="relative">
                {post.image ? (
                  <img
                    src={post.image}
                    alt={post.title || "Business Post"}
                    className="w-full h-48 object-cover"
                  />
                ) : (
                  <div className="w-full h-48 bg-gray-200 flex items-center justify-center">
                    <ImageIcon className="w-12 h-12 text-gray-400" />
                  </div>
                )}
                <div className="absolute top-2 right-2 flex gap-2">
                  <button
                    onClick={() => handleEdit(post)}
                    className="p-2 bg-white rounded-full shadow-md hover:bg-gray-100 transition"
                    title="Edit post"
                  >
                    <Edit2 className="w-4 h-4 text-blue-600" />
                  </button>
                  <button
                    onClick={() => handleDelete(post._id || post.id)}
                    className="p-2 bg-white rounded-full shadow-md hover:bg-gray-100 transition"
                    title="Delete post"
                  >
                    <Trash2 className="w-4 h-4 text-red-600" />
                  </button>
                </div>
              </div>
              <div className="p-4">
                <h3 className="font-semibold text-lg text-gray-900 mb-2">
                  {post.title || "Untitled Post"}
                </h3>
                {post.description && (
                  <p className="text-gray-600 text-sm mb-3 line-clamp-2">
                    {post.description}
                  </p>
                )}
                {post.createdAt && (
                  <p className="text-xs text-gray-500">
                    {new Date(post.createdAt).toLocaleDateString("en-US", {
                      year: "numeric",
                      month: "short",
                      day: "numeric",
                    })}
                  </p>
                )}
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
