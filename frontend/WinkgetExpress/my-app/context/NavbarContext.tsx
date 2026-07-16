import React, { createContext, useContext, useState, useCallback, useRef } from 'react';

interface NavbarContextType {
  isVisible: boolean;
  setNavbarVisible: (visible: boolean) => void;
  lockHidden: () => void;
  unlock: () => void;
  isLocked: boolean;
}

const NavbarContext = createContext<NavbarContextType | undefined>(undefined);

export function NavbarProvider({ children }: { children: React.ReactNode }) {
  const [isVisible, setIsVisible] = useState(true);
  const lockedRef = useRef(false);
  const [isLocked, setIsLocked] = useState(false);

  const setNavbarVisible = useCallback((visible: boolean) => {
    if (lockedRef.current && visible) return;
    setIsVisible(visible);
  }, []);

  const lockHidden = useCallback(() => {
    lockedRef.current = true;
    setIsLocked(true);
    setIsVisible(false);
  }, []);

  const unlock = useCallback(() => {
    lockedRef.current = false;
    setIsLocked(false);
    setIsVisible(true);
  }, []);

  return (
    <NavbarContext.Provider value={{ isVisible, setNavbarVisible, lockHidden, unlock, isLocked }}>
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


