'use client';

import { Toaster } from 'sonner';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useAuthStore, initializeAuth } from '@/stores/authStore';
import Login from '@/pages/Login';
import Register from '@/pages/Register';
import DashboardLayout from '@/layouts/DashboardLayout';
import Dashboard from '@/pages/Dashboard';
import { useEffect, useState } from 'react';
import { useRouter, usePathname } from 'next/navigation';

const queryClient = new QueryClient();

function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const { user } = useAuthStore();
  const router = useRouter();
  
  useEffect(() => {
    if (!user) {
      router.push('/login');
    }
  }, [user, router]);
  
  if (!user) {
    return null; // or loading spinner
  }
  
  return <>{children}</>;
}

export default function ClientApp({ 
  initialPath 
}: { 
  initialPath: string 
}) {
  const [currentPath, setCurrentPath] = useState(initialPath);
  const { user } = useAuthStore();
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    initializeAuth();
  }, []);

  useEffect(() => {
    if (pathname) {
      setCurrentPath(pathname);
    }
  }, [pathname]);

  // Handle redirects in useEffect to avoid rendering issues
  useEffect(() => {
    if (currentPath === '/') {
      if (user) {
        router.push('/dashboard');
      } else {
        router.push('/login');
      }
    }
  }, [currentPath, user, router]);

  // Handle routing based on current path
  const renderContent = () => {
    if (currentPath === '/login') {
      return <Login />;
    }
    
    if (currentPath === '/register') {
      return <Register />;
    }
    
    if (currentPath.startsWith('/dashboard')) {
      return (
        <ProtectedRoute>
          <DashboardLayout>
            <Dashboard />
          </DashboardLayout>
        </ProtectedRoute>
      );
    }
    
    // Default redirect to dashboard or login (handled in useEffect)
    if (currentPath === '/') {
      return null; // Return null while redirecting
    }
    
    // 404 - redirect to dashboard or login (handled in useEffect)
    return null;
  };

  return (
    <QueryClientProvider client={queryClient}>
      {renderContent()}
      <Toaster position="top-right" />
    </QueryClientProvider>
  );
}