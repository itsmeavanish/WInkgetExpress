import { useEffect, useRef } from "react";
import { useNavbar } from "@/context/NavbarContext";

export function useScrollNavbar() {
  const { setNavbarVisible } = useNavbar();
  const timeoutRef = useRef<any>(null);

  const showNavbarTemp = () => {
    setNavbarVisible(true);
    if (timeoutRef.current) {
      clearTimeout(timeoutRef.current);
    }
    timeoutRef.current = setTimeout(() => {
      setNavbarVisible(false);
    }, 2000); // Hide after 2 seconds of inactivity
  };

  const handleScroll = () => {
    showNavbarTemp();
  };

  useEffect(() => {
    // Initially show the navbar on mount
    showNavbarTemp();

    return () => {
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current);
      }
      // Ensure the navbar is visible on screen unmount so other tabs show it initially
      setNavbarVisible(true);
    };
  }, []);

  return { handleScroll, showNavbar: showNavbarTemp };
}
