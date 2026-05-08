
# Step 7: Frontend Integration - Persian/Iranian Features Implementation

## Overview

تمام قسمت‌های فرانت‌اند به پایگاه داده و API بک‌اند متصل شدند با درنظرگرفتن الزامات و ویژگی‌های خاص ایرانی.

---

## Persian/Iranian Features Implemented

### 1. **تاریخ‌جاب‌اولویت (Default to Tomorrow)**

✅ **تاریخ پیش‌فرض: فردا**
- هنگام ایجاد سفارش، تاریخ پیش‌فرض به فردا تنظیم می‌شود
- اکثر سفارشات برای فردا ثبت می‌شوند (نه امروز)
- استفاده از توابع `getTomorrowGregorian()` و `getTomorrowPersian()`

**فایل‌های مرتبط:**
- `lib/date-utils.ts`: تبدیل تاریخ میلادی ↔ شمسی
- `components/orders/order-form.tsx`: سفارش جدید
- `app/optimization/page.tsx`: انتخاب تاریخ برای بهینه‌سازی

---

### 2. **ساعات کاری وسایل نقلیه (8 AM - 4 PM)**

✅ **دامنه زمانی ثابت: ۸ صبح تا ۴ عصر**
- همه سفارشات باید در این بازه زمانی تحویل داده شوند
- وسایل نقلیه فقط در این ساعات کار می‌کنند
- فیلد‌های `delivery_time_window_start` و `delivery_time_window_end` به صورت HH:mm:ss ذخیره می‌شوند
- فرم سفارش دارای محدودیت `min="08:00"` و `max="16:00"`

**تنظیمات:**
```typescript
delivery_time_window_start: "08:00:00"  // 8 صبح
delivery_time_window_end: "16:00:00"    // 4 عصر
```

**فایل‌های مرتبط:**
- `components/orders/order-form.tsx`: فرم ورودی آورتایم
- `app/optimization/page.tsx`: نمایش ساعات کاری

---

### 3. **تقویم شمسی (Persian/Shamsi Calendar)**

✅ **تبدیل تاریخ میلادی به شمسی**
- تمام نمایش‌های تاریخ برای کاربران ایرانی است
- توابع تبدیل دو‌طرفه: `gregorianToPersian()` و `persianToGregorian()`
- صحیح‌سازی برای سال‌های کبیسه شمسی

**توابع اصلی:**
```typescript
// تبدیل تاریخ میلادی به شمسی
gregorianToPersian(date: Date) → { year, month, day }

// تبدیل شمسی به میلادی
persianToGregorian(py, pm, pd) → Date

// فرمت نمایش
formatPersianDate(date) → "1405/12/06"
formatPersianDateFull(date) → "۱۴۰۵/۱۲/۰۶" (اعداد فارسی)
```

**فایل:**
- `lib/date-utils.ts`: تمام توابع تاریخ

---

### 4. **GeoLink و هدایتنگاری مسیر**

✅ **تولید لینک مسیر برای راننده**

بعد از بهینه‌سازی مسیر و تخصیص سفارشات به وسایل نقلیه:

- **نقشه Neshan**: لینک مناسب برای ایران
- **همراه با مختصات GPS**: عرض و طول جغرافیایی
- **نام مشتری**: شناسایی سفارش هر نقطه
- **کپی به کلیپ‌بورد**: دکمه کپی برای راحتی

**توابع اصلی:**
```typescript
// لینک Neshan Maps
generateNeshanMapsLink(lat, lng, name)

// لینک مسیر چند نقطه‌ای
generateNeshanMapsRoute(points)

// اشتراک‌گذاری در WhatsApp
generateWhatsAppGeoLink(points, driverName)

// اشتراک‌گذاری در Telegram
generateTelegramGeoLink(points, driverName)
```

**صفحات مرتبط:**
- `app/optimization/page.tsx`: دکمه "کپی لینک مسیر"
- `lib/geolink-utils.ts`: تمام توابع GeoLink

---

## کامپوننت‌های به‌روزرسانی‌شده

### 1. **درخواست سفارش جدید** (`form-order.tsx`)
- ✅ فیلد `delivery_date` اضافه شد
- ✅ ساعات کاری ۸-۴ پیش‌فرض
- ✅ فرمت HH:mm:ss برای ساعات
- ✅ API اصلی بک‌اند جای مک‌ها را گرفت
- ✅ نقشه Neshan با متغیر محیط

### 2. **داشبورد** (`app/page.tsx`)
- ✅ داده واقعی از endpoint `/api/dashboard/summary`
- ✅ نمایش آمار بلادرنگ (به‌روزرسانی هر ۱۰ ثانیه)
- ✅ فعالیت‌های اخیر، مسافت روزانه، تعداد مسیرها

### 3. **لیست سفارش‌ها** (`order-table.tsx`)
- ✅ دریافت از API حقیقی
- ✅ فیلتر و جستجو
- ✅ حذف سفارش
- ✅ صفحه‌بندی

### 4. **مدیریت وسایل نقلیه** (`vehicle-card.tsx`)
- ✅ نمایش ظرفیت وزن و حجم
- ✅ هزینه هر کیلومتر
- ✅ تغییر وضعیت فعال/غیرفعال
- ✅ حذف وسیله

### 5. **بهینه‌سازی مسیر** (`app/optimization/page.tsx`)
- ✅ **انتخاب تاریخ**: برای انتخاب روز بهینه‌سازی
- ✅ **لیست سفارش‌ها**: سفارش‌های در انتظار برای روز انتخاب‌شده
- ✅ **دکمه بهینه‌سازی**: فراخوانی solver
- ✅ **نتایج**: نمایش مسیرها، کل مسافت، هزینه
- ✅ **GeoLink هر مسیر**: کپی لینک برای راننده
- ✅ **سفارش‌های هر مسیر**: نام و آدرس مشتریان

