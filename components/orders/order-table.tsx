"use client";

import { useState, useEffect } from "react";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { ChevronLeft, ChevronRight, Eye, Trash2, Loader2 } from "lucide-react";
import { ordersApi, Order } from "@/lib/api-client";

const statusLabels = {
  pending: { label: "در انتظار", color: "bg-primary/10 text-primary" },
  assigned: { label: "تخصیص داده شده", color: "bg-success/10 text-success" },
  delivered: { label: "تحویل شده", color: "bg-success/10 text-success" },
  cancelled: { label: "لغو شده", color: "bg-destructive/10 text-destructive" },
};

export function OrderTable() {
  const [currentPage, setCurrentPage] = useState(1);
  const [searchTerm, setSearchTerm] = useState("");
  const [orders, setOrders] = useState<Order[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const itemsPerPage = 10;

  useEffect(() => {
    const fetchOrders = async () => {
      try {
        setIsLoading(true);
        const response = await ordersApi.listOrders();
        setOrders(Array.isArray(response) ? response : response.items || []);
        setError(null);
      } catch (err) {
        console.error("خطا در دریافت سفارش‌ها:", err);
        setError(err instanceof Error ? err.message : "خطای نامشخص");
      } finally {
        setIsLoading(false);
      }
    };

    fetchOrders();
    // Refresh data every 10 seconds
    const interval = setInterval(fetchOrders, 10000);
    return () => clearInterval(interval);
  }, []);

  const filteredOrders = orders.filter(
    (order) =>
      order.customer_name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      order.id.includes(searchTerm) ||
      (order.customer_phone?.includes(searchTerm) ?? false),
  );

  const totalPages = Math.ceil(filteredOrders.length / itemsPerPage);
  const startIndex = (currentPage - 1) * itemsPerPage;
  const paginatedOrders = filteredOrders.slice(
    startIndex,
    startIndex + itemsPerPage,
  );

  const deleteOrder = async (orderId: string) => {
    if (!confirm("آیا مطمئن هستید که می‌خواهید این سفارش را حذف کنید؟")) {
      return;
    }
    try {
      await ordersApi.deleteOrder(orderId);
      setOrders((prev) => prev.filter((o) => o.id !== orderId));
    } catch (err) {
      alert(err instanceof Error ? err.message : "خطا در حذف سفارش");
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex gap-2">
        <Input
          placeholder="جستجو بر اساس نام، شناسه یا شماره تماس..."
          value={searchTerm}
          onChange={(e) => {
            setSearchTerm(e.target.value);
            setCurrentPage(1);
          }}
          className="flex-1"
        />
      </div>

      {error && (
        <Card className="p-4 bg-destructive/10 border-destructive">
          <p className="text-sm text-destructive">{error}</p>
        </Card>
      )}

      <Card className="overflow-hidden">
        {isLoading ? (
          <div className="flex items-center justify-center p-8">
            <Loader2 className="h-6 w-6 animate-spin text-primary" />
          </div>
        ) : paginatedOrders.length === 0 ? (
          <div className="p-8 text-center">
            <p className="text-muted-foreground">هیچ سفارشی یافت نشد</p>
          </div>
        ) : (
          <Table>
            <TableHeader>
              <TableRow className="bg-muted">
                <TableHead className="text-right">شناسه</TableHead>
                <TableHead className="text-right">نام مشتری</TableHead>
                <TableHead className="text-right">شماره تماس</TableHead>
                <TableHead className="text-right">مقصد</TableHead>
                <TableHead className="text-center">وزن</TableHead>
                <TableHead className="text-center">حجم</TableHead>
                <TableHead className="text-right">بازه تحویل</TableHead>
                <TableHead className="text-center">وضعیت</TableHead>
                <TableHead className="text-center">عملیات</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {paginatedOrders.map((order) => {
                const statusInfo = statusLabels[order.status] || {
                  label: order.status || "نامشخص",
                  color: "bg-gray-100 text-gray-800",
                };
                
                // Parse time windows - they come as HH:mm:ss from backend
                const formatTime = (timeStr: string) => {
                  if (!timeStr) return "---";
                  // If it's HH:mm:ss format, just extract HH:mm
                  if (timeStr.includes(":")) {
                    return timeStr.substring(0, 5);
                  }
                  return timeStr;
                };

                return (
                  <TableRow key={order.id} className="hover:bg-muted/50">
                    <TableCell className="font-medium text-foreground">
                      {order.id.slice(0, 8)}
                    </TableCell>
                    <TableCell className="text-foreground">
                      {order.customer_name}
                    </TableCell>
                    <TableCell className="text-foreground text-sm">
                      {order.customer_phone || "---"}
                    </TableCell>
                    <TableCell className="text-foreground text-sm max-w-xs truncate">
                      {order.delivery_address}
                    </TableCell>
                    <TableCell className="text-center text-foreground text-sm">
                      {order.weight_kg} کیلو
                    </TableCell>
                    <TableCell className="text-center text-foreground text-sm">
                      {order.volume_m3} متر
                    </TableCell>
                    <TableCell className="text-right text-sm text-foreground">
                      {formatTime(order.delivery_time_window_start)} -{" "}
                      {formatTime(order.delivery_time_window_end)}
                    </TableCell>
                    <TableCell>
                      <span
                        className={`inline-flex items-center px-3 py-1 rounded-full text-xs font-semibold ${statusInfo.color}`}
                      >
                        {statusInfo.label}
                      </span>
                    </TableCell>
                    <TableCell>
                      <div className="flex gap-1 justify-center">
                        <Button variant="ghost" size="icon" className="h-8 w-8">
                          <Eye className="h-4 w-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8 text-destructive hover:text-destructive"
                          onClick={() => deleteOrder(order.id)}
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        )}
      </Card>

      <div className="flex items-center justify-between">
        <p className="text-sm text-muted-foreground">
          نمایش {startIndex + 1} تا{" "}
          {Math.min(startIndex + itemsPerPage, filteredOrders.length)} از{" "}
          {filteredOrders.length}
        </p>
        <div className="flex gap-2">
          <Button
            variant="outline"
            size="icon"
            onClick={() => setCurrentPage(Math.max(1, currentPage - 1))}
            disabled={currentPage === 1}
          >
            <ChevronRight className="h-4 w-4" />
          </Button>
          <span className="flex items-center px-3 text-sm">
            {currentPage} / {totalPages}
          </span>
          <Button
            variant="outline"
            size="icon"
            onClick={() =>
              setCurrentPage(Math.min(totalPages, currentPage + 1))
            }
            disabled={currentPage === totalPages}
          >
            <ChevronLeft className="h-4 w-4" />
          </Button>
        </div>
      </div>
    </div>
  );
}
                    </TableCell>
                    <TableCell>
                      <div className="flex gap-1 justify-center">
                        <Button variant="ghost" size="icon" className="h-8 w-8">
                          <Eye className="h-4 w-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8 text-destructive hover:text-destructive"
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        )}
      </Card>

      <div className="flex items-center justify-between">
        <p className="text-sm text-muted-foreground">
          نمایش {startIndex + 1} تا{" "}
          {Math.min(startIndex + itemsPerPage, filteredOrders.length)} از{" "}
          {filteredOrders.length}
        </p>
        <div className="flex gap-2">
          <Button
            variant="outline"
            size="icon"
            onClick={() => setCurrentPage(Math.max(1, currentPage - 1))}
            disabled={currentPage === 1}
          >
            <ChevronRight className="h-4 w-4" />
          </Button>
          <span className="flex items-center px-3 text-sm">
            {currentPage} / {totalPages}
          </span>
          <Button
            variant="outline"
            size="icon"
            onClick={() =>
              setCurrentPage(Math.min(totalPages, currentPage + 1))
            }
            disabled={currentPage === totalPages}
          >
            <ChevronLeft className="h-4 w-4" />
          </Button>
        </div>
      </div>
    </div>
  );
}
