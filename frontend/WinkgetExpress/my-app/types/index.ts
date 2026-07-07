// Trip types
export interface Location {
  lat: number;
  lng: number;
  address?: string;
}

export interface Trip {
  id: string;
  _id?: string;
  type: 'parcel' | 'transport' | 'packers';
  status: 'pending' | 'accepted' | 'in_transit' | 'in_progress' | 'completed' | 'cancelled';
  pickup: Location;
  drop: Location;
  fare?: number;
  fareEstimate?: number;
  distance?: number;
  vehicleType?: string;
  vehicleSubtype?: string;
  captainRef?: string;
  userRef?: string;
  pickupOtp?: string;
  dropOtp?: string;
  createdAt?: string;
  updatedAt?: string;
}

// Captain types
export interface Captain {
  id: string;
  _id?: string;
  name: string;
  email?: string;
  phone: string;
  vehicleType?: string;
  vehicleSubtype?: string;
  vehicleNumber?: string;
  licenseNumber?: string;
  isActive?: boolean;
  isApproved?: boolean;
  rating?: number;
  totalTrips?: number;
  totalEarnings?: number;
  todayTrips?: number;
  todayEarnings?: number;
  token?: string;
  pushToken?: string;
  location?: {
    type: string;
    coordinates: [number, number];
  };
}

// Socket event types
export interface SocketEvents {
  'new-trip': Trip;
  'trip:assigned': Trip;
  'trip:cancelled': { tripId: string };
  'trip:updated': Partial<Trip> & { id: string };
  'stats:updated': { todayTrips: number; todayEarnings: number };
}

// API Response types
export interface ApiResponse<T = any> {
  success: boolean;
  message?: string;
  data?: T;
}

// Earnings types
export interface EarningsData {
  todayEarnings: number;
  weeklyEarnings: number;
  monthlyEarnings: number;
  totalEarnings: number;
  todayTrips: number;
}

// Wallet types
export interface WalletData {
  balance: number;
  transfersLeft: number;
}
