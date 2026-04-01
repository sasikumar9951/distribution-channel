"use client";
import React, { useState, useEffect } from "react";
import PageBreadcrumb from "@/components/common/PageBreadCrumb";
import ComponentCard from "@/components/common/ComponentCard";
import Loader from "@/components/ui/loader/Loader";
import Button from "@/components/ui/button/Button";
import { PlusIcon, TrashBinIcon, DownloadIcon } from "@/icons";
import { Modal } from "@/components/ui/modal";
import Label from "@/components/form/Label";
import Input from "@/components/form/input/InputField";

interface Product {
  id: number;
  name: string;
  famous_name?: string;
  grade?: string;
  status: "Active" | "Inactive";
  status_from?: string;
  status_to?: string;
  parameters?: Record<string, any>;
  description?: string;
  price?: number;
  price_given_by?: string;
  domestic_tax?: number;
  overseas_tax?: number;
  created_at: string;
  updated_at: string;
}

interface Attachment {
  id: number;
  file_name: string;
  file_path: string;
  file_type: string;
  file_size: number;
  uploaded_at: string;
}

export default function ProductsPage() {
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalCount, setTotalCount] = useState(0);
  const limit = 10;

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isEditMode, setIsEditMode] = useState(false);
  const [isDetailModalOpen, setIsDetailModalOpen] = useState(false);
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [attachments, setAttachments] = useState<Attachment[]>([]);

  const [formData, setFormData] = useState({
    name: "",
    famous_name: "",
    grade: "",
    status: "Active" as "Active" | "Inactive",
    status_from: "",
    status_to: "",
    parameters: "",
    description: "",
    price: 0,
    price_given_by: "Manufacturer",
    domestic_tax: 0,
    overseas_tax: 0,
    spec_list: [] as { key: string; value: string }[]
  });

  const [files, setFiles] = useState<FileList | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [sendingRates, setSendingRates] = useState(false);

  useEffect(() => {
    fetchProducts(page);
  }, [page]);

  async function fetchProducts(pageNum: number) {
    setLoading(true);
    try {
      const res = await fetch(
        `${process.env.NEXT_PUBLIC_API_BASE}/api/products?page=${pageNum}&limit=${limit}`
      );
      if (res.ok) {
        const data = await res.json();
        setProducts(data.data || []);
        setTotalPages(data.totalPages || 1);
        setTotalCount(data.totalCount || 0);
      }
    } catch (err) {
      console.error(err);
      alert("Failed to fetch products");
    } finally {
      setLoading(false);
    }
  }

  async function fetchProductDetail(id: number) {
    try {
      const res = await fetch(`${process.env.NEXT_PUBLIC_API_BASE}/api/products/${id}`);
      if (res.ok) {
        const data = await res.json();
        setSelectedProduct(data.product);
        setAttachments(data.attachments || []);
      }
    } catch (err) {
      console.error(err);
    }
  }

  const handleEditClick = (product: Product) => {
    setSelectedProduct(product);
    setIsEditMode(true);
    setFormData({
      name: product.name || "",
      famous_name: product.famous_name || "",
      grade: product.grade || "",
      status: product.status || "Active",
      status_from: product.status_from ? new Date(product.status_from).toISOString().split('T')[0] : "",
      status_to: product.status_to ? new Date(product.status_to).toISOString().split('T')[0] : "",
      price: product.price || 0,
      price_given_by: product.price_given_by || "Manufacturer",
      domestic_tax: product.domestic_tax || 0,
      overseas_tax: product.overseas_tax || 0,
      parameters: "",
      description: product.description || "",
      spec_list: product.parameters ? Object.entries(product.parameters).map(([k, v]) => ({ key: k, value: String(v) })) : []
    });
    setIsModalOpen(true);
  };

  const handleSubmit = async (e: React.SyntheticEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!formData.name) return alert("Product name is required");

    setSubmitting(true);
    try {
      const url = isEditMode && selectedProduct
        ? `${process.env.NEXT_PUBLIC_API_BASE}/api/products/${selectedProduct.id}`
        : `${process.env.NEXT_PUBLIC_API_BASE}/api/products`;

      const method = isEditMode ? "PUT" : "POST";
      const specs: Record<string, any> = {};
      formData.spec_list.forEach(s => { if (s.key.trim()) specs[s.key] = s.value; });

      let res;
      if (isEditMode && !files) {
        res = await fetch(url, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            ...formData,
            parameters: specs
          }),
        });
      } else {
        const formDataToSend = new FormData();
        formDataToSend.append("name", formData.name);
        formDataToSend.append("famous_name", formData.famous_name);
        formDataToSend.append("grade", formData.grade);
        formDataToSend.append("status", formData.status);
        formDataToSend.append("status_from", formData.status_from);
        formDataToSend.append("status_to", formData.status_to);
        formDataToSend.append("parameters", JSON.stringify(specs));
        formDataToSend.append("description", formData.description);
        formDataToSend.append("price", formData.price.toString());
        formDataToSend.append("price_given_by", formData.price_given_by);
        formDataToSend.append("domestic_tax", formData.domestic_tax.toString());
        formDataToSend.append("overseas_tax", formData.overseas_tax.toString());

        if (files) {
          for (let i = 0; i < files.length; i++) {
            formDataToSend.append("attachments", files[i]);
          }
        }
        res = await fetch(url, {
          method: method,
          body: formDataToSend,
        });
      }

      if (res.ok) {
        alert(isEditMode ? "Product updated successfully!" : "Product created successfully!");
        setIsModalOpen(false);
        setIsEditMode(false);
        setSelectedProduct(null);
        setFormData({
          name: "",
          famous_name: "",
          grade: "",
          status: "Active",
          status_from: "",
          status_to: "",
          parameters: "",
          description: "",
          price: 0,
          price_given_by: "Manufacturer",
          domestic_tax: 0,
          overseas_tax: 0,
          spec_list: []
        });
        setFiles(null);
        fetchProducts(page);
      } else {
        alert("Failed to " + (isEditMode ? "update" : "create") + " product");
      }
    } catch (err) {
      console.error(err);
      alert("Error submitting form");
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteProduct = async (id: number) => {
    if (!confirm("Delete this product and all attachments?")) return;

    try {
      const res = await fetch(`${process.env.NEXT_PUBLIC_API_BASE}/api/products/${id}`, {
        method: "DELETE",
      });
      if (res.ok) {
        alert("Product deleted");
        fetchProducts(page);
      } else {
        alert("Failed to delete product");
      }
    } catch (err) {
      console.error(err);
      alert("Error deleting product");
    }
  };

  const handleDeleteAttachment = async (productId: number, attId: number) => {
    if (!confirm("Delete this attachment?")) return;

    try {
      const res = await fetch(
        `${process.env.NEXT_PUBLIC_API_BASE}/api/products/${productId}/attachments/${attId}`,
        { method: "DELETE" }
      );
      if (res.ok) {
        alert("Attachment deleted");
        fetchProductDetail(productId);
      } else {
        alert("Failed to delete attachment");
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handleSendDailyRates = async () => {
    if (!confirm("Are you sure you want to send today's rates to ALL customers?")) return;

    setSendingRates(true);
    try {
      const res = await fetch(`${process.env.NEXT_PUBLIC_API_BASE}/api/products/send-daily-rates`, {
        method: "POST",
      });

      if (res.ok) {
        const data = await res.json();
        alert(`Success: ${data.message || "Daily rates sent to all customers!"}`);
      } else {
        const errorData = await res.json();
        alert(`Error: ${errorData.error || "Failed to send daily rates"}`);
      }
    } catch (err) {
      console.error(err);
      alert("Error sending daily rates");
    } finally {
      setSendingRates(false);
    }
  };

  const formatPeriod = (from?: string, to?: string) => {
    if (!from) return "—";
    const fromStr = new Date(from).toLocaleDateString();
    const toStr = to ? new Date(to).toLocaleDateString() : "Open";
    return `${fromStr} - ${toStr}`;
  };

  return (
    <div>
      <PageBreadcrumb pageTitle="Product Master Data" />

      <div className="space-y-6">
        <ComponentCard title="Product Management">
          <div className="mb-4 flex justify-end items-center gap-2">
            <input
              id="excel-upload"
              type="file"
              accept=".xlsx,.xls,.csv"
              onChange={async (e) => {
                const file = e.target.files?.[0];
                if (!file) return;
                if (!confirm('Upload product file? This will insert records.')) return;
                const fd = new FormData();
                fd.append('file', file);
                try {
                  const res = await fetch(`${process.env.NEXT_PUBLIC_API_BASE}/api/products/upload-excel`, {
                    method: 'POST',
                    body: fd,
                  });
                  const data = await res.json();
                  if (res.ok) {
                    alert(`Upload completed. Inserted: ${data.inserted}, Failed: ${data.failed.length}`);
                    fetchProducts(1);
                  } else {
                    alert(`Upload failed: ${data.error || JSON.stringify(data)}`);
                  }
                } catch (err) {
                  console.error(err);
                  alert('Error uploading file');
                } finally {
                  (document.getElementById('excel-upload') as HTMLInputElement).value = '';
                }
              }}
              className="hidden"
            />
            <label htmlFor="excel-upload" className="inline-flex items-center px-3 py-2 rounded border border-gray-200 hover:bg-gray-50 cursor-pointer text-sm">
              Upload Excel
            </label>
            <Button size="sm" variant="outline" onClick={async () => {
              try {
                const res = await fetch(`${process.env.NEXT_PUBLIC_API_BASE}/api/products/export`);
                if (!res.ok) {
                  const err = await res.json();
                  return alert('Export failed: ' + (err.error || JSON.stringify(err)));
                }
                const blob = await res.blob();
                const url = globalThis.URL.createObjectURL(blob);
                const a = document.createElement('a');
                a.href = url;
                a.download = `products_export_${Date.now()}.xlsx`;
                document.body.appendChild(a);
                a.click();
                a.remove();
                globalThis.URL.revokeObjectURL(url);
              } catch (e) {
                console.error(e);
                alert('Export failed');
              }
            }}>
              Export to Excel
            </Button>
            <Button size="sm" variant="secondary" onClick={handleSendDailyRates} disabled={sendingRates}>
              {sendingRates ? "Sending..." : "📢 Send Daily Rates"}
            </Button>
            <Button size="sm" startIcon={<PlusIcon />} onClick={() => {
              setIsEditMode(false);
              setSelectedProduct(null);
              setFormData({
                name: "",
                famous_name: "",
                grade: "",
                status: "Active",
                status_from: "",
                status_to: "",
                parameters: "",
                description: "",
                price: 0,
                price_given_by: "Manufacturer",
                domestic_tax: 0,
                overseas_tax: 0,
                spec_list: [],
              });
              setIsModalOpen(true);
            }}>
              Add Product
            </Button>
          </div>

          {loading && (
            <div className="flex flex-col items-center justify-center py-16 text-gray-500">
              <Loader size="md" />
              <p className="mt-4 text-sm">Loading Products...</p>
            </div>
          )}
          {!loading && products.length === 0 && (
            <div className="text-center py-10 text-gray-500">No products found</div>
          )}
          {!loading && products.length > 0 && (
            <>
              <div className="overflow-x-auto rounded-lg border border-gray-200 dark:border-gray-800">
                <table className="w-full">
                  <thead className="bg-gray-50 dark:bg-gray-900 border-b border-gray-200 dark:border-gray-800">
                    <tr className="text-left text-sm font-medium text-gray-700 dark:text-white">
                      <th className="px-4 py-3">Name</th>
                      <th className="px-4 py-3">Famous Name</th>
                      <th className="px-4 py-3">Grade</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-4 py-3">Price (/MT)</th>
                      <th className="px-4 py-3">Status Period</th>
                      <th className="px-4 py-3">Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {products.map((product) => (
                      <tr
                        key={product.id}
                        className="border-b border-gray-100 dark:border-gray-800 hover:bg-gray-50 dark:hover:bg-gray-900"
                      >
                        <td className="px-4 py-3 text-sm font-medium text-gray-800 dark:text-white">
                          {product.name}
                        </td>
                        <td className="px-4 py-3 text-sm text-gray-600 dark:text-gray-400">
                          {product.famous_name || "—"}
                        </td>
                        <td className="px-4 py-3 text-sm text-gray-600 dark:text-gray-400">
                          {product.grade || "—"}
                        </td>
                        <td className="px-4 py-3 text-sm">
                          <span
                            className={`inline-block px-2 py-1 rounded text-xs font-medium ${product.status === "Active"
                              ? "bg-green-100 text-green-700 dark:bg-green-900 dark:text-green-300"
                              : "bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-300"
                              }`}
                          >
                            {product.status}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-sm">
                          <span className="font-bold text-gray-900 dark:text-white">
                            ₹{product.price?.toLocaleString() || "0"}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-sm text-gray-600 dark:text-gray-400">
                          {formatPeriod(product.status_from, product.status_to)}
                        </td>
                        <td className="px-4 py-3 text-sm flex gap-2">
                          <button
                            onClick={() => {
                              fetchProductDetail(product.id);
                              setIsDetailModalOpen(true);
                            }}
                            className="inline-flex items-center justify-center p-2 rounded text-blue-600 hover:bg-blue-50"
                            title="View Details"
                          >
                            View
                          </button>
                          <button
                            onClick={() => handleEditClick(product)}
                            className="inline-flex items-center justify-center p-2 rounded text-emerald-600 hover:bg-emerald-50 ml-3"
                            title="Edit"
                          >
                            Edit
                          </button>
                          <button
                            onClick={() => handleDeleteProduct(product.id)}
                            className="inline-flex items-center justify-center p-2 rounded text-red-600 hover:bg-red-50 ml-3"
                            title="Delete"
                          >
                            <TrashBinIcon className="w-4 h-4" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="mt-6 flex items-center justify-between">
                <div className="text-sm text-gray-600 dark:text-gray-400">
                  Showing {(page - 1) * limit + 1} to {Math.min(page * limit, totalCount)} of {totalCount} products
                </div>
                <div className="flex gap-2">
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => setPage(Math.max(1, page - 1))}
                    disabled={page === 1}
                  >
                    Previous
                  </Button>
                  <div className="flex items-center gap-1">
                    {Array.from({ length: totalPages }, (_, i) => i + 1).map((p) => (
                      <button
                        key={p}
                        onClick={() => setPage(p)}
                        className={`px-3 py-1 rounded text-sm font-medium transition ${p === page
                          ? "bg-blue-600 text-white"
                          : "bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-300 hover:bg-gray-200"
                          }`}
                      >
                        {p}
                      </button>
                    ))}
                  </div>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => setPage(Math.min(totalPages, page + 1))}
                    disabled={page === totalPages}
                  >
                    Next
                  </Button>
                </div>
              </div>
            </>
          )}
        </ComponentCard>
      </div>

      {/* Create/Edit Modal */}
      <Modal isOpen={isModalOpen} onClose={() => {
        setIsModalOpen(false);
        setIsEditMode(false);
      }} className="max-w-2xl">
        <div className="p-6">
          <h3 className="text-lg font-semibold mb-4 text-gray-800 dark:text-white">
            {isEditMode ? "Edit Product" : "Add Product"}
          </h3>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label>Product Name *</Label>
                <Input
                  type="text"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  placeholder="e.g. Widget A"
                />
              </div>
              <div>
                <Label>Famous Name</Label>
                <Input
                  type="text"
                  value={formData.famous_name}
                  onChange={(e) => setFormData({ ...formData, famous_name: e.target.value })}
                  placeholder="Common name"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label>Grade</Label>
                <Input
                  type="text"
                  value={formData.grade}
                  onChange={(e) => setFormData({ ...formData, grade: e.target.value })}
                  placeholder="e.g. Premium, Standard"
                />
              </div>
              <div>
                <Label>Status</Label>
                <select
                  value={formData.status}
                  onChange={(e) => setFormData({ ...formData, status: e.target.value as "Active" | "Inactive" })}
                  className="w-full rounded border border-gray-300 p-2 bg-white dark:bg-gray-800 dark:border-gray-700"
                >
                  <option value="Active">Active</option>
                  <option value="Inactive">Inactive</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label>Status From</Label>
                <Input
                  type="date"
                  value={formData.status_from}
                  onChange={(e) => setFormData({ ...formData, status_from: e.target.value })}
                />
              </div>
              <div>
                <Label>Price Given By</Label>
                <select
                  value={formData.price_given_by}
                  onChange={(e) => setFormData({ ...formData, price_given_by: e.target.value })}
                  className="w-full rounded border border-gray-300 p-2 bg-white dark:bg-gray-800 dark:border-gray-700"
                >
                  <option value="Manufacturer">Manufacturer</option>
                  <option value="Market">Market</option>
                  <option value="Self">Self</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4">
              <div>
                <Label>Status To</Label>
                <Input
                  type="date"
                  value={formData.status_to}
                  onChange={(e) => setFormData({ ...formData, status_to: e.target.value })}
                />
              </div>
            </div>

            <div>
              <Label>Description</Label>
              <textarea
                value={formData.description}
                onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                placeholder="Product details..."
                rows={3}
                className="w-full rounded border border-gray-300 p-2 bg-white dark:bg-gray-800 dark:border-gray-700"
              />
            </div>

            <div className="grid grid-cols-3 gap-4">
               <div>
                  <Label>Price Per MT (Ex)*</Label>
                  <Input
                    type="number"
                    value={formData.price}
                    onChange={(e) => setFormData({ ...formData, price: Number(e.target.value) })}
                    placeholder="e.g. 45000"
                  />
               </div>
               <div>
                  <Label>Domestic Tax (%)</Label>
                  <Input
                    type="number"
                    value={formData.domestic_tax}
                    onChange={(e) => setFormData({ ...formData, domestic_tax: Number(e.target.value) })}
                    placeholder="e.g. 18"
                  />
               </div>
               <div>
                  <Label>Overseas Tax (%)</Label>
                  <Input
                    type="number"
                    value={formData.overseas_tax}
                    onChange={(e) => setFormData({ ...formData, overseas_tax: Number(e.target.value) })}
                    placeholder="e.g. 5"
                  />
               </div>
            </div>

            <div className="border-t border-gray-100 dark:border-gray-700 pt-4">
              <div className="flex items-center justify-between mb-2">
                <Label>Quality Parameters / Specifications</Label>
                <Button size="sm" variant="outline" type="button" onClick={() => setFormData({ ...formData, spec_list: [...formData.spec_list, { key: "", value: "" }] })}>
                  + Add Spec
                </Button>
              </div>
              <div className="space-y-2 max-h-40 overflow-y-auto pr-1">
                {formData.spec_list.map((spec, sidx) => (
                  <div key={sidx} className="flex gap-2 items-center animate-in fade-in slide-in-from-left-2 duration-200">
                    <Input 
                      placeholder="e.g. Protein" 
                      value={spec.key} 
                      onChange={(e) => {
                        const newList = [...formData.spec_list];
                        newList[sidx].key = e.target.value;
                        setFormData({ ...formData, spec_list: newList });
                      }} 
                    />
                    <Input 
                      placeholder="e.g. 46%" 
                      value={spec.value} 
                      onChange={(e) => {
                        const newList = [...formData.spec_list];
                        newList[sidx].value = e.target.value;
                        setFormData({ ...formData, spec_list: newList });
                      }} 
                    />
                    <button type="button" onClick={() => setFormData({ ...formData, spec_list: formData.spec_list.filter((_, i) => i !== sidx) })} className="text-red-500 hover:text-red-700 p-1">
                      <TrashBinIcon className="w-4 h-4" />
                    </button>
                  </div>
                ))}
                {formData.spec_list.length === 0 && <p className="text-xs text-gray-400 italic">No custom specs added yet.</p>}
              </div>
            </div>

            <div>
              <Label>Attachments (Images/Documents)</Label>
              <input
                type="file"
                multiple
                onChange={(e) => setFiles(e.target.files)}
                className="w-full text-sm text-gray-500 file:mr-4 file:py-2 file:px-4 file:rounded file:border-0 file:bg-blue-50 file:text-blue-700 hover:file:bg-blue-100 dark:file:bg-gray-700 dark:file:text-white"
              />
            </div>

            <div className="flex justify-end gap-3 mt-6">
              <Button type="button" variant="outline" onClick={() => setIsModalOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={submitting}>
                {submitting 
                  ? (isEditMode ? "Updating..." : "Creating...") 
                  : (isEditMode ? "Update Product" : "Create Product")}
              </Button>
            </div>
          </form>
        </div>
      </Modal>

      {/* Detail Modal */}
      <Modal isOpen={isDetailModalOpen} onClose={() => setIsDetailModalOpen(false)} className="max-w-2xl">
        <div className="p-6">
          {selectedProduct ? (
            <>
              <h3 className="text-lg font-semibold mb-4 text-gray-800 dark:text-white">{selectedProduct.name}</h3>

              <div className="space-y-4 mb-6">
                <div className="grid grid-cols-2 gap-4">
                   <div>
                    <p className="text-sm text-gray-500">Famous Name</p>
                    <p className="text-gray-800 dark:text-white">{selectedProduct.famous_name || "—"}</p>
                  </div>
                  <div>
                    <p className="text-sm text-gray-500">Grade</p>
                    <p className="text-gray-800 dark:text-white">{selectedProduct.grade || "—"}</p>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <p className="text-sm text-gray-500">Status</p>
                    <span
                      className={`inline-block px-2 py-1 rounded text-xs font-medium ${selectedProduct.status === "Active"
                        ? "bg-green-100 text-green-700"
                        : "bg-gray-100 text-gray-700"
                        }`}
                    >
                      {selectedProduct.status}
                    </span>
                  </div>
                  <div>
                    <p className="text-sm text-gray-500">Period</p>
                    <p className="text-gray-800 dark:text-white">
                      {formatPeriod(selectedProduct.status_from, selectedProduct.status_to)}
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <p className="text-sm text-gray-500">Price Given By</p>
                    <p className="text-gray-800 dark:text-white">{selectedProduct.price_given_by || "Manufacturer"}</p>
                  </div>
                  <div>
                    <p className="text-sm text-gray-500">Market Price (/MT)</p>
                    <p className="text-lg font-bold text-green-600 dark:text-green-400">₹{selectedProduct.price?.toLocaleString() || "0"}</p>
                  </div>
                </div>

                {selectedProduct.description && (
                  <div>
                    <p className="text-sm text-gray-500">Description</p>
                    <p className="text-gray-800 dark:text-white">{selectedProduct.description}</p>
                  </div>
                )}

                {selectedProduct.parameters && Object.keys(selectedProduct.parameters).length > 0 && (
                  <div>
                    <p className="text-sm font-semibold text-gray-700 dark:text-gray-300 mb-2">Specifications</p>
                    <div className="grid grid-cols-2 gap-2">
                      {Object.entries(selectedProduct.parameters).map(([k, v]) => (
                        <div key={k} className="flex justify-between bg-gray-50 dark:bg-gray-800 p-2 rounded-lg border border-gray-100 dark:border-gray-700">
                          <span className="text-xs text-gray-500 font-medium uppercase">{k}</span>
                          <span className="text-sm font-bold text-gray-800 dark:text-white">{String(v)}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {/* Attachments Section */}
              {attachments.length > 0 && (
                <div className="border-t border-gray-200 dark:border-gray-700 pt-4">
                  <h4 className="font-semibold text-gray-800 dark:text-white mb-3">Attachments ({attachments.length})</h4>
                  <div className="space-y-2">
                    {attachments.map((att) => (
                      <div
                        key={att.id}
                        className="flex items-center justify-between p-2 bg-gray-50 dark:bg-gray-800 rounded"
                      >
                       <div className="flex-1">
                          <p className="text-sm text-gray-800 dark:text-white">{att.file_name}</p>
                          <p className="text-xs text-gray-500">
                             {(att.file_size / 1024).toFixed(1)} KB
                          </p>
                        </div>
                        <div className="flex gap-2">
                          <a
                            href={`${process.env.NEXT_PUBLIC_API_BASE}/api/products/${selectedProduct.id}/attachments/${att.id}/download`}
                            className="inline-flex items-center justify-center p-2 rounded text-blue-600 hover:bg-blue-50"
                            title="Download"
                            download
                          >
                            <DownloadIcon className="w-4 h-4" />
                          </a>
                          <button
                            onClick={() => handleDeleteAttachment(selectedProduct.id, att.id)}
                            className="inline-flex items-center justify-center p-2 rounded text-red-600 hover:bg-red-50 ml-3"
                            title="Delete"
                          >
                            <TrashBinIcon className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="flex justify-end gap-3 mt-6">
                <Button type="button" variant="outline" onClick={() => setIsDetailModalOpen(false)}>
                  Close
                </Button>
              </div>
            </>
          ) : null}
        </div>
      </Modal>
    </div>
  );
}
