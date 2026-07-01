import { createFileRoute } from '@tanstack/react-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  ImageIcon,
  Loader2,
  PencilLine,
  Plus,
  RefreshCcw,
  Search,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { toast } from 'sonner';

import { Badge } from '../../components/ui/badge';
import { Button } from '../../components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '../../components/ui/card';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '../../components/ui/alert-dialog';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '../../components/ui/dialog';
import { Input } from '../../components/ui/input';
import { Label } from '../../components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '../../components/ui/select';
import { Separator } from '../../components/ui/separator';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../../components/ui/table';
import { Textarea } from '../../components/ui/textarea';
import { supabase } from '../../integrations/supabase/client';

export const Route = createFileRoute('/admin/products')({
  component: AdminProducts,
});

const PRODUCT_IMAGE_BUCKET = 'product-images';

const PRODUCT_CATEGORIES = [
  { value: 'NEOCARIDINA SHRIMPS', label: 'Neocaridina Shrimps' },
  { value: 'SHRIMP', label: 'Shrimp' },
  { value: 'ACCESSORIES', label: 'Accessories' },
  { value: 'PLANTS', label: 'Plants' },
  { value: 'BOTANICALS', label: 'Botanicals' },
  { value: 'AQUASCAPING', label: 'Aquascaping' },
] as const;

const PRODUCT_STATUSES = [
  { value: 'available', label: 'Available' },
  { value: 'low stock', label: 'Low stock' },
  { value: 'out of stock', label: 'Out of stock' },
] as const;

type ProductCategory = (typeof PRODUCT_CATEGORIES)[number]['value'];
type ProductStatus = (typeof PRODUCT_STATUSES)[number]['value'];

interface ProductRow {
  id: string;
  name: string;
  category: ProductCategory;
  status: ProductStatus;
  price: string;
  info: string | null;
  image_url: string | null;
  ecosystem_parameters: Record<string, unknown> | null;
  created_at: string;
}

interface ProductFormState {
  name: string;
  category: ProductCategory;
  status: ProductStatus;
  price: string;
  info: string;
  imageUrl: string;
  strainGrade: string;
  optimalPh: string;
  temperature: string;
  careLevel: string;
  clearImage: boolean;
}

const EMPTY_FORM_STATE: ProductFormState = {
  name: '',
  category: 'NEOCARIDINA SHRIMPS',
  status: 'available',
  price: '',
  info: '',
  imageUrl: '',
  strainGrade: '',
  optimalPh: '',
  temperature: '',
  careLevel: '',
  clearImage: false,
};

const db = supabase as any;

