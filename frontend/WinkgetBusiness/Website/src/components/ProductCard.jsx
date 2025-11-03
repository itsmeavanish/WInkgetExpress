import React from "react";

export default function ProductCard({ product, onEdit, onDelete }) {
  return (
    <div className="bg-white rounded-xl border shadow-sm hover:shadow-md transition-shadow p-4">
      <div className="flex flex-col sm:flex-row gap-4">
        <div className="flex-shrink-0 w-full sm:w-36">
          <img
            src={
              product.image || product.images?.[0] || "/placeholder-product.jpg"
            }
            alt={product.name || product.title}
            className="w-full h-44 sm:h-28 object-cover rounded-lg shadow-sm"
          />
        </div>

        <div className="flex-1 flex flex-col">
          <div className="flex items-start justify-between gap-3 mb-2">
            <div className="flex-1 min-w-0">
              <h3 className="font-semibold text-base md:text-lg text-gray-900 truncate">
                {product.name || product.title}
              </h3>
              <p className="text-xs text-gray-500 font-medium truncate">
                {product.category}
              </p>
            </div>

            <div className="ml-2 flex-shrink-0 text-right">
              <div className="text-sm md:text-xl font-bold text-blue-600">
                ₹{product.price}
              </div>
            </div>
          </div>

          <div className="mb-3">
            <p className="text-sm text-gray-600 line-clamp-3">
              {product.description}
            </p>
          </div>

          <div className="mt-auto flex items-center justify-between gap-3">
            <span
              className={`px-3 py-1 rounded-full font-medium text-xs flex-shrink-0 ${
                (product.stock || product.units || 0) < 5
                  ? "bg-red-100 text-red-700"
                  : "bg-green-100 text-green-700"
              }`}
            >
              Stock: {product.stock || product.units || 0}
            </span>

            <div className="flex gap-2">
              <button
                onClick={() => onEdit?.(product)}
                className="px-3 py-1.5 text-sm rounded-md border border-gray-300 text-gray-700 hover:bg-gray-50 hover:border-gray-400 transition-colors font-medium"
              >
                Edit
              </button>
              <button
                onClick={() => onDelete?.(product)}
                className="px-3 py-1.5 text-sm rounded-md border border-red-200 text-red-700 hover:bg-red-50 hover:border-red-300 transition-colors font-medium"
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
