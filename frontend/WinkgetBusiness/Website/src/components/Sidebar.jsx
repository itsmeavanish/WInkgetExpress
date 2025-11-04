import React from "react";
import { NavLink } from "react-router-dom";
import { useApp } from "../context/AppContext.jsx";
import {
  HomeIcon,
  BoxIcon,
  ClipboardIcon,
  BellIcon,
  UserIcon,
  UsersIcon,
  LayersIcon,
  PhoneIcon,
  CreditCardIcon,
  UserPlusIcon,
  PackagePlusIcon,
  NewspaperIcon,
} from "lucide-react";

const navLinkClasses = ({ isActive }) =>
  `flex items-center gap-3 px-3 py-2 rounded-md text-sm font-medium hover:bg-blue-50 hover:text-primary-700 ${
    isActive ? "bg-blue-100 text-primary-700" : "text-gray-700"
  }`;

export default function Sidebar() {
  const { state } = useApp();
  const { vendor } = state.auth;
  const isAdmin = vendor?.role === "admin";

  const dashboardPath = isAdmin ? "/admin/dashboard" : "/vendor/dashboard";

  // Admin navigation items
  const adminNavItems = [
    { to: "/admin/dashboard", label: "Dashboard", icon: HomeIcon },
    { to: "/admin/vendors", label: "Manage Vendors", icon: UsersIcon },
    { to: "/admin/add-vendors", label: "Add Vendors", icon: UserPlusIcon },
    { to: "/admin/add-product", label: "Add Product", icon: PackagePlusIcon },
    { to: "/admin/categories", label: "Categories", icon: LayersIcon },
    { to: "/admin/contact", label: "Contact Express", icon: PhoneIcon },
  ];

  // Vendor navigation items
  const vendorNavItems = [
    { to: "/vendor/dashboard", label: "Dashboard", icon: HomeIcon },
    { to: "/products", label: "Products", icon: BoxIcon },
    { to: "/inventory", label: "Inventory", icon: ClipboardIcon },
    { to: "/orders", label: "Orders", icon: ClipboardIcon },
    { to: "/billing", label: "Billing", icon: CreditCardIcon },
    { to: "/notifications", label: "Notifications", icon: BellIcon },
    { to: "/profile", label: "Profile", icon: UserIcon },
    { to: "/vendor/posts", label: "Business Posts", icon: NewspaperIcon },
  ];

  const navItems = isAdmin ? adminNavItems : vendorNavItems;

  return (
    <aside className="hidden md:flex md:flex-col w-64 border-r bg-white">
      <div className="p-4 border-b">
        <div className="flex items-center gap-3 ml-6">
          <div>
            <p className="text-sm font-semibold">
              {vendor?.shopName ||
                vendor?.name ||
                (isAdmin ? "Admin" : "Vendor")}
            </p>
            <p className="text-xs text-gray-500">
              {vendor?.ownerEmail || vendor?.email || "example@email.com"}
            </p>
            {isAdmin && (
              <span className="inline-block px-2 py-0.5 text-xs bg-purple-100 text-purple-700 rounded-full mt-1">
                Admin
              </span>
            )}
          </div>
        </div>
      </div>
      <nav className="flex-1 p-3 space-y-1">
        {navItems.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink key={item.to} to={item.to} className={navLinkClasses}>
              <Icon className="w-5 h-5 text-gray-500" />
              {item.label}
            </NavLink>
          );
        })}
      </nav>
      <div className="p-3 text-xs text-gray-400">
        {isAdmin ? "Admin Panel" : "Vendor Management"}
      </div>
    </aside>
  );
}
