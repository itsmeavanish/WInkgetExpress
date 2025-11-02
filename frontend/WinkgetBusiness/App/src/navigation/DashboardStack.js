import React from 'react';
import { createStackNavigator } from '@react-navigation/stack';

// Import screens
import DashboardScreen from '../screens/dashboard/DashboardScreen';
import CategoryPage from '../screens/dashboard/CategoryPage';
import CategoryBusinessListScreen from '../screens/dashboard/CategoryBusinessListScreen';
import VendorStoreScreen from '../screens/dashboard/VendorStoreScreen';
import MyBusinessScreen from '../screens/business/MyBusinessScreen';
import MyStoreScreen from '../screens/store/MyStoreScreen';
import ProductDetailScreen from '../screens/store/ProductDetailScreen';
import OrderPage from '../screens/store/OrderPage';
import AddressScreen from '../screens/store/AddressScreen';
import OrderSummary from '../screens/store/OrderSummary';
import PaymentPage from '../screens/store/PaymentPage';
import ProfileScreen from '../screens/profile/ProfileScreen';
import EditProfileScreen from '../screens/profile/EditProfileScreen';
import MyOrdersScreen from '../screens/profile/MyOrdersScreen';
import WishlistScreen from '../screens/profile/WishlistScreen';
import HelpScreen from '../screens/profile/HelpScreen';
import SafetyScreen from '../screens/profile/SafetyScreen';

const Stack = createStackNavigator();

const DashboardStack = () => {
  return (
    <Stack.Navigator
      screenOptions={{
        headerShown: false,
      }}
    >
      <Stack.Screen name="DashboardMain" component={DashboardScreen} />
      <Stack.Screen name="CategoryPage" component={CategoryPage} />
      <Stack.Screen name="CategoryBusinessList" component={CategoryBusinessListScreen} />
      <Stack.Screen name="VendorStore" component={VendorStoreScreen} />
      <Stack.Screen name="MyBusiness" component={MyBusinessScreen} />
      <Stack.Screen name="MyStore" component={MyStoreScreen} />
      <Stack.Screen name="ProductDetail" component={ProductDetailScreen} />
      <Stack.Screen name="Order" component={OrderPage} />
      <Stack.Screen name="Address" component={AddressScreen} />
      <Stack.Screen name="OrderSummary" component={OrderSummary} />
      <Stack.Screen name="Payment" component={PaymentPage} />
      <Stack.Screen name="Profile" component={ProfileScreen} />
      <Stack.Screen name="EditProfile" component={EditProfileScreen} />
      <Stack.Screen name="MyOrders" component={MyOrdersScreen} />
      <Stack.Screen name="Wishlist" component={WishlistScreen} />
      <Stack.Screen name="Help" component={HelpScreen} />
      <Stack.Screen name="Safety" component={SafetyScreen} />
    </Stack.Navigator>
  );
};

export default DashboardStack;
