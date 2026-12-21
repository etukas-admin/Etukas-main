import React from "react";
import ReactDOM from "react-dom/client";
import { QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter } from "react-router-dom";
import App from "./App";
import { BrandLoader } from "./components/common/BrandLoader";
import { ErrorBoundary } from "./components/common/ErrorBoundary";
import { queryClient } from "./lib/queryClient";
import { initDeviceCompatibility } from "./lib/device";
import { initPartnerPwaListeners } from "./lib/partnerPwa";
import "./styles.css";

initDeviceCompatibility();
initPartnerPwaListeners();

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <ErrorBoundary>
          <App />
        </ErrorBoundary>
        <BrandLoader />
      </BrowserRouter>
    </QueryClientProvider>
  </React.StrictMode>
);
