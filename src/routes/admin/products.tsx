import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  Archive,
  ArchiveRestore,
  ArrowDownToLine,
  ArrowUpFromLine,
  Boxes,
  Download,
  History,
  ImageIcon,
  Loader2,
  PencilLine,
  Plus,
  RefreshCcw,
  Search,
  Upload,
  X,
} from "lucide-react";
import { toast } from "sonner";

import { Badge } from "../../components/ui/badge";
import { Button } from "../../components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "../../components/ui/card";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "../../components/ui/alert-dialog";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "../../components/ui/dialog";
import { Input } from "../../components/ui/input";
import { Label } from "../../components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "../../components/ui/select";
import { Separator } from "../../components/ui/separator";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "../../components/ui/table";
import { Textarea } from "../../components/ui/textarea";
import {
  adjustAdminProductStock,
  getInventoryMovements,
  getAdminProducts,
  removeAdminProductImage,
  saveAdminProduct,
  setAdminProductArchived,
  uploadAdminProductImage,
} from "../../lib/admin-products.functions";

export const Route = createFileRoute("/admin/products")({
  component: AdminProducts,
});

const PRODUCT_IMAGE_BUCKET = "product-images";

const PRODUCT_CATEGORIES = [
  { value: "NEOCARIDINA SHRIMPS", label: "Neocaridina Shrimps" },
  { value: "SHRIMP", label: "Shrimp" },
  { value: "ACCESSORIES", label: "Accessories" },
  { value: "PLANTS", label: "Plants" },
  { value: "BOTANICALS", label: "Botanicals" },
  { value: "AQUASCAPING", label: "Aquascaping" },
] as const;

const PRODUCT_STATUSES = [
  { value: "available", label: "Available" },
  { value: "low stock", label: "Low stock" },
  { value: "out of stock", label: "Out of stock" },
] as const;

type ProductCategory = (typeof PRODUCT_CATEGORIES)[number]["value"];
type ProductStatus = (typeof PRODUCT_STATUSES)[number]["value"];
type ProductFilter = "active" | "archived" | "all" | ProductStatus;

interface ProductRow {
  id: string;
  name: string;
  category: ProductCategory;
  status: ProductStatus;
  stock_quantity: number;
  sku: string | null;
  price: number | string;
  cost_price: number | string | null;
  supplier_name: string | null;
  reorder_level: number;
  archived_at: string | null;
  info: string | null;
  image_url: string | null;
  ecosystem_parameters: Record<string, unknown> | null;
  created_at: string;
}

interface ProductFormState {
  name: string;
  category: ProductCategory;
  status: ProductStatus;
  sku: string;
  price: string;
  costPrice: string;
  supplierName: string;
  reorderLevel: string;
  stockQuantity: string;
  info: string;
  imageUrl: string;
  strainGrade: string;
  optimalPh: string;
  temperature: string;
  careLevel: string;
  clearImage: boolean;
}

const EMPTY_FORM_STATE: ProductFormState = {
  name: "",
  category: "NEOCARIDINA SHRIMPS",
  status: "available",
  sku: "",
  price: "",
  costPrice: "",
  supplierName: "",
  reorderLevel: "5",
  stockQuantity: "0",
  info: "",
  imageUrl: "",
  strainGrade: "",
  optimalPh: "",
  temperature: "",
  careLevel: "",
  clearImage: false,
};