function AdminProducts() {
  const queryClient = useQueryClient();
  const [searchTerm, setSearchTerm] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<'all' | ProductCategory>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | ProductStatus>('all');
  const [editorOpen, setEditorOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<ProductRow | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<ProductRow | null>(null);

  const productsQuery = useQuery({
    queryKey: ['admin-products'],
    queryFn: async () => {
      const { data, error } = await db.from('products').select('*').order('created_at', { ascending: false });

      if (error) {
        throw error;
      }

      return (data ?? []) as ProductRow[];
    },
  });

  const saveMutation = useMutation({
    mutationFn: async ({
      productId,
      values,
      selectedFile,
      existingImageUrl,
    }: {
      productId?: string;
      values: ProductFormState;
      selectedFile: File | null;
      existingImageUrl: string | null;
    }) => {
      const parsedParameters = buildEcosystemParameters(values);
      let uploadedPath: string | null = null;
      let imageUrl: string | null = values.clearImage ? null : existingImageUrl;

      if (values.imageUrl.trim()) {
        imageUrl = values.imageUrl.trim();
      }

      if (selectedFile) {
        const uploaded = await uploadProductImage(selectedFile);
        uploadedPath = uploaded.path;
        imageUrl = uploaded.publicUrl;
      }

      const payload = {
        name: values.name.trim(),
        category: values.category,
        status: values.status,
        price: Number(values.price),
        info: values.info.trim() || null,
        image_url: imageUrl,
        ecosystem_parameters: parsedParameters,
      };

      if (productId) {
        const { error } = await db.from('products').update(payload).eq('id', productId);

        if (error) {
          if (uploadedPath) {
            await db.storage.from(PRODUCT_IMAGE_BUCKET).remove([uploadedPath]);
          }

          throw error;
        }

        const previousImagePath = extractStoragePath(existingImageUrl);
        if (uploadedPath && previousImagePath && previousImagePath !== uploadedPath) {
          await db.storage.from(PRODUCT_IMAGE_BUCKET).remove([previousImagePath]);
        }

        return 'updated' as const;
      }

      const { error } = await db.from('products').insert(payload);

      if (error) {
        if (uploadedPath) {
          await db.storage.from(PRODUCT_IMAGE_BUCKET).remove([uploadedPath]);
        }

        throw error;
      }

      return 'created' as const;
    },
    onSuccess: async (action) => {
      await queryClient.invalidateQueries({ queryKey: ['admin-products'] });
      closeEditor();
      toast.success(`Product ${action}.`);
    },
    onError: (error) => {
      toast.error(getErrorMessage(error));
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (product: ProductRow) => {
      const imagePath = extractStoragePath(product.image_url);
      const { error } = await db.from('products').delete().eq('id', product.id);

      if (error) {
        throw error;
      }

      if (imagePath) {
        await db.storage.from(PRODUCT_IMAGE_BUCKET).remove([imagePath]);
      }
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['admin-products'] });
      setDeleteTarget(null);
      toast.success('Product deleted.');
    },
    onError: (error) => {
      toast.error(getErrorMessage(error));
    },
  });

  const filteredProducts = useMemo(() => {
    const normalizedSearch = searchTerm.trim().toLowerCase();

    return (productsQuery.data ?? []).filter((product) => {
      const matchesSearch =
        !normalizedSearch ||
        product.name.toLowerCase().includes(normalizedSearch) ||
        (product.info ?? '').toLowerCase().includes(normalizedSearch) ||
        product.category.toLowerCase().includes(normalizedSearch);

      const matchesCategory = categoryFilter === 'all' || product.category === categoryFilter;
      const matchesStatus = statusFilter === 'all' || product.status === statusFilter;

      return matchesSearch && matchesCategory && matchesStatus;
    });
  }, [categoryFilter, productsQuery.data, searchTerm, statusFilter]);

  const stats = useMemo(() => {
    const products = productsQuery.data ?? [];

    return {
      total: products.length,
      available: products.filter((product) => product.status === 'available').length,
      lowStock: products.filter((product) => product.status === 'low stock').length,
      outOfStock: products.filter((product) => product.status === 'out of stock').length,
    };
  }, [productsQuery.data]);

  function openCreateDialog() {
    setEditingProduct(null);
    setEditorOpen(true);
  }

  function openEditDialog(product: ProductRow) {
    setEditingProduct(product);
    setEditorOpen(true);
  }

  function closeEditor() {
    setEditorOpen(false);
    setEditingProduct(null);
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div className="space-y-2">
          <div>
            <h1 className="text-3xl font-bold tracking-tight">Products Manager</h1>
            <p className="text-muted-foreground">
              Manage the full product catalog directly from Supabase.
            </p>
          </div>
          <p className="text-sm text-muted-foreground">
            Images are uploaded to the {PRODUCT_IMAGE_BUCKET} storage bucket and stored in the
            <span className="font-medium text-foreground"> image_url </span>
            column.
          </p>
        </div>

        <Button onClick={openCreateDialog} className="w-full lg:w-auto">
          <Plus className="h-4 w-4" />
          Add product
        </Button>
      </div>

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        <StatCard title="All products" value={stats.total} description="Rows in products table" />
        <StatCard
          title="Available"
          value={stats.available}
          description="Currently visible to shoppers"
        />
        <StatCard
          title="Low stock"
          value={stats.lowStock}
          description="Needs inventory attention"
        />
        <StatCard
          title="Out of stock"
          value={stats.outOfStock}
          description="Hidden or unavailable items"
        />
      </div>

      <Card>
        <CardHeader className="space-y-4">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <div>
              <CardTitle>Catalog</CardTitle>
              <CardDescription>
                Search, filter, create, update, and delete product records.
              </CardDescription>
            </div>
            <Button
              variant="outline"
              onClick={() => productsQuery.refetch()}
              disabled={productsQuery.isFetching}
              className="w-full lg:w-auto"
            >
              {productsQuery.isFetching ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <RefreshCcw className="h-4 w-4" />
              )}
              Refresh
            </Button>
          </div>

          <div className="grid gap-3 lg:grid-cols-[minmax(0,1.5fr)_220px_220px]">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={searchTerm}
                onChange={(event) => setSearchTerm(event.target.value)}
                placeholder="Search by name, info, or category"
                className="pl-9"
              />
            </div>

            <Select
              value={categoryFilter}
              onValueChange={(value) => setCategoryFilter(value as 'all' | ProductCategory)}
            >
              <SelectTrigger>
                <SelectValue placeholder="Filter category" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All categories</SelectItem>
                {PRODUCT_CATEGORIES.map((category) => (
                  <SelectItem key={category.value} value={category.value}>
                    {category.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Select
              value={statusFilter}
              onValueChange={(value) => setStatusFilter(value as 'all' | ProductStatus)}
            >
              <SelectTrigger>
                <SelectValue placeholder="Filter status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All statuses</SelectItem>
                {PRODUCT_STATUSES.map((status) => (
                  <SelectItem key={status.value} value={status.value}>
                    {status.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </CardHeader>

        <CardContent>
          {productsQuery.isLoading ? (
            <div className="flex min-h-[240px] items-center justify-center text-muted-foreground">
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              Loading products...
            </div>
          ) : productsQuery.isError ? (
            <div className="flex min-h-[240px] flex-col items-center justify-center gap-3 rounded-lg border border-dashed p-8 text-center">
              <AlertCircle className="h-8 w-8 text-destructive" />
              <div>
                <p className="font-medium">Unable to load products</p>
                <p className="text-sm text-muted-foreground">
                  {getErrorMessage(productsQuery.error)}
                </p>
              </div>
              <Button variant="outline" onClick={() => productsQuery.refetch()}>
                Try again
              </Button>
            </div>
          ) : filteredProducts.length === 0 ? (
            <div className="flex min-h-[240px] flex-col items-center justify-center gap-3 rounded-lg border border-dashed p-8 text-center">
              <ImageIcon className="h-8 w-8 text-muted-foreground" />
              <div>
                <p className="font-medium">No products found</p>
                <p className="text-sm text-muted-foreground">
                  {searchTerm || categoryFilter !== 'all' || statusFilter !== 'all'
                    ? 'Try clearing the filters or search term.'
                    : 'Create your first product to populate the catalog.'}
                </p>
              </div>
              <Button onClick={openCreateDialog} variant="outline">
                <Plus className="h-4 w-4" />
                Add product
              </Button>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Product</TableHead>
                  <TableHead>Category</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Price</TableHead>
                  <TableHead>Image</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredProducts.map((product) => (
                  <TableRow key={product.id}>
                    <TableCell>
                      <div className="flex items-center gap-3">
                        <div className="h-12 w-12 overflow-hidden rounded-md border bg-muted">
                          {product.image_url ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                              src={product.image_url}
                              alt={product.name}
                              className="h-full w-full object-cover"
                            />
                          ) : (
                            <div className="flex h-full w-full items-center justify-center text-muted-foreground">
                              <ImageIcon className="h-4 w-4" />
                            </div>
                          )}
                        </div>
                        <div className="min-w-0 space-y-1">
                          <p className="font-medium leading-none">{product.name}</p>
                          <p className="max-w-[320px] truncate text-sm text-muted-foreground">
                            {product.info || 'No description provided'}
                          </p>
                        </div>
                      </div>
                    </TableCell>
                    <TableCell>
                      <Badge variant="outline">{formatCategoryLabel(product.category)}</Badge>
                    </TableCell>
                    <TableCell>
                      <Badge variant={statusBadgeVariant(product.status)}>
                        {formatStatusLabel(product.status)}
                      </Badge>
                    </TableCell>
                    <TableCell className="font-medium">{formatCurrency(product.price)}</TableCell>
                    <TableCell>
                      <span className="text-sm text-muted-foreground">
                        {product.image_url ? 'Stored image' : 'No image'}
                      </span>
                    </TableCell>
                    <TableCell>
                      <div className="flex justify-end gap-2">
                        <Button variant="outline" size="sm" onClick={() => openEditDialog(product)}>
                          <PencilLine className="h-4 w-4" />
                          Edit
                        </Button>
                        <Button
                          variant="destructive"
                          size="sm"
                          onClick={() => setDeleteTarget(product)}
                        >
                          <Trash2 className="h-4 w-4" />
                          Delete
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <Separator />

      <ProductEditorDialog
        open={editorOpen}
        product={editingProduct}
        onOpenChange={(open) => {
          if (!open) {
            closeEditor();
          } else {
            setEditorOpen(true);
          }
        }}
        onSubmit={async (values, selectedFile) => {
          await saveMutation.mutateAsync({
            productId: editingProduct?.id,
            values,
            selectedFile,
            existingImageUrl: editingProduct?.image_url ?? null,
          });
        }}
        isSaving={saveMutation.isPending}
      />

      <AlertDialog open={Boolean(deleteTarget)} onOpenChange={(open) => !open && setDeleteTarget(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete product?</AlertDialogTitle>
            <AlertDialogDescription>
              This removes <span className="font-medium text-foreground">{deleteTarget?.name}</span>
              {' '}from the database. If the image was uploaded through this panel, the matching
              storage object will also be removed.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                if (deleteTarget) {
                  deleteMutation.mutate(deleteTarget);
                }
              }}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {deleteMutation.isPending ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Trash2 className="h-4 w-4" />
              )}
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

function ProductEditorDialog({
  open,
  product,
  onOpenChange,
  onSubmit,
  isSaving,
}: {
  open: boolean;
  product: ProductRow | null;
  onOpenChange: (open: boolean) => void;
  onSubmit: (values: ProductFormState, selectedFile: File | null) => Promise<void>;
  isSaving: boolean;
}) {
  const [values, setValues] = useState<ProductFormState>(EMPTY_FORM_STATE);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);

  useEffect(() => {
    if (!open) {
      setValues(EMPTY_FORM_STATE);
      setSelectedFile(null);
      setPreviewUrl(null);
      return;
    }

    setValues(
      product
        ? {
            name: product.name,
            category: product.category,
            status: product.status,
            price: product.price,
            info: product.info ?? '',
            imageUrl: product.image_url ?? '',
            strainGrade: getEcosystemField(product.ecosystem_parameters, ['Strain Grade', 'strainGrade']),
            optimalPh: getEcosystemField(product.ecosystem_parameters, ['Optimal pH', 'optimalPh']),
            temperature: getEcosystemField(product.ecosystem_parameters, ['Temperature', 'temperature']),
            careLevel: getEcosystemField(product.ecosystem_parameters, ['Care Level', 'careLevel']),
            clearImage: false,
          }
        : EMPTY_FORM_STATE,
    );
    setSelectedFile(null);
    setPreviewUrl(null);
  }, [open, product]);

  useEffect(() => {
    if (!selectedFile) {
      setPreviewUrl(null);
      return;
    }

    const objectUrl = URL.createObjectURL(selectedFile);
    setPreviewUrl(objectUrl);

    return () => URL.revokeObjectURL(objectUrl);
  }, [selectedFile]);

  const previewImage = previewUrl || values.imageUrl || product?.image_url || null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle>{product ? 'Edit product' : 'Create product'}</DialogTitle>
          <DialogDescription>
            Update the product record in Supabase. File uploads are stored in the storage bucket
            and the public URL is written to the database.
          </DialogDescription>
        </DialogHeader>

        <form
          className="space-y-5"
          onSubmit={async (event) => {
            event.preventDefault();
            await onSubmit(values, selectedFile);
          }}
        >
          <div className="grid gap-4 md:grid-cols-2">
            <div className="space-y-2 md:col-span-2">
              <Label htmlFor="product-name">Name</Label>
              <Input
                id="product-name"
                value={values.name}
                onChange={(event) => setValues((current) => ({ ...current, name: event.target.value }))}
                placeholder="Premium Seiryu Stone"
                required
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="product-category">Category</Label>
              <Select
                value={values.category}
                onValueChange={(value) =>
                  setValues((current) => ({ ...current, category: value as ProductCategory }))
                }
              >
                <SelectTrigger id="product-category">
                  <SelectValue placeholder="Select category" />
                </SelectTrigger>
                <SelectContent>
                  {PRODUCT_CATEGORIES.map((category) => (
                    <SelectItem key={category.value} value={category.value}>
                      {category.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="product-status">Status</Label>
              <Select
                value={values.status}
                onValueChange={(value) =>
                  setValues((current) => ({ ...current, status: value as ProductStatus }))
                }
              >
                <SelectTrigger id="product-status">
                  <SelectValue placeholder="Select status" />
                </SelectTrigger>
                <SelectContent>
                  {PRODUCT_STATUSES.map((status) => (
                    <SelectItem key={status.value} value={status.value}>
                      {status.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="product-price">Price</Label>
              <Input
                id="product-price"
                type="number"
                min="0"
                step="0.01"
                value={values.price}
                onChange={(event) => setValues((current) => ({ ...current, price: event.target.value }))}
                placeholder="29.99"
                required
              />
            </div>

            <div className="space-y-2 md:col-span-2">
              <Label htmlFor="product-info">Description</Label>
              <Textarea
                id="product-info"
                value={values.info}
                onChange={(event) => setValues((current) => ({ ...current, info: event.target.value }))}
                placeholder="Brief product description..."
                rows={4}
              />
            </div>

            <div className="space-y-2 md:col-span-2">
              <Label>Ecosystem Parameters</Label>
              <div className="grid gap-4 md:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="param-strain-grade">Strain Grade</Label>
                  <Input
                    id="param-strain-grade"
                    value={values.strainGrade}
                    onChange={(event) =>
                      setValues((current) => ({ ...current, strainGrade: event.target.value }))
                    }
                    placeholder="Sakura S-Grade"
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="param-optimal-ph">Optimal pH</Label>
                  <Input
                    id="param-optimal-ph"
                    value={values.optimalPh}
                    onChange={(event) =>
                      setValues((current) => ({ ...current, optimalPh: event.target.value }))
                    }
                    placeholder="6.8 - 7.5"
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="param-temperature">Temperature</Label>
                  <Input
                    id="param-temperature"
                    value={values.temperature}
                    onChange={(event) =>
                      setValues((current) => ({ ...current, temperature: event.target.value }))
                    }
                    placeholder="20 - 24°C"
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="param-care-level">Care Level</Label>
                  <Input
                    id="param-care-level"
                    value={values.careLevel}
                    onChange={(event) =>
                      setValues((current) => ({ ...current, careLevel: event.target.value }))
                    }
                    placeholder="Easy / Beginner"
                  />
                </div>
              </div>
              <p className="text-xs text-muted-foreground">
                These four fields are saved into ecosystem_parameters for storefront display.
              </p>
            </div>

            <div className="space-y-3 md:col-span-2">
              <div className="space-y-2">
                <Label htmlFor="product-image-url">Image URL</Label>
                <Input
                  id="product-image-url"
                  value={values.imageUrl}
                  onChange={(event) =>
                    setValues((current) => ({
                      ...current,
                      imageUrl: event.target.value,
                      clearImage: false,
                    }))
                  }
                  placeholder="https://..."
                />
              </div>

              <div className="flex flex-col gap-3 rounded-lg border border-dashed p-4 md:flex-row md:items-center md:justify-between">
                <div className="space-y-1">
                  <p className="text-sm font-medium">Upload an image file</p>
                  <p className="text-sm text-muted-foreground">
                    Uploads go to the {PRODUCT_IMAGE_BUCKET} bucket and replace the current image URL.
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button variant="outline" type="button" asChild>
                    <label className="cursor-pointer">
                      <Upload className="h-4 w-4" />
                      Choose file
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(event) => {
                          const file = event.target.files?.[0] ?? null;
                          setSelectedFile(file);
                          setValues((current) => ({ ...current, clearImage: false }));
                        }}
                      />
                    </label>
                  </Button>
                  {(selectedFile || values.imageUrl || product?.image_url) && (
                    <Button
                      variant="ghost"
                      type="button"
                      onClick={() => {
                        setSelectedFile(null);
                        setValues((current) => ({ ...current, imageUrl: '', clearImage: true }));
                      }}
                    >
                      <X className="h-4 w-4" />
                      Clear image
                    </Button>
                  )}
                </div>
              </div>

              {previewImage ? (
                <div className="overflow-hidden rounded-lg border bg-muted">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={previewImage} alt="Product preview" className="h-56 w-full object-cover" />
                </div>
              ) : (
                <div className="flex h-56 items-center justify-center rounded-lg border border-dashed text-sm text-muted-foreground">
                  No image selected
                </div>
              )}
            </div>
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={isSaving}>
              {isSaving ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
              {product ? 'Save changes' : 'Create product'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function StatCard({ title, value, description }: { title: string; value: number; description: string }) {
  return (
    <Card>
      <CardHeader className="pb-2">
        <CardDescription>{title}</CardDescription>
        <CardTitle className="text-3xl">{value}</CardTitle>
      </CardHeader>
      <CardContent>
        <p className="text-sm text-muted-foreground">{description}</p>
      </CardContent>
    </Card>
  );
}

function uploadProductImage(file: File) {
  const extension = file.name.includes('.') ? file.name.split('.').pop() : 'jpg';
  const filePath = `${Date.now()}-${crypto.randomUUID()}.${extension || 'jpg'}`;

  return db.storage.from(PRODUCT_IMAGE_BUCKET).upload(filePath, file, {
    upsert: false,
    contentType: file.type || undefined,
  }).then(({ data, error }: { data: { path: string } | null; error: unknown }) => {
    if (error) {
      throw error;
    }

    if (!data?.path) {
      throw new Error('Image upload failed. No file path returned from storage.');
    }

    const publicUrl = db.storage.from(PRODUCT_IMAGE_BUCKET).getPublicUrl(data.path).data.publicUrl;

    return { path: data.path, publicUrl };
  });
}

function buildEcosystemParameters(values: ProductFormState) {
  const parameters: Record<string, string> = {};

  if (values.strainGrade.trim()) {
    parameters['Strain Grade'] = values.strainGrade.trim();
  }

  if (values.optimalPh.trim()) {
    parameters['Optimal pH'] = values.optimalPh.trim();
  }

  if (values.temperature.trim()) {
    parameters['Temperature'] = values.temperature.trim();
  }

  if (values.careLevel.trim()) {
    parameters['Care Level'] = values.careLevel.trim();
  }

  return parameters;
}

function getEcosystemField(
  ecosystemParameters: Record<string, unknown> | null | undefined,
  keys: string[],
) {
  if (!ecosystemParameters || typeof ecosystemParameters !== 'object') {
    return '';
  }

  for (const key of keys) {
    const value = ecosystemParameters[key];
    if (typeof value === 'string') {
      return value;
    }
  }

  return '';
}

function extractStoragePath(imageUrl: string | null | undefined) {
  if (!imageUrl) {
    return null;
  }

  try {
    const url = new URL(imageUrl);
    const prefix = '/storage/v1/object/public/';

    if (!url.pathname.startsWith(prefix)) {
      return null;
    }

    const [bucket, ...pathParts] = url.pathname.slice(prefix.length).split('/');

    if (bucket !== PRODUCT_IMAGE_BUCKET || pathParts.length === 0) {
      return null;
    }

    return pathParts.join('/');
  } catch {
    return null;
  }
}

function formatCurrency(price: string) {
  const numericPrice = Number(price);

  if (Number.isNaN(numericPrice)) {
    return price;
  }

  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
  }).format(numericPrice);
}

function formatCategoryLabel(category: ProductCategory) {
  return (
    PRODUCT_CATEGORIES.find((entry) => entry.value === category)?.label ?? category
  );
}

function formatStatusLabel(status: ProductStatus) {
  return PRODUCT_STATUSES.find((entry) => entry.value === status)?.label ?? status;
}

function statusBadgeVariant(status: ProductStatus) {
  if (status === 'out of stock') {
    return 'destructive';
  }

  if (status === 'low stock') {
    return 'secondary';
  }

  return 'default';
}

function getErrorMessage(error: unknown) {
  if (error instanceof Error) {
    return error.message;
  }

  if (typeof error === 'string') {
    return error;
  }

  return 'Something went wrong while managing products.';
}