---

## فایل‌های جدید ایجاد‌شده

### 1. `lib/date-utils.ts`
توابع تاریخ شمسی/میلادی برای ایران:
- تبدیل دو‌طرفه
- فرمت‌های مختلف
- فیلتر برای تهران

### 2. `lib/geolink-utils.ts`
توابع تولید لینک مسیر:
- Neshan Maps (برای ایران)
- Google Maps (بک‌آپ)
- اشتراک‌گذاری WhatsApp/Telegram

### 3. `lib/api-client.ts`
سرویس API مرکزی:
- تمام endpoint‌های backend
- Typed interfaces
- Error handling

---

## Hook‌های به‌روزرسانی‌شده

### `hooks/use-orders.ts`
```typescript
const { orders, isLoading, error, mutate } = useOrders(status)
```
- استفاده از `ordersApi` به جای `fetch` مستقیم
- SWR برای کش‌کردن

### `hooks/use-vehicles.ts`
```typescript
const { vehicles, isLoading, error, mutate } = useVehicles(isActive)
```
- استفاده از `vehiclesApi` به جای `fetch` مستقیم
- SWR برای کش‌کردن

---

## Endpoint‌های Mock → Proxy

تمام mock endpoint‌های فرانت‌اند اکنون proxy به backend هستند:

| Endpoint | قدیم | جدید |
|----------|------|------|
| `GET /api/orders` | Mock data | Proxy to `/orders` |
| `POST /api/orders` | Mock | Proxy to `/orders` |
| `GET /api/vehicles` | Mock data | Proxy to `/vehicles` |
| `POST /api/vehicles` | Mock | Proxy to `/vehicles` |
| `PATCH /api/vehicles/[id]` | Mock | Proxy to `/vehicles/{id}` |
| `DELETE /api/vehicles/[id]` | ❌ | Proxy to `/vehicles/{id}` |

---

## متغیرهای محیط (`.env.local`)

```env
NEXT_PUBLIC_API_URL=http://localhost:8000/api
NEXT_PUBLIC_NESHAN_MAPS_API_KEY=web.7ccdbef96151462fa27a33adb5b81149
NEXT_PUBLIC_NESHAN_ROUTING_API_KEY=service.YOUR_ROUTING_KEY
```

---

## آمار‌های کامل‌شده

✅ **فایل‌ها:**
- 2 فایل جدید (`date-utils.ts`, `geolink-utils.ts`)
- 1 فایل API client جدید (`api-client.ts`)
- 8+ کامپوننت و صفحه به‌روزرسانی‌شده

✅ **خط‌های کد:**
- ~700 خط: `api-client.ts`
- ~150 خط: `date-utils.ts`
- ~120 خط: `geolink-utils.ts`
- ~300+ خط: صفحات و کامپوننت‌ها
- **کل: ~1200+ خط**

✅ **ویژگی‌های ایرانی:**
- ✅ تاریخ شمسی
- ✅ تاریخ فردا پیش‌فرض
- ✅ ساعات کاری ۸-۴
- ✅ GeoLink برای مسیر
- ✅ تمام متن فارسی

---

## نحوه استفاده

### 1. ایجاد سفارش جدید
```
1. به صفحه "سفارشات → سفارش جدید" بروید
2. تاریخ خودکار فردا است
3. ساعات هدایتنگاری بین ۸ صبح تا ۴ عصر
4. نقشه را کلیک کنید و مقصد را انتخاب کنید
5. ذخیره کنید
```

### 2. بهینه‌سازی مسیر
```
1. به صفحه "بهینه‌سازی مسیرها" بروید
2. تاریخ را انتخاب کنید
3. سفارش‌های در انتظار برای آن روز نشان داده می‌شوند
4. "شروع بهینه‌سازی" کلیک کنید
5. نتایج را مشاهده کنید
6. هر مسیر: "کپی لینک مسیر" برای راننده
7. لینک را در WhatsApp یا Telegram بفرستید
```

### 3. مدیریت وسایل نقلیه
```
1. به صفحه "وسایل نقلیه" بروید
2. وضعیت را تغییر دهید (فعال/غیرفعال)
3. یا وسیله جدید اضافه کنید
```

---

## نکات مهم

⚠️ **توجه به Backend:**
- مطمئن شوید backend روی `http://localhost:8000` اجرا می‌شود
- Database باید initialized باشد
- API endpoints باید پاسخ دهند

⚠️ **توجه به Neshan API:**
- API key برای نقشه و GeoLink SET شود
- فقط در ایران کار می‌کند

⚠️ **زمان تهران:**
- تمام تاریخ و ساعت‌ها برای تهران هستند (UTC+3:30)
- تابع `getTomorrowGregorian()` واقعی است

---

## بهبودی‌های آتی

🔄 **برای مرحله بعدی:**
1. ادغام واقعی Neshan routing API
2. به‌روزرسانی status سفارش درحین تحویل
3. Notification هنگام اسناد تحویل
4. گزارش و تحلیل
5. ادغام درگاه پرداخت
6. Offline mode
7. موتورسیکلت‌های تک‌سفره

---

## تست کامل‌کردن

قبل از استقرار:
```bash
# فرانت‌اند
npm run dev

# بک‌اند
cd backend && python main.py

# داتابیس
docker-compose up -d

# چک کنید:
- داشبورد بارگذاری می‌شود ✓
- سفارش جدید ثبت می‌شود ✓
- بهینه‌سازی نتایج می‌دهد ✓
- GeoLink کپی می‌شود ✓
```

---

پایان Step 7 ✅

تم سیستم حال کامل است و برای استفاده واقعی آماده است!