function AdminProducts() {
  const queryClient = useQueryClient();
  const [searchTerm, setSearchTerm] = useState("");
  const [categoryFilter, setCategoryFilter] = useState<"all" | ProductCategory>("all");
  const [statusFilter, setStatusFilter] = useState<ProductFilter>("active");
  const [editorOpen, setEditorOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<ProductRow | null>(null);
  const [archiveTarget, setArchiveTarget] = useState<ProductRow | null>(null);
  const [inventoryTarget, setInventoryTarget] = useState<ProductRow | null>(null);
  const [historyTarget, setHistoryTarget] = useState<ProductRow | null>(null);

  const productsQuery = useQuery({
    queryKey: ["admin-products"],
    queryFn: async () => {
      return (await getAdminProducts()) as ProductRow[];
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
        stock_quantity: Math.max(0, Math.floor(Number(values.stockQuantity) || 0)),
        sku: values.sku.trim() || null,
        price: Number(values.price),
        cost_price: values.costPrice.trim() ? Number(values.costPrice) : null,
        supplier_name: values.supplierName.trim() || null,
        reorder_level: Math.max(0, Math.floor(Number(values.reorderLevel) || 0)),
        info: values.info.trim() || null,
        image_url: imageUrl,
        ecosystem_parameters: parsedParameters,
      };

      try {
        const result = await saveAdminProduct({
          data: {
            productId,
            payload,
            uploadedPath,
          },
        });
        return result;
      } catch (error) {
        if (uploadedPath) {
          await removeAdminProductImage({ data: { path: uploadedPath } }).catch(() => undefined);
        }
        throw error;
      }
    },
    onSuccess: async (result) => {
      await queryClient.invalidateQueries({ queryKey: ["admin-products"] });
      await queryClient.invalidateQueries({ queryKey: ["products-catalog"] });
      closeEditor();
      if (result.imageCleanupPending)
        toast.warning("Product saved, but an old image could not be removed from storage.");
      else toast.success(`Product ${result.action}.`);
    },
    onError: (error) => {
      toast.error(getErrorMessage(error));
    },
  });

  const archiveMutation = useMutation({
    mutationFn: async ({ product, archived }: { product: ProductRow; archived: boolean }) => {
      await setAdminProductArchived({ data: { productId: product.id, archived } });
    },
    onSuccess: async (_, { archived }) => {
      await queryClient.invalidateQueries({ queryKey: ["admin-products"] });
      await queryClient.invalidateQueries({ queryKey: ["products-catalog"] });
      await queryClient.invalidateQueries({ queryKey: ["admin-dashboard"] });
      setArchiveTarget(null);
      toast.success(
        archived
          ? "Product archived and removed from the storefront."
          : "Product restored to the storefront.",
      );
    },
    onError: (error) => {
      toast.error(getErrorMessage(error, "Product archive status could not be changed."));
    },
  });

  const stockMutation = useMutation({
    mutationFn: async (adjustment: {
      productId: string;
      delta: number;
      reason: string;
      note: string;
    }) => adjustAdminProductStock({ data: adjustment }),
    onSuccess: async (result) => {
      await queryClient.invalidateQueries({ queryKey: ["admin-products"] });
      await queryClient.invalidateQueries({ queryKey: ["admin-dashboard"] });
      setInventoryTarget(null);
      toast.success(`Inventory updated. New on-hand quantity: ${result.stock_quantity}.`);
    },
    onError: (error) => toast.error(getErrorMessage(error, "Inventory could not be adjusted.")),
  });

  const filteredProducts = useMemo(() => {
    const normalizedSearch = searchTerm.trim().toLowerCase();

    return (productsQuery.data ?? []).filter((product) => {
      const matchesSearch =
        !normalizedSearch ||
        product.name.toLowerCase().includes(normalizedSearch) ||
        (product.sku ?? "").toLowerCase().includes(normalizedSearch) ||
        (product.info ?? "").toLowerCase().includes(normalizedSearch) ||
        product.category.toLowerCase().includes(normalizedSearch);

      const matchesCategory = categoryFilter === "all" || product.category === categoryFilter;
      const matchesStatus =
        statusFilter === "all" ||
        (statusFilter === "active" && !product.archived_at) ||
        (statusFilter === "archived" && Boolean(product.archived_at)) ||
        (PRODUCT_STATUSES.some((status) => status.value === statusFilter) &&
          !product.archived_at &&
          product.status === statusFilter);

      return matchesSearch && matchesCategory && matchesStatus;
    });
  }, [categoryFilter, productsQuery.data, searchTerm, statusFilter]);

  const stats = useMemo(() => {
    const products = productsQuery.data ?? [];

    return {
      total: products.length,
      active: products.filter((product) => !product.archived_at).length,
      lowStock: products.filter(
        (product) =>
          !product.archived_at &&
          product.stock_quantity > 0 &&
          product.stock_quantity <= product.reorder_level,
      ).length,
      outOfStock: products.filter((product) => !product.archived_at && product.stock_quantity <= 0)
        .length,
      archived: products.filter((product) => Boolean(product.archived_at)).length,
      stockAtCost: products.reduce(
        (sum, product) => sum + Number(product.cost_price ?? 0) * product.stock_quantity,
        0,
      ),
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
    <div className="space-y-7 sm:space-y-8">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div className="space-y-2">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#68816e]">
              Catalog & inventory
            </p>
            <h1 className="mt-2 font-display text-3xl font-semibold tracking-tight text-[#18372a] sm:text-4xl">
              Products
            </h1>
            <p className="mt-2 text-sm leading-6 text-[#65786b]">
              Manage the full product catalog directly from Supabase.
            </p>
          </div>
          <p className="text-xs leading-5 text-[#5f7064]">
            Manage pricing, supplier details, reorder points, stock changes, and product visibility.
          </p>
        </div>

        <div className="flex flex-col gap-2 sm:flex-row">
          <Button
            type="button"
            variant="outline"
            onClick={() => exportInventoryCsv(filteredProducts)}
            disabled={filteredProducts.length === 0}
            className="min-h-11 rounded-xl border-[#dce4da] bg-white text-[#3c5946]"
          >
            <Download className="size-4" /> Export CSV
          </Button>
          <Button
            onClick={openCreateDialog}
            className="min-h-11 rounded-xl bg-[#285b3e] text-white hover:bg-[#214b34]"
          >
            <Plus className="h-4 w-4" /> Add product
          </Button>
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          title="Active products"
          value={stats.active}
          description={`${stats.archived} archived products`}
        />
        <StatCard
          title="Low stock"
          value={stats.lowStock}
          description="At or below each item’s reorder point"
        />
        <StatCard
          title="Out of stock"
          value={stats.outOfStock}
          description="Needs restock before it can sell"
        />
        <StatCard
          title="Stock at cost"
          value={formatCurrency(stats.stockAtCost)}
          description="Only products with a cost entered"
        />
      </div>

      <Card className="overflow-hidden rounded-3xl border-[#dfe7dd] bg-white shadow-[0_18px_48px_-38px_rgba(22,54,37,0.45)] ring-1 ring-[#20372c]/[0.025]">
        <CardHeader className="space-y-5 border-b border-[#e7ece5] bg-[linear-gradient(135deg,#fbfcfa_0%,#f5f8f3_100%)] p-5 sm:p-7">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex min-w-0 items-start gap-3.5">
              <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-[#e7f0e5] text-[#315b43] ring-1 ring-[#d8e5d5]">
                <Boxes className="size-5" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <CardTitle className="text-lg tracking-tight text-[#203b2c]">
                    Product catalog
                  </CardTitle>
                  <span className="inline-flex min-h-6 items-center rounded-full border border-[#dce6d9] bg-white/80 px-2.5 text-[11px] font-semibold tabular-nums text-[#526c59]">
                    {(productsQuery.data ?? []).length} total
                  </span>
                </div>
                <CardDescription className="mt-1 text-[#5f7064]">
                  Find products and manage pricing, stock, and visibility.
                </CardDescription>
              </div>
            </div>
            <Button
              variant="outline"
              onClick={() => productsQuery.refetch()}
              disabled={productsQuery.isFetching}
              className="min-h-10 w-full rounded-xl border-[#d8e3d6] bg-white/85 text-[#3c5946] shadow-sm hover:bg-white sm:w-auto"
            >
              {productsQuery.isFetching ? (
                <Loader2 className="size-4 animate-spin" />
              ) : (
                <RefreshCcw className="size-4" />
              )}
              Refresh list
            </Button>
          </div>

          <div className="grid gap-2.5 lg:grid-cols-[minmax(240px,1fr)_minmax(180px,220px)_minmax(170px,200px)]">
            <div className="relative">
              <Search
                className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-[#718275]"
                aria-hidden="true"
              />
              <Input
                aria-label="Search products by name, SKU, description, or category"
                value={searchTerm}
                onChange={(event) => setSearchTerm(event.target.value)}
                placeholder="Search products, SKU, or supplier…"
                className="h-11 rounded-xl border-[#dce5da] bg-white pl-10 text-[#243b2f] shadow-sm placeholder:text-[#7b897e] focus-visible:ring-[#477450]"
              />
            </div>

            <Select
              value={categoryFilter}
              onValueChange={(value) => setCategoryFilter(value as "all" | ProductCategory)}
            >
              <SelectTrigger
                aria-label="Filter products by category"
                className="h-11 rounded-xl border-[#dce5da] bg-white text-[#34483a] shadow-sm focus:ring-[#477450]"
              >
                <SelectValue placeholder="All categories" />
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
              onValueChange={(value) => setStatusFilter(value as ProductFilter)}
            >
              <SelectTrigger
                aria-label="Filter products by status"
                className="h-11 rounded-xl border-[#dce5da] bg-white text-[#34483a] shadow-sm focus:ring-[#477450]"
              >
                <SelectValue placeholder="Active products" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="active">Active products</SelectItem>
                <SelectItem value="archived">Archived</SelectItem>
                <SelectItem value="all">All products</SelectItem>
                {PRODUCT_STATUSES.map((status) => (
                  <SelectItem key={status.value} value={status.value}>
                    {status.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="flex min-h-5 flex-wrap items-center justify-between gap-2 text-xs text-[#5f7064]">
            <p aria-live="polite" aria-atomic="true">
              Showing{" "}
              <span className="font-semibold tabular-nums text-[#34483a]">
                {filteredProducts.length}
              </span>{" "}
              of{" "}
              <span className="font-semibold tabular-nums text-[#34483a]">
                {(productsQuery.data ?? []).length}
              </span>{" "}
              products
            </p>
            {(searchTerm || categoryFilter !== "all" || statusFilter !== "active") && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="h-8 rounded-lg px-2.5 text-[#3c704c] hover:bg-[#eaf2e8] hover:text-[#284c34]"
                onClick={() => {
                  setSearchTerm("");
                  setCategoryFilter("all");
                  setStatusFilter("active");
                }}
              >
                <X className="size-3.5" aria-hidden="true" />
                Clear filters
              </Button>
            )}
          </div>
        </CardHeader>

        <CardContent className="p-3 sm:p-5 lg:p-6">
          {productsQuery.isLoading ? (
            <div className="flex min-h-60 items-center justify-center text-muted-foreground">
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              Loading products...
            </div>
          ) : productsQuery.isError ? (
            <div className="flex min-h-60 flex-col items-center justify-center gap-3 rounded-lg border border-dashed p-8 text-center">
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
            <div className="flex min-h-60 flex-col items-center justify-center gap-3 rounded-lg border border-dashed p-8 text-center">
              <ImageIcon className="h-8 w-8 text-muted-foreground" />
              <div>
                <p className="font-medium">No products found</p>
                <p className="text-sm text-muted-foreground">
                  {searchTerm || categoryFilter !== "all" || statusFilter !== "active"
                    ? "Try clearing the filters or search term."
                    : "Create your first product to populate the catalog."}
                </p>
              </div>
              <Button onClick={openCreateDialog} variant="outline">
                <Plus className="h-4 w-4" />
                Add product
              </Button>
            </div>
          ) : (
            <>
              <div className="space-y-3 xl:hidden">
                {filteredProducts.map((product) => (
                  <article
                    key={`mobile-${product.id}`}
                    className={`rounded-2xl border border-[#e2e8df] bg-white p-4 ${product.archived_at ? "opacity-75" : ""}`}
                  >
                    <div className="flex items-start gap-3">
                      <div className="size-14 shrink-0 overflow-hidden rounded-xl bg-[#edf1eb]">
                        {product.image_url ? (
                          <img src={product.image_url} alt="" className="size-full object-cover" />
                        ) : (
                          <div className="grid size-full place-items-center text-[#5f7064]">
                            <ImageIcon className="size-5" aria-hidden="true" />
                          </div>
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="min-w-0 truncate text-sm font-semibold text-[#304637]">
                            {product.name}
                          </h3>
                          {product.archived_at ? (
                            <Badge variant="outline">Archived</Badge>
                          ) : (
                            <Badge variant={statusBadgeVariant(product.status)}>
                              {formatStatusLabel(product.status)}
                            </Badge>
                          )}
                        </div>
                        <p className="mt-1 font-mono text-xs text-[#5f7064]">
                          {product.sku || "No SKU"}
                        </p>
                        <p className="mt-1 truncate text-xs text-[#5f7064]">
                          {formatCategoryLabel(product.category)}
                          {product.supplier_name ? ` · ${product.supplier_name}` : ""}
                        </p>
                      </div>
                    </div>
                    <div className="mt-4 grid grid-cols-2 gap-2">
                      <div className="rounded-xl bg-[#f5f7f3] p-3">
                        <p className="text-[10px] font-semibold uppercase tracking-wide text-[#5f7064]">
                          On hand
                        </p>
                        <p className="mt-1 text-sm font-semibold tabular-nums text-[#304637]">
                          {product.stock_quantity}
                          <span className="ml-1 text-xs font-normal text-[#5f7064]">
                            / {product.reorder_level} reorder
                          </span>
                        </p>
                      </div>
                      <div className="rounded-xl bg-[#f5f7f3] p-3">
                        <p className="text-[10px] font-semibold uppercase tracking-wide text-[#5f7064]">
                          Retail / unit cost
                        </p>
                        <p className="mt-1 text-sm font-semibold text-[#304637]">
                          {formatCurrency(product.price)}
                          <span className="font-normal text-[#5f7064]">
                            {" "}
                            /{" "}
                            {product.cost_price === null ? "—" : formatCurrency(product.cost_price)}
                          </span>
                        </p>
                      </div>
                    </div>
                    <div className="mt-3 grid grid-cols-2 gap-2">
                      <Button
                        variant="outline"
                        className="min-h-10 rounded-xl border-[#dce5da] bg-white text-[#3c5946] hover:bg-[#f3f7f1] hover:text-[#284c34]"
                        onClick={() => setInventoryTarget(product)}
                        disabled={Boolean(product.archived_at)}
                      >
                        <Boxes className="size-4" />
                        Adjust stock
                      </Button>
                      <Button
                        variant="outline"
                        className="min-h-10 rounded-xl border-[#dce5da] bg-white text-[#3c5946] hover:bg-[#f3f7f1] hover:text-[#284c34]"
                        onClick={() => setHistoryTarget(product)}
                      >
                        <History className="size-4" />
                        History
                      </Button>
                      <Button
                        variant="outline"
                        className="min-h-10 rounded-xl border-[#dce5da] bg-white text-[#3c5946] hover:bg-[#f3f7f1] hover:text-[#284c34]"
                        onClick={() => openEditDialog(product)}
                      >
                        <PencilLine className="size-4" />
                        Edit details
                      </Button>
                      {product.archived_at ? (
                        <Button
                          variant="outline"
                          className="min-h-10 rounded-xl border-[#dce5da] bg-white text-[#3c5946] hover:bg-[#f3f7f1] hover:text-[#284c34]"
                          onClick={() => archiveMutation.mutate({ product, archived: false })}
                          disabled={archiveMutation.isPending}
                        >
                          <ArchiveRestore className="size-4" />
                          Restore
                        </Button>
                      ) : (
                        <Button
                          variant="ghost"
                          className="min-h-10 rounded-xl text-[#8a5145] hover:bg-[#f7e9e5] hover:text-[#713a2d]"
                          onClick={() => setArchiveTarget(product)}
                        >
                          <Archive className="size-4" />
                          Archive
                        </Button>
                      )}
                    </div>
                  </article>
                ))}
              </div>
              <div className="hidden overflow-x-auto 2xl:block">
                <Table className="table-fixed text-sm text-[#34483a] [&_td]:px-2.5 [&_td]:py-3 [&_td]:text-[#34483a] [&_th]:h-11 [&_th]:px-2.5 [&_th]:text-[10px] [&_th]:font-semibold [&_th]:uppercase [&_th]:tracking-wide [&_th]:text-[#647568]">
                  <TableHeader>
                    <TableRow className="border-[#e7ece5] hover:bg-transparent">
                      <TableHead className="w-[23%]">Product</TableHead>
                      <TableHead className="w-[12%]">Category</TableHead>
                      <TableHead className="w-[10%]">Status</TableHead>
                      <TableHead className="w-[12%]">On hand / reorder</TableHead>
                      <TableHead className="w-[9%]">Retail</TableHead>
                      <TableHead className="w-[8%]">Cost</TableHead>
                      <TableHead className="w-[11%]">Supplier</TableHead>
                      <TableHead className="w-[15%] text-right">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredProducts.map((product) => (
                      <TableRow
                        key={product.id}
                        className={`${product.archived_at ? "bg-[#f7f8f5]" : ""} border-[#edf0eb] hover:bg-[#f8faf7]`}
                      >
                        <TableCell>
                          <div className="flex items-center gap-3">
                            <div className="h-12 w-12 overflow-hidden rounded-md border bg-muted">
                              {product.image_url ? (
                                <img
                                  src={product.image_url}
                                  alt=""
                                  className="h-full w-full object-cover"
                                />
                              ) : (
                                <div className="flex h-full w-full items-center justify-center text-muted-foreground">
                                  <ImageIcon className="h-4 w-4" />
                                </div>
                              )}
                            </div>
                            <div className="min-w-0 space-y-1">
                              <p className="truncate font-semibold leading-5 text-[#243b2f]">
                                {product.name}
                              </p>
                              <p className="text-xs font-mono text-[#5f7064]">
                                {product.sku || "No SKU"}
                              </p>
                              <p className="max-w-[320px] truncate text-xs text-[#647568]">
                                {product.info || "No description provided"}
                              </p>
                            </div>
                          </div>
                        </TableCell>
                        <TableCell className="text-xs">
                          <Badge
                            variant="outline"
                            className="max-w-full border-[#dce5da] bg-[#f8faf7] px-2 text-[10px] leading-4 text-[#526c59]"
                          >
                            <span className="truncate">
                              {formatCategoryLabel(product.category)}
                            </span>
                          </Badge>
                        </TableCell>
                        <TableCell>
                          {product.archived_at ? (
                            <Badge variant="outline" className="border-[#b9c5b8] text-[#526c59]">
                              Archived
                            </Badge>
                          ) : (
                            <Badge variant={statusBadgeVariant(product.status)}>
                              {formatStatusLabel(product.status)}
                            </Badge>
                          )}
                        </TableCell>
                        <TableCell>
                          <span className="font-mono font-semibold tabular-nums text-[#243b2f]">
                            {product.stock_quantity}
                          </span>
                          <span className="block text-[11px] leading-4 text-[#647568]">
                            Reorder at {product.reorder_level}
                          </span>
                        </TableCell>
                        <TableCell className="font-semibold tabular-nums text-[#243b2f]">
                          {formatCurrency(product.price)}
                        </TableCell>
                        <TableCell className="text-xs tabular-nums text-[#526c59]">
                          {product.cost_price === null ? "—" : formatCurrency(product.cost_price)}
                        </TableCell>
                        <TableCell
                          className="max-w-36 truncate text-xs text-[#526c59]"
                          title={product.supplier_name ?? undefined}
                        >
                          {product.supplier_name || "—"}
                        </TableCell>
                        <TableCell>
                          <div className="flex justify-end gap-1">
                            <Button
                              variant="ghost"
                              size="icon"
                              className="size-8 rounded-lg text-[#526c59] hover:bg-[#eaf2e8] hover:text-[#284c34]"
                              aria-label={`Adjust stock for ${product.name}`}
                              title="Adjust stock"
                              onClick={() => setInventoryTarget(product)}
                              disabled={Boolean(product.archived_at)}
                            >
                              <Boxes className="size-4" aria-hidden="true" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon"
                              className="size-8 rounded-lg text-[#526c59] hover:bg-[#eaf2e8] hover:text-[#284c34]"
                              aria-label={`View stock history for ${product.name}`}
                              title="Stock history"
                              onClick={() => setHistoryTarget(product)}
                            >
                              <History className="size-4" aria-hidden="true" />
                            </Button>
                            <Button
                              variant="outline"
                              size="icon"
                              className="size-8 rounded-lg border-[#dce5da] bg-white text-[#3c5946] hover:bg-[#f3f7f1] hover:text-[#284c34]"
                              aria-label={`Edit ${product.name}`}
                              title="Edit product"
                              onClick={() => openEditDialog(product)}
                            >
                              <PencilLine className="size-4" aria-hidden="true" />
                            </Button>
                            {product.archived_at ? (
                              <Button
                                variant="ghost"
                                size="icon"
                                className="size-8 rounded-lg text-[#526c59] hover:bg-[#eaf2e8] hover:text-[#284c34]"
                                aria-label={`Restore ${product.name}`}
                                title="Restore product"
                                onClick={() => archiveMutation.mutate({ product, archived: false })}
                                disabled={archiveMutation.isPending}
                              >
                                <ArchiveRestore className="size-4" aria-hidden="true" />
                              </Button>
                            ) : (
                              <Button
                                variant="ghost"
                                size="icon"
                                className="size-8 rounded-lg text-[#8a5145] hover:bg-[#f7e9e5] hover:text-[#713a2d]"
                                aria-label={`Archive ${product.name}`}
                                title="Archive product"
                                onClick={() => setArchiveTarget(product)}
                              >
                                <Archive className="size-4" aria-hidden="true" />
                              </Button>
                            )}
                          </div>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </>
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

      <InventoryAdjustmentDialog
        product={inventoryTarget}
        open={Boolean(inventoryTarget)}
        onOpenChange={(open) => !open && setInventoryTarget(null)}
        isSaving={stockMutation.isPending}
        onSubmit={(adjustment) => stockMutation.mutateAsync(adjustment)}
      />

      <InventoryHistoryDialog
        product={historyTarget}
        open={Boolean(historyTarget)}
        onOpenChange={(open) => !open && setHistoryTarget(null)}
      />

      <AlertDialog
        open={Boolean(archiveTarget)}
        onOpenChange={(open) => !open && setArchiveTarget(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Archive product?</AlertDialogTitle>
            <AlertDialogDescription>
              <span className="font-medium text-foreground">{archiveTarget?.name}</span> will be
              hidden from the storefront. Its stock and order history will remain intact, and you
              can restore it later.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={archiveMutation.isPending}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                if (archiveTarget) {
                  archiveMutation.mutate({ product: archiveTarget, archived: true });
                }
              }}
              disabled={archiveMutation.isPending}
              className="bg-[#285b3e] text-white hover:bg-[#214b34]"
            >
              {archiveMutation.isPending ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Archive className="h-4 w-4" />
              )}
              Archive product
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
            sku: product.sku ?? "",
            stockQuantity: String(product.stock_quantity ?? 0),
            price: String(product.price),
            costPrice: product.cost_price === null ? "" : String(product.cost_price),
            supplierName: product.supplier_name ?? "",
            reorderLevel: String(product.reorder_level ?? 5),
            info: product.info ?? "",
            imageUrl: product.image_url ?? "",
            strainGrade: getEcosystemField(product.ecosystem_parameters, [
              "Strain Grade",
              "strainGrade",
            ]),
            optimalPh: getEcosystemField(product.ecosystem_parameters, ["Optimal pH", "optimalPh"]),
            temperature: getEcosystemField(product.ecosystem_parameters, [
              "Temperature",
              "temperature",
            ]),
            careLevel: getEcosystemField(product.ecosystem_parameters, ["Care Level", "careLevel"]),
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
          <DialogTitle>{product ? "Edit product" : "Create product"}</DialogTitle>
          <DialogDescription>
            Update the product record in Supabase. File uploads are stored in the storage bucket and
            the public URL is written to the database.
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
                onChange={(event) =>
                  setValues((current) => ({ ...current, name: event.target.value }))
                }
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
              <Label htmlFor="product-price">Price</Label>
              <Input
                id="product-price"
                type="number"
                min="0"
                max="99999999.99"
                step="0.01"
                inputMode="decimal"
                value={values.price}
                onChange={(event) =>
                  setValues((current) => ({ ...current, price: event.target.value }))
                }
                placeholder="29.99"
                required
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="product-sku">
                SKU <span className="text-muted-foreground">(optional)</span>
              </Label>
              <Input
                id="product-sku"
                value={values.sku}
                onChange={(event) =>
                  setValues((current) => ({ ...current, sku: event.target.value.toUpperCase() }))
                }
                placeholder="SHR-RED-001"
                maxLength={64}
                autoCapitalize="characters"
              />
              <p className="text-xs text-muted-foreground">
                Must be unique. Use letters, numbers, dots, underscores, or hyphens.
              </p>
            </div>

            <div className="space-y-2">
              <Label htmlFor="product-cost">
                Unit cost <span className="text-muted-foreground">(optional)</span>
              </Label>
              <Input
                id="product-cost"
                type="number"
                min="0"
                max="99999999.99"
                step="0.01"
                inputMode="decimal"
                value={values.costPrice}
                onChange={(event) =>
                  setValues((current) => ({ ...current, costPrice: event.target.value }))
                }
                placeholder="0.00"
              />
              <p className="text-xs text-muted-foreground">
                Used for stock valuation and margin estimates. Never shown to shoppers.
              </p>
            </div>

            <div className="space-y-2">
              <Label htmlFor="product-supplier">
                Supplier <span className="text-muted-foreground">(optional)</span>
              </Label>
              <Input
                id="product-supplier"
                value={values.supplierName}
                onChange={(event) =>
                  setValues((current) => ({ ...current, supplierName: event.target.value }))
                }
                maxLength={160}
                placeholder="Supplier or breeder"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="product-reorder">Reorder point</Label>
              <Input
                id="product-reorder"
                type="number"
                min="0"
                max="1000000"
                step="1"
                inputMode="numeric"
                value={values.reorderLevel}
                onChange={(event) =>
                  setValues((current) => ({ ...current, reorderLevel: event.target.value }))
                }
                required
              />
              <p className="text-xs text-muted-foreground">
                Low-stock warnings begin at this on-hand quantity.
              </p>
            </div>

            <div className="space-y-2">
              <Label htmlFor="product-stock">
                {product ? "Current on hand" : "Opening quantity"}
              </Label>
              <Input
                id="product-stock"
                type="number"
                min="0"
                max="1000000"
                step="1"
                inputMode="numeric"
                value={values.stockQuantity}
                onChange={(event) =>
                  setValues((current) => ({ ...current, stockQuantity: event.target.value }))
                }
                required
                disabled={Boolean(product)}
              />
              <p className="text-xs text-muted-foreground">
                {product
                  ? "Use Adjust stock to record a reasoned inventory change."
                  : "Opening stock is recorded in the movement history."}
              </p>
            </div>

            <div className="space-y-2 md:col-span-2">
              <Label htmlFor="product-info">Description</Label>
              <Textarea
                id="product-info"
                value={values.info}
                onChange={(event) =>
                  setValues((current) => ({ ...current, info: event.target.value }))
                }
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
                    Uploads go to the {PRODUCT_IMAGE_BUCKET} bucket and replace the current image
                    URL.
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <label className="relative inline-flex min-h-10 cursor-pointer items-center gap-2 rounded-xl border border-[#dce4da] bg-white px-4 text-sm font-medium text-[#3c5946] transition hover:bg-[#f5f8f4] focus-within:ring-2 focus-within:ring-[#4b7c56]">
                    <Upload className="h-4 w-4" aria-hidden="true" />
                    Choose file
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp,image/gif"
                      aria-label="Choose a product image"
                      className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
                      onChange={(event) => {
                        const file = event.target.files?.[0] ?? null;
                        if (
                          file &&
                          (!(
                            ["image/jpeg", "image/png", "image/webp", "image/gif"] as string[]
                          ).includes(file.type) ||
                            file.size > 5 * 1024 * 1024)
                        ) {
                          toast.error("Choose a JPEG, PNG, WebP, or GIF image up to 5 MB.");
                          setSelectedFile(null);
                          event.currentTarget.value = "";
                          return;
                        }
                        setSelectedFile(file);
                        setValues((current) => ({ ...current, clearImage: false }));
                        event.currentTarget.value = "";
                      }}
                    />
                  </label>
                  {(selectedFile || values.imageUrl || product?.image_url) && (
                    <Button
                      variant="ghost"
                      type="button"
                      onClick={() => {
                        setSelectedFile(null);
                        setValues((current) => ({ ...current, imageUrl: "", clearImage: true }));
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
                  <img
                    src={previewImage}
                    alt="Product preview"
                    className="h-56 w-full object-cover"
                  />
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
              {product ? "Save changes" : "Create product"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function StatCard({
  title,
  value,
  description,
}: {
  title: string;
  value: number | string;
  description: string;
}) {
  return (
    <Card className="rounded-2xl border-[#e2e8df] bg-white shadow-[0_8px_25px_-23px_rgba(22,54,37,0.4)]">
      <CardHeader className="pb-2">
        <CardDescription className="font-medium text-[#67796b]">{title}</CardDescription>
        <CardTitle className="text-3xl tabular-nums text-[#1d3a2b]">{value}</CardTitle>
      </CardHeader>
      <CardContent>
        <p className="text-sm text-[#5f7064]">{description}</p>
      </CardContent>
    </Card>
  );
}

function InventoryAdjustmentDialog({
  product,
  open,
  onOpenChange,
  isSaving,
  onSubmit,
}: {
  product: ProductRow | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  isSaving: boolean;
  onSubmit: (adjustment: {
    productId: string;
    delta: number;
    reason: string;
    note: string;
  }) => Promise<unknown>;
}) {
  const [quantity, setQuantity] = useState("");
  const [reason, setReason] = useState("restock");
  const [direction, setDirection] = useState("add");
  const [note, setNote] = useState("");

  useEffect(() => {
    if (open) {
      setQuantity("");
      setReason("restock");
      setDirection("add");
      setNote("");
    }
  }, [open, product?.id]);

  const amount = Number(quantity);
  const delta =
    reason === "damage" || (reason === "correction" && direction === "remove") ? -amount : amount;
  const wouldBeNegative = Boolean(product && delta < 0 && product.stock_quantity + delta < 0);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Adjust on-hand stock</DialogTitle>
          <DialogDescription>
            {product
              ? `${product.name} · current on hand ${product.stock_quantity}`
              : "Choose a product"}
            . Every adjustment is recorded in its inventory history.
          </DialogDescription>
        </DialogHeader>
        {product && (
          <form
            className="space-y-5"
            onSubmit={async (event) => {
              event.preventDefault();
              if (!product || !Number.isInteger(amount) || amount <= 0 || wouldBeNegative) return;
              await onSubmit({ productId: product.id, delta, reason, note });
            }}
          >
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="inventory-reason">Reason</Label>
                <Select value={reason} onValueChange={setReason}>
                  <SelectTrigger id="inventory-reason">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="restock">Stock received</SelectItem>
                    <SelectItem value="damage">Damaged / written off</SelectItem>
                    <SelectItem value="correction">Count correction</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              {reason === "correction" && (
                <div className="space-y-2">
                  <Label htmlFor="inventory-direction">Correction direction</Label>
                  <Select value={direction} onValueChange={setDirection}>
                    <SelectTrigger id="inventory-direction">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="add">Increase count</SelectItem>
                      <SelectItem value="remove">Decrease count</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              )}
              <div className="space-y-2 sm:col-span-2">
                <Label htmlFor="inventory-quantity">Quantity</Label>
                <Input
                  id="inventory-quantity"
                  type="number"
                  min="1"
                  max="1000000"
                  step="1"
                  inputMode="numeric"
                  required
                  value={quantity}
                  onChange={(event) => setQuantity(event.target.value)}
                />
                {wouldBeNegative && (
                  <p role="alert" className="text-sm text-destructive">
                    This adjustment cannot reduce stock below zero.
                  </p>
                )}
              </div>
              <div className="space-y-2 sm:col-span-2">
                <Label htmlFor="inventory-note">Note</Label>
                <Textarea
                  id="inventory-note"
                  value={note}
                  onChange={(event) => setNote(event.target.value)}
                  minLength={3}
                  maxLength={500}
                  rows={3}
                  required
                  placeholder="e.g. Supplier delivery, damaged during packing, or cycle count correction"
                />
                <p className="text-xs text-muted-foreground">
                  A short note makes the stock history useful later.
                </p>
              </div>
            </div>
            {Number.isInteger(amount) && amount > 0 && product && (
              <div className="flex items-center justify-between rounded-xl bg-[#f2f6f0] px-4 py-3 text-sm">
                <span className="text-[#66796a]">New on-hand quantity</span>
                <span className="font-semibold tabular-nums text-[#285b3e]">
                  {product.stock_quantity + delta}
                </span>
              </div>
            )}
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => onOpenChange(false)}
                disabled={isSaving}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={
                  isSaving ||
                  !Number.isInteger(amount) ||
                  amount <= 0 ||
                  note.trim().length < 3 ||
                  wouldBeNegative
                }
                className="bg-[#285b3e] text-white hover:bg-[#214b34]"
              >
                {isSaving ? (
                  <Loader2 className="size-4 animate-spin" />
                ) : delta < 0 ? (
                  <ArrowDownToLine className="size-4" />
                ) : (
                  <ArrowUpFromLine className="size-4" />
                )}
                Save adjustment
              </Button>
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}

type InventoryMovement = {
  id: string;
  quantity_delta: number;
  reason: string;
  note: string | null;
  created_at: string;
  reference_order_id: string | null;
};

function InventoryHistoryDialog({
  product,
  open,
  onOpenChange,
}: {
  product: ProductRow | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const historyQuery = useQuery({
    queryKey: ["inventory-movements", product?.id],
    queryFn: async () => {
      if (!product) return [] as InventoryMovement[];
      return (await getInventoryMovements({
        data: { productId: product.id },
      })) as InventoryMovement[];
    },
    enabled: open && Boolean(product),
  });
  let runningAfter = product?.stock_quantity ?? 0;
  const rows = (historyQuery.data ?? []).map((movement) => {
    const after = runningAfter;
    const before = after - movement.quantity_delta;
    runningAfter = before;
    return { ...movement, before, after };
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>Inventory history</DialogTitle>
          <DialogDescription>
            {product
              ? `${product.name} · current on hand ${product.stock_quantity}`
              : "Stock movement history"}
            . Showing the latest 100 recorded movements.
          </DialogDescription>
        </DialogHeader>
        {historyQuery.isLoading ? (
          <div role="status" className="py-10 text-center text-sm text-muted-foreground">
            Loading inventory history…
          </div>
        ) : historyQuery.isError ? (
          <div role="alert" className="rounded-xl bg-[#fff8f5] p-4 text-sm text-[#713a2d]">
            Inventory history could not be loaded. Close this panel and try again.
          </div>
        ) : rows.length === 0 ? (
          <div className="rounded-2xl bg-[#f5f7f3] px-5 py-10 text-center">
            <History className="mx-auto size-6 text-[#68816e]" aria-hidden="true" />
            <p className="mt-3 text-sm font-semibold text-[#304637]">No stock changes recorded</p>
            <p className="mt-1 text-xs leading-5 text-[#5f7064]">
              New stock receipts, corrections, and order reservations will appear here.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto rounded-xl border border-[#e2e8df]">
            <table className="w-full min-w-[560px] text-left text-sm">
              <thead className="bg-[#f5f7f3] text-xs uppercase tracking-wide text-[#718074]">
                <tr>
                  <th className="px-4 py-3">Change</th>
                  <th className="px-4 py-3">Reason</th>
                  <th className="px-4 py-3">On hand</th>
                  <th className="px-4 py-3">When</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#edf0eb]">
                {rows.map((movement) => (
                  <tr key={movement.id}>
                    <td
                      className={`px-4 py-3 font-semibold tabular-nums ${movement.quantity_delta > 0 ? "text-[#3f7650]" : "text-[#a1473c]"}`}
                    >
                      {movement.quantity_delta > 0 ? "+" : ""}
                      {movement.quantity_delta}
                    </td>
                    <td className="px-4 py-3">
                      <span className="block font-medium text-[#34483a]">
                        {movement.reason.replaceAll("_", " ")}
                      </span>
                      {movement.note && (
                        <span
                          className="mt-0.5 block max-w-[220px] truncate text-xs text-[#5f7064]"
                          title={movement.note}
                        >
                          {movement.note}
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3 tabular-nums text-[#53675a]">
                      {movement.before} → {movement.after}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-xs text-[#5f7064]">
                      {new Date(movement.created_at).toLocaleString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <DialogFooter>
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
            Close
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function uploadProductImage(file: File) {
  const allowedTypes = ["image/jpeg", "image/png", "image/webp", "image/gif"];
  if (!allowedTypes.includes(file.type) || file.size > 5 * 1024 * 1024) {
    throw new Error("Choose a JPEG, PNG, WebP, or GIF image up to 5 MB.");
  }
  return file.arrayBuffer().then((buffer) => {
    const bytes = new Uint8Array(buffer);
    let binary = "";
    for (let offset = 0; offset < bytes.length; offset += 0x8000) {
      binary += String.fromCharCode(...bytes.subarray(offset, offset + 0x8000));
    }
    return uploadAdminProductImage({
      data: { contentType: file.type, base64: btoa(binary) },
    });
  });
}

function buildEcosystemParameters(values: ProductFormState) {
  const parameters: Record<string, string> = {};

  if (values.strainGrade.trim()) {
    parameters["Strain Grade"] = values.strainGrade.trim();
  }

  if (values.optimalPh.trim()) {
    parameters["Optimal pH"] = values.optimalPh.trim();
  }

  if (values.temperature.trim()) {
    parameters["Temperature"] = values.temperature.trim();
  }

  if (values.careLevel.trim()) {
    parameters["Care Level"] = values.careLevel.trim();
  }

  return parameters;
}

function getEcosystemField(
  ecosystemParameters: Record<string, unknown> | null | undefined,
  keys: string[],
) {
  if (!ecosystemParameters || typeof ecosystemParameters !== "object") {
    return "";
  }

  for (const key of keys) {
    const value = ecosystemParameters[key];
    if (typeof value === "string") {
      return value;
    }
  }

  return "";
}

function formatCurrency(price: string | number) {
  const numericPrice = Number(price);

  if (Number.isNaN(numericPrice)) {
    return price;
  }

  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
  }).format(numericPrice);
}

function exportInventoryCsv(products: ProductRow[]) {
  const escapeText = (value: string | null | undefined) => {
    const safe = (value ?? "").replace(/^[=+@\-\t\r]/, "'$&");
    return `"${safe.replaceAll('"', '""')}"`;
  };
  const rows = [
    [
      "Name",
      "SKU",
      "Category",
      "Status",
      "On hand",
      "Reorder point",
      "Retail price (INR)",
      "Unit cost (INR)",
      "Supplier",
      "Archived",
    ].join(","),
    ...products.map((product) =>
      [
        escapeText(product.name),
        escapeText(product.sku),
        escapeText(product.category),
        escapeText(product.archived_at ? "archived" : product.status),
        String(product.stock_quantity),
        String(product.reorder_level),
        Number(product.price).toFixed(2),
        product.cost_price === null ? "" : Number(product.cost_price).toFixed(2),
        escapeText(product.supplier_name),
        product.archived_at ? "yes" : "no",
      ].join(","),
    ),
  ].join("\r\n");
  const blob = new Blob(["\uFEFF", rows], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = `jalpearl-inventory-${new Date().toISOString().slice(0, 10)}.csv`;
  anchor.click();
  URL.revokeObjectURL(url);
}

function formatCategoryLabel(category: ProductCategory) {
  return PRODUCT_CATEGORIES.find((entry) => entry.value === category)?.label ?? category;
}

function formatStatusLabel(status: ProductStatus) {
  return PRODUCT_STATUSES.find((entry) => entry.value === status)?.label ?? status;
}

function statusBadgeVariant(status: ProductStatus) {
  if (status === "out of stock") {
    return "destructive";
  }

  if (status === "low stock") {
    return "secondary";
  }

  return "default";
}

function getErrorMessage(
  error: unknown,
  fallback = "Something went wrong while managing products.",
) {
  if (error instanceof Error) {
    return error.message;
  }

  if (typeof error === "string") {
    return error;
  }

  return fallback;
}
