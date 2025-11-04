import React, { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { getBusinessCategories } from '../services/categoryService'
import { API_BASE_URL, endpoints } from '../apiConfig'

export default function AdminAddVendor() {
  const navigate = useNavigate()
  const steps = [
    'Basic',
    'Contact',
    'Address',
    'Business',
    'Social',
    'Media',
    'Security',
    'Review'
  ]
  const [step, setStep] = useState(0)
  const [formData, setFormData] = useState({
    // Basic Information
    ownerName: '',
    shopName: '',
    aboutBusiness: '',
    
    // Contact Information
    ownerEmail: '',
    businessEmail: '',
    businessContact: '',
    registeredContact: '',
    
    // Personal Information
    dob: '',
    gender: '',
    
    // Address Information
    businessAddress: {
      street: '',
      city: '',
      state: '',
      pincode: '',
      country: 'India'
    },
    
    // Business Information
    category: '',
    categoryId: '',
    subcategory: '',
    subcategoryId: '',
    secondarySubcategory: '',
    secondarySubcategoryId: '',
    nodePath: [], // Array of node IDs for recursive node selection
    websiteLink: '',
    
    // Social Links
    socialLinks: {
      whatsapp: '',
      instagram: '',
      facebook: '',
      telegram: ''
    },
    
    // Authentication
    password: '',
    confirmPassword: ''
  })

  const [profilePhotoFile, setProfilePhotoFile] = useState(null)
  const [bannerFile, setBannerFile] = useState(null)
  const [gstinDocFile, setGstinDocFile] = useState(null)
  const [gstinNumber, setGstinNumber] = useState('')

  const [loading, setLoading] = useState(false)
  const [errors, setErrors] = useState({})
  const [businessCategories, setBusinessCategories] = useState([])
  const [loadingCategories, setLoadingCategories] = useState(false)
  const [success, setSuccess] = useState(false)

  // Fetch business categories on component mount
  useEffect(() => {
    const fetchCategories = async () => {
      try {
        setLoadingCategories(true)
        const categories = await getBusinessCategories()
        setBusinessCategories(categories)
      } catch (error) {
        console.error('Failed to fetch business categories:', error)
        setErrors(prev => ({ ...prev, categories: 'Failed to load categories' }))
      } finally {
        setLoadingCategories(false)
      }
    }
    fetchCategories()
  }, [])

  // Helper function to get selected category object
  const getSelectedCategory = () => {
    if (!formData.categoryId) return null
    return businessCategories.find(cat => cat._id === formData.categoryId)
  }

  // Helper function to get selected subcategory object
  const getSelectedSubcategory = () => {
    const category = getSelectedCategory()
    if (!category || !formData.subcategoryId) return null
    return category.subcategories?.find(sub => sub._id === formData.subcategoryId)
  }

  // Helper function to find node by path
  const findNodeByPath = (nodes, path) => {
    if (!nodes || path.length === 0) return null
    let current = nodes.find(n => String(n._id) === String(path[0]))
    if (!current) return null
    for (let i = 1; i < path.length; i++) {
      if (!current.children) return null
      current = current.children.find(n => String(n._id) === String(path[i]))
      if (!current) return null
    }
    return current
  }

  // Helper function to get current node children for dropdown
  const getCurrentNodeChildren = () => {
    const category = getSelectedCategory()
    if (!category || !category.nodes || formData.nodePath.length === 0) {
      return category?.nodes || []
    }
    const node = findNodeByPath(category.nodes, formData.nodePath)
    return node?.children || []
  }

  // Handle category selection change
  const handleCategoryChange = (e) => {
    const categoryId = e.target.value
    const category = businessCategories.find(cat => cat._id === categoryId)
    
    setFormData(prev => ({
      ...prev,
      categoryId,
      category: category?.name || '',
      subcategory: '',
      subcategoryId: '',
      secondarySubcategory: '',
      secondarySubcategoryId: '',
      nodePath: []
    }))
  }

  // Handle subcategory selection change
  const handleSubcategoryChange = (e) => {
    const subcategoryId = e.target.value
    const category = getSelectedCategory()
    const subcategory = category?.subcategories?.find(sub => sub._id === subcategoryId)
    
    setFormData(prev => ({
      ...prev,
      subcategoryId,
      subcategory: subcategory?.name || '',
      secondarySubcategory: '',
      secondarySubcategoryId: '',
      nodePath: []
    }))
  }

  // Handle secondary subcategory selection change
  const handleSecondarySubcategoryChange = (e) => {
    const secondarySubcategoryId = e.target.value
    const subcategory = getSelectedSubcategory()
    const secondarySubcategory = subcategory?.secondarySubcategories?.find(
      sec => sec._id === secondarySubcategoryId
    )
    
    setFormData(prev => ({
      ...prev,
      secondarySubcategoryId,
      secondarySubcategory: secondarySubcategory?.name || '',
      nodePath: []
    }))
  }

  // Handle node selection change (recursive)
  const handleNodeChange = (level, nodeId) => {
    const category = getSelectedCategory()
    if (!category) return

    // Build path up to this level
    const newPath = formData.nodePath.slice(0, level)
    if (nodeId) {
      newPath.push(nodeId)
    }

    setFormData(prev => ({
      ...prev,
      nodePath: newPath
    }))
  }

  // Render recursive node dropdowns
  const renderNodeDropdowns = (nodes, level = 0, parentPath = []) => {
    if (!nodes || nodes.length === 0) return null

    const category = getSelectedCategory()
    if (!category) return null

    // Get the full path up to this level from formData
    const pathUpToLevel = formData.nodePath.slice(0, level)
    const currentNodeId = formData.nodePath[level] || ''

    // Get the current node's children if a node is selected at this level
    const getCurrentNodesForLevel = () => {
      if (level === 0) {
        return category.nodes || []
      }
      // Find the parent node based on path up to this level
      const parentNode = findNodeByPath(category.nodes || [], pathUpToLevel)
      return parentNode?.children || []
    }

    const currentNodes = getCurrentNodesForLevel()
    if (!currentNodes || currentNodes.length === 0) return null

    // Get selected node to check if it has children
    const selectedNode = currentNodeId ? findNodeByPath(category.nodes || [], [...pathUpToLevel, currentNodeId]) : null

    return (
      <div key={`node-level-${level}`} className="mb-4">
        <label className="block text-sm font-medium mb-1">
          {level === 0 ? 'Category Node' : `Sub-node ${level}`}
        </label>
        <select
          value={currentNodeId}
          onChange={(e) => handleNodeChange(level, e.target.value)}
          className="w-full rounded-md border px-3 py-2"
        >
          <option value="">Select {level === 0 ? 'Node' : `Sub-node ${level}`}</option>
          {currentNodes.map(node => (
            <option key={node._id} value={node._id}>
              {node.name}
            </option>
          ))}
        </select>
        {selectedNode && selectedNode.children && selectedNode.children.length > 0 && (
          <div className="mt-2 ml-4">
            {renderNodeDropdowns(
              selectedNode.children,
              level + 1,
              [...pathUpToLevel, currentNodeId]
            )}
          </div>
        )}
      </div>
    )
  }

  const validateStep = () => {
    const e = {}
    if (step === 0) {
      if (!formData.ownerName) e.ownerName = 'Owner name is required'
      if (!formData.shopName) e.shopName = 'Shop name is required'
    } else if (step === 1) {
      if (!formData.ownerEmail) e.ownerEmail = 'Owner email is required'
      if (formData.ownerEmail && !/\S+@\S+\.\S+/.test(formData.ownerEmail)) e.ownerEmail = 'Invalid email format'
    } else if (step === 6) {
      if (!formData.password) e.password = 'Password is required'
      if (formData.password && formData.password.length < 6) e.password = 'Password must be at least 6 characters'
      if (formData.password !== formData.confirmPassword) e.confirmPassword = 'Passwords do not match'
    }
    setErrors(e)
    return Object.keys(e).length === 0
  }

  const handleNext = (e) => {
    e.preventDefault()
    if (validateStep()) setStep((s) => Math.min(s + 1, steps.length - 1))
  }

  const handleBack = (e) => {
    e.preventDefault()
    setStep((s) => Math.max(s - 1, 0))
  }

  const handleChange = (e) => {
    const { name, value } = e.target
    if (name.includes('.')) {
      const [parent, child] = name.split('.')
      setFormData(prev => ({
        ...prev,
        [parent]: { ...prev[parent], [child]: value }
      }))
    } else {
      setFormData(prev => ({ ...prev, [name]: value }))
    }
    
    // Clear error when user starts typing
    if (errors[name]) {
      setErrors(prev => ({ ...prev, [name]: '' }))
    }
  }

  const validateForm = () => {
    const newErrors = {}
    
    // Required fields
    if (!formData.ownerName) newErrors.ownerName = 'Owner name is required'
    if (!formData.shopName) newErrors.shopName = 'Shop name is required'
    if (!formData.ownerEmail) newErrors.ownerEmail = 'Owner email is required'
    if (!formData.password) newErrors.password = 'Password is required'
    
    // Email validation
    if (formData.ownerEmail && !/\S+@\S+\.\S+/.test(formData.ownerEmail)) {
      newErrors.ownerEmail = 'Invalid email format'
    }
    
    // Password validation
    if (formData.password && formData.password.length < 6) {
      newErrors.password = 'Password must be at least 6 characters'
    }
    
    // Password confirmation
    if (formData.password !== formData.confirmPassword) {
      newErrors.confirmPassword = 'Passwords do not match'
    }
    
    setErrors(newErrors)
    return Object.keys(newErrors).length === 0
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    
    if (!validateForm()) return
    
    setLoading(true)
    try {
      // Remove confirmPassword and empty fields from data
      const { confirmPassword, categoryId, subcategoryId, secondarySubcategoryId, nodePath, ...signupData } = formData
      
      // Build category string from selections
      let categoryString = ''
      if (formData.category) {
        categoryString = formData.category
        if (formData.subcategory) {
          categoryString += ` > ${formData.subcategory}`
        }
        if (formData.secondarySubcategory) {
          categoryString += ` > ${formData.secondarySubcategory}`
        }
        // Add node path if selected
        if (formData.nodePath.length > 0) {
          const category = getSelectedCategory()
          const nodeNames = formData.nodePath.map((nodeId, index) => {
            const path = formData.nodePath.slice(0, index + 1)
            const node = findNodeByPath(category?.nodes || [], path)
            return node?.name || ''
          }).filter(Boolean)
          if (nodeNames.length > 0) {
            categoryString += ` > ${nodeNames.join(' > ')}`
          }
        }
      }
      signupData.category = categoryString
      
      // Clean up empty optional fields
      if (!signupData.gender || signupData.gender.trim() === '') {
        delete signupData.gender
      }
      if (!signupData.dob || signupData.dob.trim() === '') {
        delete signupData.dob
      }
      if (!signupData.businessEmail || signupData.businessEmail.trim() === '') {
        delete signupData.businessEmail
      }
      if (!signupData.businessContact || signupData.businessContact.trim() === '') {
        delete signupData.businessContact
      }
      if (!signupData.registeredContact || signupData.registeredContact.trim() === '') {
        delete signupData.registeredContact
      }
      if (!signupData.websiteLink || signupData.websiteLink.trim() === '') {
        delete signupData.websiteLink
      }
      
      // Build multipart form-data for backend upload handling
      const form = new FormData()
      Object.entries(signupData).forEach(([k, v]) => {
        if (v !== undefined && v !== null && v !== '') {
          if (typeof v === 'object') form.append(k, JSON.stringify(v))
          else form.append(k, v)
        }
      })
      if (gstinNumber) form.append('gstinNumber', gstinNumber)
      if (profilePhotoFile) form.append('ownerPic', profilePhotoFile)
      if (bannerFile) form.append('profileBanner', bannerFile)
      if (gstinDocFile) form.append('gstinDoc', gstinDocFile)
      
      // Set isApproved to true for admin-created vendors
      form.append('isApproved', 'true')

      // Use admin endpoint for creating vendor
      const token = localStorage.getItem('wb_token')
      const response = await fetch(`${API_BASE_URL}${endpoints.business.vendors}`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`
        },
        body: form
      })

      const data = await response.json()
      if (!response.ok) {
        throw new Error(data.message || 'Failed to create vendor')
      }
      
      setSuccess(true)
      setTimeout(() => {
        navigate('/admin/vendors')
      }, 2000)
    } catch (error) {
      setErrors({ submit: error.message || 'Failed to create vendor. Please try again.' })
    } finally {
      setLoading(false)
    }
  }

  if (success) {
    return (
      <div className="bg-white p-6 rounded-lg border text-center">
        <div className="text-green-600 text-xl font-semibold mb-2">✓ Vendor Created Successfully!</div>
        <p className="text-gray-600">Redirecting to vendors list...</p>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-semibold">Add Vendor</h1>
      </div>
      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Timeline header */}
        <div className="bg-white p-4 rounded-lg border">
          <div className="flex items-center">
            {steps.map((label, idx) => (
              <div key={label} className="flex items-center flex-1">
                <div className={`w-3 h-3 rounded-full ${idx <= step ? 'bg-blue-600' : 'bg-gray-300'}`}></div>
                {idx < steps.length - 1 && (
                  <div className={`flex-1 h-0.5 mx-2 ${idx < step ? 'bg-blue-600' : 'bg-gray-200'}`}></div>
                )}
              </div>
            ))}
          </div>
          <div className="flex mt-2 text-xs font-semibold text-gray-600">
            {steps.map((label, idx) => (
              <div key={`lbl-${label}`} className="flex-1 text-center">
                <span className={`${idx === step ? 'text-gray-900' : ''}`}>{label}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Basic Information */}
        {step === 0 && (
        <div className="bg-white p-6 rounded-lg border">
          <h3 className="text-lg font-semibold mb-4">Basic Information</h3>
          <div className="grid md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium mb-1">Owner Name *</label>
              <input
                name="ownerName"
                value={formData.ownerName}
                onChange={handleChange}
                className={`w-full rounded-md border px-3 py-2 ${errors.ownerName ? 'border-red-500' : ''}`}
                required
              />
              {errors.ownerName && <p className="text-red-500 text-xs mt-1">{errors.ownerName}</p>}
            </div>
            <div>
              <label className="block text-sm font-medium mb-1">Shop Name *</label>
              <input
                name="shopName"
                value={formData.shopName}
                onChange={handleChange}
                className={`w-full rounded-md border px-3 py-2 ${errors.shopName ? 'border-red-500' : ''}`}
                required
              />
              {errors.shopName && <p className="text-red-500 text-xs mt-1">{errors.shopName}</p>}
            </div>
            <div className="md:col-span-2">
              <label className="block text-sm font-medium mb-1">About Business</label>
              <textarea
                name="aboutBusiness"
                value={formData.aboutBusiness}
                onChange={handleChange}
                className="w-full rounded-md border px-3 py-2"
                rows="3"
                placeholder="Tell us about your business..."
              />
            </div>
          </div>
          <div className="flex justify-between mt-4">
            <div />
            <button onClick={handleNext} className="px-6 py-2 bg-blue-600 text-white rounded hover:bg-blue-700">Next</button>
          </div>
        </div>
        )}

        {/* Contact Information */}
        {step === 1 && (
        <div className="bg-white p-6 rounded-lg border">
          <h3 className="text-lg font-semibold mb-4">Contact Information</h3>
          <div className="grid md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium mb-1">Owner Email *</label>
              <input
                name="ownerEmail"
                type="email"
                value={formData.ownerEmail}
                onChange={handleChange}
                className={`w-full rounded-md border px-3 py-2 ${errors.ownerEmail ? 'border-red-500' : ''}`}
                required
              />
              {errors.ownerEmail && <p className="text-red-500 text-xs mt-1">{errors.ownerEmail}</p>}
            </div>
            <div>
              <label className="block text-sm font-medium mb-1">Business Email</label>
              <input
                name="businessEmail"
                type="email"
                value={formData.businessEmail}
                onChange={handleChange}
                className="w-full rounded-md border px-3 py-2"
              />
            </div>
            <div>
              <label className="block text-sm font-medium mb-1">Business Contact</label>
              <input
                name="businessContact"
                value={formData.businessContact}
                onChange={handleChange}
                className="w-full rounded-md border px-3 py-2"
                placeholder="+91 9876543210"
              />
            </div>
            <div>
              <label className="block text-sm font-medium mb-1">Registered Contact</label>
              <input
                name="registeredContact"
                value={formData.registeredContact}
                onChange={handleChange}
                className="w-full rounded-md border px-3 py-2"
                placeholder="+91 9876543210"
              />
            </div>
          </div>
          <div className="flex justify-between mt-4">
            <button onClick={handleBack} className="px-6 py-2 bg-gray-100 text-gray-700 rounded hover:bg-gray-200">Back</button>
            <button onClick={handleNext} className="px-6 py-2 bg-blue-600 text-white rounded hover:bg-blue-700">Next</button>
          </div>
        </div>
        )}

        {/* Business Address */}
        {step === 2 && (
        <div className="bg-white p-6 rounded-lg border">
          <h3 className="text-lg font-semibold mb-4">Business Address</h3>
          <div className="grid md:grid-cols-2 gap-4">
            <div className="md:col-span-2">
              <label className="block text-sm font-medium mb-1">Street Address</label>
              <input
                name="businessAddress.street"
                value={formData.businessAddress.street}
                onChange={handleChange}
                className="w-full rounded-md border px-3 py-2"
                placeholder="123 Main Street, Building Name"
              />
            </div>
            <div>
              <label className="block text-sm font-medium mb-1">City</label>
              <input
                name="businessAddress.city"
                value={formData.businessAddress.city}
                onChange={handleChange}
                className="w-full rounded-md border px-3 py-2"
                placeholder="Mumbai"
              />
            </div>
            <div>
              <label className="block text-sm font-medium mb-1">State</label>
              <input
                name="businessAddress.state"
                value={formData.businessAddress.state}
                onChange={handleChange}
                className="w-full rounded-md border px-3 py-2"
                placeholder="Maharashtra"
              />
            </div>
            <div>
              <label className="block text-sm font-medium mb-1">Pincode</label>
              <input
                name="businessAddress.pincode"
                value={formData.businessAddress.pincode}
                onChange={handleChange}
                className="w-full rounded-md border px-3 py-2"
                placeholder="400001"
              />
            </div>
          </div>
          <div className="flex justify-between mt-4">
            <button onClick={handleBack} className="px-6 py-2 bg-gray-100 text-gray-700 rounded hover:bg-gray-200">Back</button>
            <button onClick={handleNext} className="px-6 py-2 bg-blue-600 text-white rounded hover:bg-blue-700">Next</button>
          </div>
        </div>
        )}

        {/* Business Details */}
        {step === 3 && (
        <div className="bg-white p-6 rounded-lg border">
          <h3 className="text-lg font-semibold mb-4">Business Details</h3>
          <div className="space-y-4">
            {/* Category Selection */}
            <div>
              <label className="block text-sm font-medium mb-1">Business Category *</label>
              {loadingCategories ? (
                <div className="w-full rounded-md border px-3 py-2 text-gray-500">Loading categories...</div>
              ) : (
                <select
                  value={formData.categoryId}
                  onChange={handleCategoryChange}
                  className="w-full rounded-md border px-3 py-2"
                >
                  <option value="">Select Category</option>
                  {businessCategories.map(cat => (
                    <option key={cat._id} value={cat._id}>{cat.name}</option>
                  ))}
                </select>
              )}
            </div>

            {/* Subcategory Selection */}
            {formData.categoryId && getSelectedCategory()?.subcategories?.length > 0 && (
              <div>
                <label className="block text-sm font-medium mb-1">Subcategory</label>
                <select
                  value={formData.subcategoryId}
                  onChange={handleSubcategoryChange}
                  className="w-full rounded-md border px-3 py-2"
                >
                  <option value="">Select Subcategory</option>
                  {getSelectedCategory()?.subcategories?.map(sub => (
                    <option key={sub._id} value={sub._id}>{sub.name}</option>
                  ))}
                </select>
              </div>
            )}

            {/* Secondary Subcategory Selection */}
            {formData.subcategoryId && getSelectedSubcategory()?.secondarySubcategories?.length > 0 && (
              <div>
                <label className="block text-sm font-medium mb-1">Secondary Subcategory</label>
                <select
                  value={formData.secondarySubcategoryId}
                  onChange={handleSecondarySubcategoryChange}
                  className="w-full rounded-md border px-3 py-2"
                >
                  <option value="">Select Secondary Subcategory</option>
                  {getSelectedSubcategory()?.secondarySubcategories?.map(sec => (
                    <option key={sec._id} value={sec._id}>{sec.name}</option>
                  ))}
                </select>
              </div>
            )}

            {/* Node Selection (Recursive) */}
            {formData.categoryId && getSelectedCategory()?.nodes && getSelectedCategory().nodes.length > 0 && (
              <div className="border-t pt-4 mt-4">
                {renderNodeDropdowns(getSelectedCategory().nodes)}
              </div>
            )}

            {/* Website Link */}
            <div>
              <label className="block text-sm font-medium mb-1">Website Link</label>
              <input
                name="websiteLink"
                type="url"
                value={formData.websiteLink}
                onChange={handleChange}
                className="w-full rounded-md border px-3 py-2"
                placeholder="https://yourwebsite.com"
              />
            </div>

            {/* GSTIN Information */}
            <div className="grid md:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium mb-1">GSTIN Number</label>
                <input
                  value={gstinNumber}
                  onChange={(e) => setGstinNumber(e.target.value)}
                  className="w-full rounded-md border px-3 py-2"
                  placeholder="12ABCDE1234F1Z5"
                />
              </div>
              <div>
                <label className="block text-sm font-medium mb-1">Upload GSTIN Document</label>
                <input type="file" accept="image/*,.pdf" onChange={(e) => setGstinDocFile(e.target.files?.[0] || null)} />
              </div>
            </div>
          </div>
          <div className="flex justify-between mt-4">
            <button onClick={handleBack} className="px-6 py-2 bg-gray-100 text-gray-700 rounded hover:bg-gray-200">Back</button>
            <button onClick={handleNext} className="px-6 py-2 bg-blue-600 text-white rounded hover:bg-blue-700">Next</button>
          </div>
        </div>
        )}

        {/* Social Links */}
        {step === 4 && (
        <div className="bg-white p-6 rounded-lg border">
          <h3 className="text-lg font-semibold mb-4">Social Media Links (Optional)</h3>
          <div className="grid md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium mb-1">WhatsApp</label>
              <input
                name="socialLinks.whatsapp"
                value={formData.socialLinks.whatsapp}
                onChange={handleChange}
                className="w-full rounded-md border px-3 py-2"
                placeholder="https://wa.me/919876543210"
              />
            </div>
            <div>
              <label className="block text-sm font-medium mb-1">Instagram</label>
              <input
                name="socialLinks.instagram"
                value={formData.socialLinks.instagram}
                onChange={handleChange}
                className="w-full rounded-md border px-3 py-2"
                placeholder="https://instagram.com/yourbusiness"
              />
            </div>
            <div>
              <label className="block text-sm font-medium mb-1">Facebook</label>
              <input
                name="socialLinks.facebook"
                value={formData.socialLinks.facebook}
                onChange={handleChange}
                className="w-full rounded-md border px-3 py-2"
                placeholder="https://facebook.com/yourbusiness"
              />
            </div>
          </div>
          <div className="flex justify-between mt-4">
            <button onClick={handleBack} className="px-6 py-2 bg-gray-100 text-gray-700 rounded hover:bg-gray-200">Back</button>
            <button onClick={handleNext} className="px-6 py-2 bg-blue-600 text-white rounded hover:bg-blue-700">Next</button>
          </div>
        </div>
        )}

        {/* Media */}
        {step === 5 && (
        <div className="bg-white p-6 rounded-lg border">
          <h3 className="text-lg font-semibold mb-4">Media</h3>
          <div className="grid md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium mb-1">Profile Photo</label>
              <input type="file" accept="image/*" onChange={(e) => setProfilePhotoFile(e.target.files?.[0] || null)} />
            </div>
            <div>
              <label className="block text-sm font-medium mb-1">Banner Image</label>
              <input type="file" accept="image/*" onChange={(e) => setBannerFile(e.target.files?.[0] || null)} />
            </div>
          </div>
          <div className="flex justify-between mt-4">
            <button onClick={handleBack} className="px-6 py-2 bg-gray-100 text-gray-700 rounded hover:bg-gray-200">Back</button>
            <button onClick={handleNext} className="px-6 py-2 bg-blue-600 text-white rounded hover:bg-blue-700">Next</button>
          </div>
        </div>
        )}

        {/* Security */}
        {step === 6 && (
        <div className="bg-white p-6 rounded-lg border">
          <h3 className="text-lg font-semibold mb-4">Account Security</h3>
          <div className="grid md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium mb-1">Password *</label>
              <input
                name="password"
                type="password"
                value={formData.password}
                onChange={handleChange}
                className={`w-full rounded-md border px-3 py-2 ${errors.password ? 'border-red-500' : ''}`}
                required
              />
              {errors.password && <p className="text-red-500 text-xs mt-1">{errors.password}</p>}
            </div>
            <div>
              <label className="block text-sm font-medium mb-1">Confirm Password *</label>
              <input
                name="confirmPassword"
                type="password"
                value={formData.confirmPassword}
                onChange={handleChange}
                className={`w-full rounded-md border px-3 py-2 ${errors.confirmPassword ? 'border-red-500' : ''}`}
                required
              />
              {errors.confirmPassword && <p className="text-red-500 text-xs mt-1">{errors.confirmPassword}</p>}
            </div>
          </div>
          <div className="flex justify-between mt-4">
            <button onClick={handleBack} className="px-6 py-2 bg-gray-100 text-gray-700 rounded hover:bg-gray-200">Back</button>
            <button onClick={handleNext} className="px-6 py-2 bg-blue-600 text-white rounded hover:bg-blue-700">Next</button>
          </div>
        </div>
        )}

        {/* Review */}
        {step === 7 && (
        <div className="bg-white p-6 rounded-lg border">
          <h3 className="text-lg font-semibold mb-4">Review & Submit</h3>
          <div className="grid md:grid-cols-2 gap-4 text-sm">
            <div>
              <div className="font-semibold mb-2">Basic</div>
              <div>Owner: {formData.ownerName || '-'}</div>
              <div>Shop: {formData.shopName || '-'}</div>
              <div>About: {formData.aboutBusiness || '-'}</div>
            </div>
            <div>
              <div className="font-semibold mb-2">Contact</div>
              <div>Owner Email: {formData.ownerEmail || '-'}</div>
              <div>Business Email: {formData.businessEmail || '-'}</div>
              <div>Business Contact: {formData.businessContact || '-'}</div>
            </div>
            <div>
              <div className="font-semibold mb-2">Address</div>
              <div>{formData.businessAddress.street || '-'}</div>
              <div>{formData.businessAddress.city || '-'} {formData.businessAddress.state || ''}</div>
              <div>{formData.businessAddress.pincode || '-'}</div>
            </div>
            <div>
              <div className="font-semibold mb-2">Business</div>
              <div>Category: {formData.category || '-'}</div>
              <div>Website: {formData.websiteLink || '-'}</div>
              <div>GSTIN: {gstinNumber || '-'}</div>
            </div>
          </div>
          {errors.submit && <p className="text-red-500 text-sm mt-4">{errors.submit}</p>}
          <div className="flex justify-between mt-4">
            <button onClick={handleBack} className="px-6 py-2 bg-gray-100 text-gray-700 rounded hover:bg-gray-200">Back</button>
            <button type="submit" disabled={loading} className="px-8 py-3 bg-blue-600 text-white rounded-md hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed">
              {loading ? 'Creating Vendor...' : 'Create Vendor'}
            </button>
          </div>
        </div>
        )}
      </form>
    </div>
  )
}

