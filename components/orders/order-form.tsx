"use client";

import { useState, useCallback } from "react";
import { useRouter } from "next/navigation";
import dynamic from "next/dynamic";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Loader2, MapPin } from "lucide-react";
import { JalaliDatePicker } from "@/components/ui/jalali-date-picker";
import { ordersApi } from "@/lib/api-client";
import { getTomorrowGregorian } from "@/lib/date-utils";
import "@neshan-maps-platform/mapbox-gl/dist/NeshanMapboxGl.css";

// Dynamically import the Neshan map with SSR disabled
const NeshanMapDynamic = dynamic(
  () =>
    import("@neshan-maps-platform/mapbox-gl-react").then(
      (mod) => mod.MapComponent,
    ),
  {
    ssr: false,
    loading: () => (
      <div className="w-full h-[400px] bg-muted rounded-lg flex items-center justify-center">
        <div className="text-center">
          <Loader2 className="h-8 w-8 animate-spin text-primary mx-auto mb-2" />
          <p className="text-sm text-muted-foreground">
            در حال بارگذاری نقشه...
          </p>
        </div>
      </div>
    ),
  },
);

interface OrderFormData {
  delivery_latitude: number;
  delivery_longitude: number;
  customer_name: string;
  customer_phone: string;
  delivery_address: string;
  delivery_date: string; // YYYY-MM-DD
  delivery_time_window_start: string; // HH:mm:ss
  delivery_time_window_end: string; // HH:mm:ss
  weight_kg: string;
  volume_m3: string;
}

interface OrderFormProps {
  onSuccess?: () => void;
}

