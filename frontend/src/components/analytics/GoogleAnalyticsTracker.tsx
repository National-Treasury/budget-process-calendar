import { useEffect } from "react";

declare global {
  interface Window {
    dataLayer: unknown[];
    gtag?: (...args: unknown[]) => void;
  }
}

const GA_MEASUREMENT_ID = "G-417FNTQTDT";

interface RouterLocation {
  pathname: string;
  search: string;
  hash: string;
}

interface AnalyticsRouter {
  state: {
    location: RouterLocation;
  };
  subscribe: (listener: (state: { location: RouterLocation }) => void) => () => void;
}

function trackPageView(pathname: string, search: string, hash: string) {
  if (typeof window.gtag !== "function") {
    return;
  }

  const pagePath = `${pathname}${search}${hash}`;
  window.gtag("config", GA_MEASUREMENT_ID, {
    page_path: pagePath,
    page_location: window.location.href,
    page_title: document.title,
  });
}

export default function GoogleAnalyticsTracker({ router }: { router: AnalyticsRouter }) {
  useEffect(() => {
    const currentLocation = router.state.location;
    trackPageView(currentLocation.pathname, currentLocation.search, currentLocation.hash);

    return router.subscribe((state) => {
      trackPageView(state.location.pathname, state.location.search, state.location.hash);
    });
  }, [router]);

  return null;
}
