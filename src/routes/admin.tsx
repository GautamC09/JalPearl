import { createFileRoute } from '@tanstack/react-router';
import "../styles/admin.css";
import { ProtectedRoute } from '../components/auth/ProtectedRoute';
import AdminLayout from '../components/admin/AdminLayout';

export const Route = createFileRoute('/admin')({
  component: () => (
    <ProtectedRoute requireAdmin>
      <AdminLayout />
    </ProtectedRoute>
  ),
});
