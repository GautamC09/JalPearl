import { createFileRoute } from '@tanstack/react-router';
import { Card, CardContent, CardHeader, CardTitle } from '../../components/ui/card';

export const Route = createFileRoute('/admin/')({
  component: AdminDashboard,
});

function AdminDashboard() {
  return (
    <div className="space-y-6">
      <h1 className="text-3xl font-bold tracking-tight">Dashboard</h1>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium">Total Products</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">Manage Products</div>
            <p className="text-xs text-muted-foreground mt-1">Add or edit storefront items</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium">Care Guides</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">Manage Guides</div>
            <p className="text-xs text-muted-foreground mt-1">Write new blog posts</p>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
