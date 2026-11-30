import React, { useState, useMemo } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { ThemeProvider, CssBaseline } from '@mui/material';
import { Provider } from 'react-redux';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { store } from './app/store';
import { getTheme } from './theme/theme';
import AdminLayout from './layouts/AdminLayout';
import LoginPage from './pages/auth/LoginPage';
import DashboardPage from './pages/dashboard/DashboardPage';
import OrdersPage from './pages/orders/OrdersPage';
import CustomersPage from './pages/customers/CustomersPage';
import EmployeesPage from './pages/employees/EmployeesPage';
import ServicesPage from './pages/services/ServicesPage';
import PricingPage from './pages/pricing/PricingPage';
import PickupsPage from './pages/pickups/PickupsPage';
import DeliveriesPage from './pages/deliveries/DeliveriesPage';
import PaymentsPage from './pages/payments/PaymentsPage';
import ReportsPage from './pages/reports/ReportsPage';
import SettingsPage from './pages/settings/SettingsPage';
import LaundryShopsPage from './pages/laundry-shops/LaundryShopsPage';
import CouponsPage from './pages/coupons/CouponsPage';
import DeliveryBoyPage from './pages/delivery-boy/DeliveryBoyPage';
import BannersPage from './pages/banners/BannersPage';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 2,
      retryDelay: 1500,
      staleTime: 0,
      placeholderData: (previousData: unknown) => previousData, // Keep existing data visible during 5s background auto-refreshes
      refetchInterval: 5_000,              // Auto-refresh every 5s across all admin & delivery tabs
      refetchIntervalInBackground: true,   // Keep auto-refresh active
      refetchOnWindowFocus: 'always',      // Immediately refresh when switching tabs / windows
    },
  },
});

// Guard: redirect to login if no token present
function RequireAuth({ children }: { children: React.ReactNode }) {
  const token = localStorage.getItem('accessToken');
  if (!token) return <Navigate to="/login" replace />;
  return <>{children}</>;
}

// Guard: redirect DeliveryBoy to their own portal; block them from admin routes
function RequireAdmin({ children }: { children: React.ReactNode }) {
  try {
    const user = JSON.parse(localStorage.getItem('user') || 'null');
    if (user?.role === 'DeliveryBoy') return <Navigate to="/delivery-portal" replace />;
  } catch {
    // ignore parse error
  }
  return <>{children}</>;
}

// Guard: only allow DeliveryBoy; redirect others to admin dashboard
function RequireDeliveryBoy({ children }: { children: React.ReactNode }) {
  try {
    const user = JSON.parse(localStorage.getItem('user') || 'null');
    if (user?.role !== 'DeliveryBoy') return <Navigate to="/dashboard" replace />;
  } catch {
    return <Navigate to="/dashboard" replace />;
  }
  return <>{children}</>;
}

function AppContent() {
  const [isDark, setIsDark] = useState(() => {
    return localStorage.getItem('themeMode') !== 'light';
  });

  const theme = useMemo(() => getTheme(isDark ? 'dark' : 'light'), [isDark]);

  const toggleTheme = () => {
    setIsDark((d) => {
      localStorage.setItem('themeMode', d ? 'light' : 'dark');
      return !d;
    });
  };

  return (
    <ThemeProvider theme={theme}>
      <CssBaseline />
      <BrowserRouter basename="/admin">
        <Routes>
          {/* Public */}
          <Route path="/login" element={<LoginPage />} />

          {/* Delivery Boy Portal — completely separate experience */}
          <Route
            path="/delivery-portal"
            element={
              <RequireAuth>
                <RequireDeliveryBoy>
                  <DeliveryBoyPage />
                </RequireDeliveryBoy>
              </RequireAuth>
            }
          />

          {/* Admin Panel — blocked for DeliveryBoy role */}
          <Route
            element={
              <RequireAuth>
                <RequireAdmin>
                  <AdminLayout onToggleTheme={toggleTheme} isDark={isDark} />
                </RequireAdmin>
              </RequireAuth>
            }
          >
            <Route path="/" element={<Navigate to="/dashboard" replace />} />
            <Route path="/dashboard" element={<DashboardPage />} />
            <Route path="/orders" element={<OrdersPage />} />
            <Route path="/customers" element={<CustomersPage />} />
            <Route path="/employees" element={<EmployeesPage />} />
            <Route path="/services" element={<ServicesPage />} />
            <Route path="/pricing" element={<PricingPage />} />
            <Route path="/pickups" element={<PickupsPage />} />
            <Route path="/deliveries" element={<DeliveriesPage />} />
            <Route path="/payments" element={<PaymentsPage />} />
            <Route path="/reports" element={<ReportsPage />} />
            <Route path="/settings" element={<SettingsPage />} />
            <Route path="/laundry-shops" element={<LaundryShopsPage />} />
            <Route path="/coupons" element={<CouponsPage />} />
            <Route path="/banners" element={<BannersPage />} />
          </Route>

          {/* Catch-all */}
          <Route path="*" element={<Navigate to="/dashboard" replace />} />
        </Routes>
      </BrowserRouter>
    </ThemeProvider>
  );
}

function App() {
  return (
    <Provider store={store}>
      <QueryClientProvider client={queryClient}>
        <AppContent />
      </QueryClientProvider>
    </Provider>
  );
}

export default App;
