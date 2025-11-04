import React, { createContext, useContext, useState, useEffect } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";

const CityContext = createContext();

const CITIES = [
  "All",
  "Lucknow",
  "Gorakhpur",
  "Varanasi",
  "Kanpur",
  "Deoria",
  "Prayagraj",
  "Ludhiyana",
  "Chandigarh",
];

export const CityProvider = ({ children }) => {
  const [selectedCity, setSelectedCity] = useState(null);

  useEffect(() => {
    loadSelectedCity();
  }, []);

  const loadSelectedCity = async () => {
    try {
      const savedCity = await AsyncStorage.getItem("selectedCity");
      if (savedCity) {
        setSelectedCity(savedCity);
      }
    } catch (error) {
      console.error("Error loading selected city:", error);
    }
  };

  const selectCity = async (city) => {
    try {
      setSelectedCity(city);
      await AsyncStorage.setItem("selectedCity", city);
    } catch (error) {
      console.error("Error saving selected city:", error);
    }
  };

  const value = {
    selectedCity,
    selectCity,
    cities: CITIES,
  };

  return <CityContext.Provider value={value}>{children}</CityContext.Provider>;
};

export const useCity = () => {
  const context = useContext(CityContext);
  if (!context) {
    throw new Error("useCity must be used within a CityProvider");
  }
  return context;
};
