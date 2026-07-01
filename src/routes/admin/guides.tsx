import { createFileRoute } from '@tanstack/react-router';

export const Route = createFileRoute('/admin/guides')({
  component: AdminGuides,
});

function AdminGuides() {
  return (
    <div className="space-y-6">
      <h1 className="text-3xl font-bold tracking-tight">Care Guides Manager</h1>
      <p className="text-muted-foreground">This feature is under construction. It will allow adding, editing, and deleting blog posts.</p>
    </div>
  );
}
