import React, { memo, Suspense } from 'react';
import { Outlet } from 'react-router-dom';
import AdminSidebar from './AdminSidebar';
import PageLoader from '../ui/PageLoader';
import Shell from '../kit/Shell';

const AdminLayout = memo(function AdminLayout() {
  return (
    <Shell title="Admin console" renderNav={(close) => <AdminSidebar onClose={close} />}>
      <Suspense fallback={<PageLoader message="Loading module..." />}>
        <Outlet />
      </Suspense>
    </Shell>
  );
});

export default AdminLayout;
