import { useEffect, useRef } from "react";
import { useNavbar } from "@/context/NavbarContext";

export function useScrollNavbar() {
  const { setNavbarVisible, isLocked } = useNavbar();
  const lastScrollY = useRef(0);
  const timeoutRef = useRef<any>(null);
  const isLockedRef = useRef(isLocked);
  isLockedRef.current = isLocked;

  const handleScroll = (event?: any) => {
    if (isLockedRef.current) return;
    if (event?.nativeEvent) {
      const currentScrollY = event.nativeEvent.contentOffset.y;
      const isScrollingDown = currentScrollY > lastScrollY.current && currentScrollY > 20;
      const isScrollingUp = currentScrollY < lastScrollY.current;

      if (isScrollingDown) {
        setNavbarVisible(false);
      } else if (isScrollingUp || currentScrollY < 10) {
        setNavbarVisible(true);
      }

      lastScrollY.current = currentScrollY;

      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current);
      }

      timeoutRef.current = setTimeout(() => {
        if (!isLockedRef.current) {
          setNavbarVisible(true);
        }
      }, 2000);
    }
  };

  const showNavbar = () => {
    if (!isLockedRef.current) {
      setNavbarVisible(true);
    }
  };

  useEffect(() => {
    if (!isLocked) {
      setNavbarVisible(true);
    }

    return () => {
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current);
      }
    };
  }, [setNavbarVisible, isLocked]);

  return { handleScroll, showNavbar };
}
