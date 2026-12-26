import { lazy, Suspense } from 'react';
import { BrowserRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { useAuth } from './context/AuthContext';
import Sidebar from './components/Sidebar';
import Dashboard from './pages/Dashboard';
import Login from './pages/Login';
import Analytics from './pages/Analytics';
import EmployeeDashboard from './components/EmployeeDashboard';
import Expenses from './pages/Expenses';
import Settings from './pages/Settings';
import Jobs from './pages/Jobs';
import JobDetails from './pages/JobDetails';
import Leads from './pages/Leads';
import LeadDetails from './pages/LeadDetails';
import Offers from './pages/Offers'; 
import OfferDetails from './pages/OfferDetails';
import Invoices from './components/Invoices';
import UsersPage from './pages/UsersPage';
import Earnings from './pages/Earnings';
import ContentManager from './pages/ContentManager';
import TestimonialManager from './pages/Testimonials';
import Marketing from './pages/Marketing';
import Estimates from './pages/Estimates';
import EstimateDetails from './pages/EstimateDetails';
import Blog from './pages/Blog';

// Loaded on demand: the text editor is large and only super admins use it.
const BlogPostForm = lazy(() => import('./pages/BlogPostForm'));

const ProtectedRoute = ({ children, allowedRoles = [] }) => {
  const { isAuthenticated, user, loading } = useAuth();
  if (loading) return null; 
  if (!isAuthenticated) return <Navigate to="/login" replace />;
  if (allowedRoles.length > 0 && !allowedRoles.includes(user?.role)) {
    return <Navigate to="/dashboard" replace />;
  }
  return children;
};

function AppContent() {
  const { isAuthenticated, user, loading } = useAuth();
  const location = useLocation();

  if (loading) return null;

  const isPublicPage = location.pathname === '/login' || location.pathname === '/quote';

  return (
    <div className="flex min-h-screen bg-gray-50 overflow-x-hidden w-full max-w-full relative">
      {isAuthenticated && !isPublicPage && <Sidebar />}
      
      <main className={`
        flex-1 min-w-0 w-full max-w-full overflow-x-hidden transition-all duration-300
        ${isAuthenticated && !isPublicPage ? 'lg:ml-64 pt-16 lg:pt-0 p-3 sm:p-6 lg:p-8' : ''}
      `}>
        <div className="w-full max-w-full box-border overflow-x-hidden">
          <Routes>
            <Route path="/" element={
              isAuthenticated 
                ? <Navigate to="/dashboard" replace /> 
                : <Navigate to="/login" replace />
            } />

            <Route path="/login" element={
              !isAuthenticated 
                ? <Login /> 
                : <Navigate to="/dashboard" replace />
            } />
            
            <Route path="/quote" element={<div>Quote Page Content</div>} /> 

            <Route path="/dashboard" element={
              <ProtectedRoute>
                {user?.role === 'super_admin' ? <Dashboard /> : <EmployeeDashboard />}
              </ProtectedRoute>
            } />

            {/* ADMIN ONLY ROUTES */}
            <Route path="/users" element={<ProtectedRoute allowedRoles={['super_admin']}><UsersPage /></ProtectedRoute>} /> 
            <Route path="/analytics" element={<ProtectedRoute allowedRoles={['super_admin']}><Analytics /></ProtectedRoute>} />
            <Route path="/leads" element={<ProtectedRoute allowedRoles={['super_admin']}><Leads /></ProtectedRoute>} />
            <Route path="/leads/:id" element={<ProtectedRoute allowedRoles={['super_admin']}><LeadDetails /></ProtectedRoute>} />
            <Route path="/offers" element={<ProtectedRoute allowedRoles={['super_admin']}><Offers /></ProtectedRoute>} />
            <Route path="/offers/:id" element={<ProtectedRoute allowedRoles={['super_admin']}><OfferDetails /></ProtectedRoute>} />
            <Route path="/invoices" element={<ProtectedRoute allowedRoles={['super_admin']}><Invoices /></ProtectedRoute>} />
            <Route path="/settings" element={<ProtectedRoute allowedRoles={['super_admin']}><Settings /></ProtectedRoute>} />
            <Route path="/content-manager" element={<ProtectedRoute allowedRoles={['super_admin']}><ContentManager /></ProtectedRoute>} />
            <Route path="/testimonials" element={<ProtectedRoute allowedRoles={['super_admin']}><TestimonialManager /></ProtectedRoute>} />
            <Route path="/expenses" element={<ProtectedRoute allowedRoles={['super_admin']}><Expenses /></ProtectedRoute>} />
            <Route path="/marketing" element={<ProtectedRoute allowedRoles={['super_admin']}><Marketing /></ProtectedRoute>} />
            <Route path="/blog" element={<ProtectedRoute allowedRoles={['super_admin']}><Blog /></ProtectedRoute>} />
            <Route path="/blog/:id" element={<ProtectedRoute allowedRoles={['super_admin']}><Suspense fallback={null}><BlogPostForm /></Suspense></ProtectedRoute>} />

            {/* SHARED PROTECTED ROUTES */}
            <Route path="/estimates" element={<ProtectedRoute><Estimates /></ProtectedRoute>} />
            <Route path="/estimates/:id" element={<ProtectedRoute><EstimateDetails /></ProtectedRoute>} />
            <Route path="/earnings" element={<ProtectedRoute><Earnings /></ProtectedRoute>} />
            <Route path="/jobs" element={<ProtectedRoute><Jobs /></ProtectedRoute>} />
            <Route path="/jobs/:id" element={<ProtectedRoute><JobDetails /></ProtectedRoute>} />
            <Route path="/jobs/:id/expenses" element={<ProtectedRoute><Expenses /></ProtectedRoute>} />
            
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </div>
      </main>
    </div>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <AppContent />
    </BrowserRouter>
  );
}