export function OrderForm({ onSuccess }: OrderFormProps) {
  const router = useRouter();
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const tomorrowDate = getTomorrowGregorian(); // Default to tomorrow

  const [formData, setFormData] = useState<OrderFormData>({
    delivery_latitude: 0,
    delivery_longitude: 0,
    customer_name: "",
    customer_phone: "",
    delivery_address: "",
    delivery_date: tomorrowDate,
    delivery_time_window_start: "08:00:00", // Working hours: 8 AM
    delivery_time_window_end: "16:00:00", // Working hours: 4 PM
    weight_kg: "",
    volume_m3: "",
  });

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    if (name === "delivery_date") {
      // Ensure it's in YYYY-MM-DD format
      setFormData((prev) => ({ ...prev, [name]: value }));
    } else if (name === "delivery_time_window_start" || name === "delivery_time_window_end") {
      // Extract time portion and format as HH:mm:ss
      const timePart = value.split("T")[1] || value;
      setFormData((prev) => ({ ...prev, [name]: timePart || value }));
    } else {
      setFormData((prev) => ({ ...prev, [name]: value }));
    }
  };

  // When the Neshan map instance is ready, attach a click listener
  const handleMapReady = useCallback((map: any) => {
    if (!map) return;

    // Import Marker class dynamically
    import("@neshan-maps-platform/mapbox-gl").then((nmp) => {
      let currentMarker: any = null;

      map.on("click", (e: any) => {
        const { lng, lat } = e.lngLat;

        // Remove previous marker
        if (currentMarker) {
          currentMarker.remove();
        }

        // Add new marker
        currentMarker = new nmp.default.Marker()
          .setLngLat([lng, lat])
          .addTo(map);

        // Update form state with selected coordinates
        setFormData((prev) => ({
          ...prev,
          delivery_longitude: lng,
          delivery_latitude: lat,
        }));
      });
    });
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setIsLoading(true);

    try {
      await ordersApi.createOrder({
        customer_name: formData.customer_name,
        customer_phone: formData.customer_phone,
        delivery_address: formData.delivery_address,
        delivery_latitude: formData.delivery_latitude,
        delivery_longitude: formData.delivery_longitude,
        delivery_date: formData.delivery_date,
        weight_kg: parseFloat(formData.weight_kg),
        volume_m3: parseFloat(formData.volume_m3),
        delivery_time_window_start: formData.delivery_time_window_start,
        delivery_time_window_end: formData.delivery_time_window_end,
      });

      // Reset form
      const newTomorrow = getTomorrowGregorian();
      setFormData({
        delivery_latitude: 0,
        delivery_longitude: 0,
        customer_name: "",
        customer_phone: "",
        delivery_address: "",
        delivery_date: newTomorrow,
        delivery_time_window_start: "08:00:00",
        delivery_time_window_end: "16:00:00",
        weight_kg: "",
        volume_m3: "",
      });

      onSuccess?.();
      router.push("/orders");
    } catch (err) {
      setError(err instanceof Error ? err.message : "خطای نامشخص");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      {error && (
        <Card className="p-4 bg-destructive/10 border-destructive">
          <p className="text-sm text-destructive">{error}</p>
        </Card>
      )}

      {/* Customer Info */}
      <Card className="p-6">
        <h2 className="text-lg font-semibold text-foreground mb-4">
          اطلاعات مشتری
        </h2>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <Label htmlFor="customer_name" className="text-sm font-medium">
              نام و نام خانوادگی
            </Label>
            <Input
              id="customer_name"
              name="customer_name"
              value={formData.customer_name}
              onChange={handleChange}
              placeholder="نام کامل مشتری"
              required
              className="mt-2"
            />
          </div>
          <div>
            <Label htmlFor="customer_phone" className="text-sm font-medium">
              شماره تماس
            </Label>
            <Input
              id="customer_phone"
              name="customer_phone"
              type="tel"
              value={formData.customer_phone}
              onChange={handleChange}
              placeholder="09xxxxxxxxx"
              required
              className="mt-2"
            />
          </div>
        </div>
      </Card>

      {/* Delivery Details */}
      <Card className="p-6">
        <h2 className="text-lg font-semibold text-foreground mb-4">
          جزئیات ارسال
        </h2>
        <div className="space-y-4">
          <div>
            <Label htmlFor="delivery_address" className="text-sm font-medium">
              آدرس تحویل
            </Label>
            <Input
              id="delivery_address"
              name="delivery_address"
              value={formData.delivery_address}
              onChange={handleChange}
              placeholder="آدرس کامل تحویل"
              required
              className="mt-2"
            />
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <Label htmlFor="delivery_date" className="text-sm font-medium">
                تاریخ تحویل
              </Label>
              <div className="mt-2">
                <JalaliDatePicker
                  id="delivery_date"
                  value={formData.delivery_date}
                  onChange={(iso) =>
                    setFormData((prev) => ({ ...prev, delivery_date: iso }))
                  }
                  min={tomorrowDate}
                />
              </div>
            </div>
            <div></div>
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <Label htmlFor="weight_kg" className="text-sm font-medium">
                وزن (کیلوگرم)
              </Label>
              <Input
                id="weight_kg"
                name="weight_kg"
                type="number"
                value={formData.weight_kg}
                onChange={handleChange}
                placeholder="0"
                step="0.01"
                required
                className="mt-2"
              />
            </div>
            <div>
              <Label htmlFor="volume_m3" className="text-sm font-medium">
                حجم (متر مکعب)
              </Label>
              <Input
                id="volume_m3"
                name="volume_m3"
                type="number"
                value={formData.volume_m3}
                onChange={handleChange}
                placeholder="0"
                step="0.01"
                required
                className="mt-2"
              />
            </div>
          </div>
          <div className="space-y-2">
            <h3 className="text-sm font-medium text-foreground">پنجره زمانی تحویل (ساعات کاری: ۸ صبح تا ۴ عصر)</h3>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <Label
                  htmlFor="delivery_time_window_start"
                  className="text-sm font-medium"
                >
                  ساعت شروع تحویل
                </Label>
                <Input
                  id="delivery_time_window_start"
                  name="delivery_time_window_start"
                  type="time"
                  value={formData.delivery_time_window_start.substring(0, 5)}
                  onChange={(e) => {
                    const time = e.target.value;
                    setFormData((prev) => ({
                      ...prev,
                      delivery_time_window_start: `${time}:00`,
                    }));
                  }}
                  required
                  className="mt-2"
                  min="08:00"
                  max="16:00"
                />
              </div>
              <div>
                <Label
                  htmlFor="delivery_time_window_end"
                  className="text-sm font-medium"
                >
                  ساعت پایان تحویل
                </Label>
                <Input
                  id="delivery_time_window_end"
                  name="delivery_time_window_end"
                  type="time"
                  value={formData.delivery_time_window_end.substring(0, 5)}
                  onChange={(e) => {
                    const time = e.target.value;
                    setFormData((prev) => ({
                      ...prev,
                      delivery_time_window_end: `${time}:00`,
                    }));
                  }}
                  required
                  className="mt-2"
                  min="08:00"
                  max="16:00"
                />
              </div>
            </div>
          </div>
        </div>
      </Card>

      {/* Map Section */}
      <Card className="p-6">
        <div className="flex items-center gap-2 mb-4">
          <MapPin className="h-5 w-5 text-primary" />
          <h2 className="text-lg font-semibold text-foreground">
            انتخاب مقصد روی نقشه
          </h2>
        </div>
        <p className="text-sm text-muted-foreground mb-4">
          روی نقشه کلیک کنید تا مقصد تحویل مشخص شود
        </p>
        <div
          style={{ width: "100%", height: "400px" }}
          className="border border-border"
        >
          <NeshanMapDynamic
            options={{
              mapKey: process.env.NEXT_PUBLIC_NESHAN_MAPS_API_KEY || "",
              mapType: "neshanVector" as any,
              center: [51.389, 35.6892],
              zoom: 12,
            }}
            mapSetter={handleMapReady}
            style={{ width: "100%", height: "100%" }}
          />
        </div>
        {formData.delivery_latitude !== 0 && (
          <div className="mt-3 p-3 bg-muted rounded-lg">
            <p className="text-sm text-foreground">
              <span className="font-semibold">مختصات انتخاب شده: </span>
              {formData.delivery_latitude.toFixed(6)},{" "}
              {formData.delivery_longitude.toFixed(6)}
            </p>
          </div>
        )}
      </Card>

      {/* Buttons */}
      <div className="flex gap-3 justify-end">
        <Button
          variant="outline"
          type="button"
          onClick={() => router.back()}
          disabled={isLoading}
        >
          انصراف
        </Button>
        <Button
          type="submit"
          className="bg-primary hover:bg-primary/90"
          disabled={isLoading}
        >
          {isLoading ? (
            <>
              <Loader2 className="h-4 w-4 ml-2 animate-spin" />
              درحال ثبت...
            </>
          ) : (
            "ثبت سفارش"
          )}
        </Button>
      </div>
    </form>
  );
}
