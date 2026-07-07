import { Navigate, createBrowserRouter } from "react-router-dom";
import ProtectedRoute from "./ProtectedRoute";
import PasswordChangeGate from "./PasswordChangeGate";
import SuperAdminRoute from "./SuperAdminRoute";
import LoginPage from "../pages/auth/LoginPage";
import RegisterPage from "../pages/auth/RegisterPage";
import ChangePasswordPage from "../pages/auth/ChangePasswordPage";
import ForgotPasswordPage from "../pages/auth/ForgotPasswordPage";
import VerifyEmailPage from "../pages/auth/VerifyEmailPage";
import EventsPage from "../pages/events/EventsPage";
import UnallocatedEventsPage from "../pages/events/UnallocatedEventsPage";
import BulkUploadPage from "../pages/events/BulkUploadPage";
import FinancialYearsPage from "../pages/financial-years/FinancialYearsPage";
import HolidaysPage from "../pages/holidays/HolidaysPage";
import ProcessOwnersPage from "../pages/process-owners/ProcessOwnersPage";
import ProcessTypesPage from "../pages/process-types/ProcessTypesPage";
import CalendarPage from "../pages/calendar/CalendarPage";
import WebhooksPage from "../pages/settings/WebhooksPage";
import IntegrationsPage from "../pages/settings/IntegrationsPage";
import DuplicationPage from "../pages/duplication/DuplicationPage";
import NotificationsPage from "../pages/notifications/NotificationsPage";
import UsersPage from "../pages/users/UsersPage";
import HelpPage from "../pages/help/HelpPage";
import DashboardPage from "../pages/dashboard/DashboardPage";
import ExportsPage from "../pages/reports/ExportsPage";
import { getAccessToken } from "../lib/auth";

function PublicDashboardRoute() {
  return getAccessToken() ? <Navigate to="/calendar" replace /> : <DashboardPage />;
}

export const router = createBrowserRouter([
  {
    path: "/login",
    element: <LoginPage />,
  },
  {
    path: "/forgot-password",
    element: <ForgotPasswordPage />,
  },
  {
    path: "/register",
    element: <RegisterPage />,
  },
  {
    path: "/verify-email",
    element: <VerifyEmailPage />,
  },
  {
    path: "/",
    element: <PublicDashboardRoute />,
  },
  {
    path: "/dashboard",
    element: <PublicDashboardRoute />,
  },
  {
    path: "/calendar",
    element: (
      <PasswordChangeGate>
        <CalendarPage />
      </PasswordChangeGate>
    ),
  },
  {
    path: "/calendar/monthly",
    element: <Navigate to="/calendar?view=monthly" replace />,
  },
  {
    path: "/calendar/annual",
    element: <Navigate to="/calendar?view=annual" replace />,
  },
  {
    path: "/settings/integrations",
    element: (
      <PasswordChangeGate>
        <IntegrationsPage />
      </PasswordChangeGate>
    ),
  },
  {
    element: <ProtectedRoute />,
    children: [
      { path: "/change-password", element: <ChangePasswordPage /> },
      {
        path: "/financial-years",
        element: (
          <SuperAdminRoute>
            <FinancialYearsPage />
          </SuperAdminRoute>
        ),
      },
      {
        path: "/financial-years/duplicate",
        element: (
          <SuperAdminRoute>
            <DuplicationPage />
          </SuperAdminRoute>
        ),
      },
      {
        path: "/process-types",
        element: <ProcessTypesPage />,
      },
      {
        path: "/process-owners",
        element: (
          <SuperAdminRoute>
            <ProcessOwnersPage />
          </SuperAdminRoute>
        ),
      },
      {
        path: "/holidays",
        element: (
          <SuperAdminRoute>
            <HolidaysPage />
          </SuperAdminRoute>
        ),
      },
      { path: "/events", element: <EventsPage /> },
      { path: "/events/unallocated", element: <UnallocatedEventsPage /> },
      {
        path: "/events/bulk-upload",
        element: <BulkUploadPage />,
      },
      { path: "/exports", element: <ExportsPage /> },
      { path: "/users", element: <UsersPage /> },
      { path: "/help", element: <HelpPage /> },
      { path: "/notifications", element: <NotificationsPage /> },
      {
        path: "/settings/webhooks",
        element: (
          <SuperAdminRoute>
            <WebhooksPage />
          </SuperAdminRoute>
        ),
      },
      { path: "*", element: <Navigate to="/" replace /> },
    ],
  },
]);
