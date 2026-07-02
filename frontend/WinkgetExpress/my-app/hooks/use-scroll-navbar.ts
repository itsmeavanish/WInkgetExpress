import { useEffect, useRef } from "react";
import { useNavbar } from "@/context/NavbarContext";

export function useScrollNavbar() {
  const { setNavbarVisible } = useNavbar();
  const lastScrollY = useRef(0);
  const timeoutRef = useRef<any>(null);

  const handleScroll = (event?: any) => {
    if (event?.nativeEvent) {
      const currentScrollY = event.nativeEvent.contentOffset.y;
      const isScrollingDown = currentScrollY > lastScrollY.current && currentScrollY > 20;
      const isScrollingUp = currentScrollY < lastScrollY.current;

      // Hide navbar when scrolling down, show when scrolling up
      if (isScrollingDown) {
        setNavbarVisible(false);
      } else if (isScrollingUp || currentScrollY < 10) {
        setNavbarVisible(true);
      }

      lastScrollY.current = currentScrollY;

      // Clear any existing timeout
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current);
      }

      // Show navbar after 1.5 seconds of no scrolling
      timeoutRef.current = setTimeout(() => {
        setNavbarVisible(true);
      }, 1500);
    }
  };

  const showNavbar = () => {
    setNavbarVisible(true);
  };

  useEffect(() => {
    // Show navbar on mount
    setNavbarVisible(true);

    return () => {
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current);
      }
      // Show navbar on unmount
      setNavbarVisible(true);
    };
  }, [setNavbarVisible]);

  return { handleScroll, showNavbar };
}
