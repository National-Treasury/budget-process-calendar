import { RouterProvider } from "react-router-dom";
import { Providers } from "./app/providers";
import GoogleAnalyticsTracker from "./components/analytics/GoogleAnalyticsTracker";
import { router } from "./routes";

export default function App() {
  return (
    <Providers>
      <GoogleAnalyticsTracker router={router} />
      <RouterProvider router={router} />
    </Providers>
  );
}
