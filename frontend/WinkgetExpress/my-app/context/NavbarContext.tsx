import React, { createContext, useContext, useState, useCallback } from 'react';

interface NavbarContextType {
  isVisible: boolean;
  setNavbarVisible: (visible: boolean) => void;
}

const NavbarContext = createContext<NavbarContextType | undefined>(undefined);

export function NavbarProvider({ children }: { children: React.ReactNode }) {
  const [isVisible, setIsVisible] = useState(true);

  const setNavbarVisible = useCallback((visible: boolean) => {
    setIsVisible(visible);
  }, []);

  return (
    <NavbarContext.Provider value={{ isVisible, setNavbarVisible }}>
      {children}
    </NavbarContext.Provider>
  );
}

export function useNavbar() {
  const context = useContext(NavbarContext);
  if (!context) {
    throw new Error('useNavbar must be used within NavbarProvider');
  }
  return context;
}


