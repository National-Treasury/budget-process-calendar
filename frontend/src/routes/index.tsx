import { Navigate, createBrowserRouter } from "react-router-dom";
import ProtectedRoute from "./ProtectedRoute";
import PasswordChangeGate from "./PasswordChangeGate";
import SuperAdminRoute from "./SuperAdminRoute";
import LoginPage from "../pages/auth/LoginPage";
import ChangePasswordPage from "../pages/auth/ChangePasswordPage";
import ForgotPasswordPage from "../pages/auth/ForgotPasswordPage";
import DashboardPage from "../pages/dashboard/DashboardPage";
import EventsPage from "../pages/events/EventsPage";
import UnallocatedEventsPage from "../pages/events/UnallocatedEventsPage";
import BulkUploadPage from "../pages/events/BulkUploadPage";
import FinancialYearsPage from "../pages/financial-years/FinancialYearsPage";
import HolidaysPage from "../pages/holidays/HolidaysPage";
import ProcessOwnersPage from "../pages/process-owners/ProcessOwnersPage";
import ProcessTypesPage from "../pages/process-types/ProcessTypesPage";
import CalendarPage from "../pages/calendar/CalendarPage";
import NotificationPreferencesPage from "../pages/settings/NotificationPreferencesPage";
import WebhooksPage from "../pages/settings/WebhooksPage";
import IntegrationsPage from "../pages/settings/IntegrationsPage";
import DuplicationPage from "../pages/duplication/DuplicationPage";
import NotificationsPage from "../pages/notifications/NotificationsPage";
import UsersPage from "../pages/users/UsersPage";
import HelpPage from "../pages/help/HelpPage";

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
    path: "/",
    element: (
      <PasswordChangeGate>
        <DashboardPage />
      </PasswordChangeGate>
    ),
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
      { path: "/dashboard", element: <Navigate to="/" replace /> },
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
      { path: "/users", element: <UsersPage /> },
      { path: "/help", element: <HelpPage /> },
      {
        path: "/notifications",
        element: (
          <SuperAdminRoute>
            <NotificationsPage />
          </SuperAdminRoute>
        ),
      },
      {
        path: "/settings/notifications",
        element: (
          <SuperAdminRoute>
            <NotificationPreferencesPage />
          </SuperAdminRoute>
        ),
      },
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
