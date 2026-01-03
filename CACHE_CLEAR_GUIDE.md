# Brauzer Cache Tozalash va localStorage Ko'rsatmalari

## 1. Chrome/Edge/Yandex Browser (Windows)

### Cache tozalash:
1. `Ctrl + Shift + Delete` tugmalarini bosing
2. "Vaqt oralig'i" - "Oxirgi soat" yoki "Barcha vaqt" ni tanlang
3. Quyidagilarni belgilang:
   - ☑️ "Ko'rilgan sahifalar va fayllar cache'i"
   - ☑️ "Rasmlar va fayllar cache'ida saqlangan"
4. "Ma'lumotlarni tozalash" tugmasini bosing

### Hard Refresh (Cache'siz yangilash):
- `Ctrl + F5` yoki
- `Ctrl + Shift + R` yoki
- `F12` (Developer Tools) > Network tab > "Disable cache" ni belgilang

### localStorage ma'lumotlarini ko'rish/o'chirish:
1. `F12` (Developer Tools) ni oching
2. "Application" tab ni tanlang
3. Chap menyuda "Local Storage" > `file://` yoki `http://localhost:8080` ni tanlang
4. Ma'lumotlarni ko'rish/o'chirish mumkin

---

## 2. Firefox

### Cache tozalash:
1. `Ctrl + Shift + Delete` tugmalarini bosing
2. "Oxirgi soat" yoki "Hammasi" ni tanlang
3. ☑️ "Cache" ni belgilang
4. "Hozir tozalash" tugmasini bosing

### Hard Refresh:
- `Ctrl + F5` yoki
- `Ctrl + Shift + R`

### localStorage ko'rish:
1. `F12` (Developer Tools)
2. "Storage" tab > "Local Storage" > sayt manzili

---

## 3. Safari (Mac)

### Cache tozalash:
1. `Cmd + Option + E` (Cache tozalash)
2. Yoki: Safari > Preferences > Advanced > "Show Develop menu" > Develop > Empty Caches

### Hard Refresh:
- `Cmd + Option + R`

---

## 4. localStorage Ma'lumotlari Haqida

⚠️ **MUHIM**: Har bir brauzer alohida localStorage'ga ega!

### Muammo:
- Chrome'da saqlangan ma'lumotlar Firefox'da ko'rinmaydi
- Har bir brauzer o'z localStorage'iga yozadi
- Bu normal xatti-harakat!

### Yechim:
Agar bir xil ma'lumotlar kerak bo'lsa:
1. Har bir brauzerda alohida ro'yxatdan o'tish kerak
2. Yoki ma'lumotlarni export/import qilish kerak (bu funksiyani kodga qo'shish kerak)

---

## 5. Test Qilish

Cache tozalashdan keyin:
1. Brauzerni yoping
2. Qayta oching
3. `http://localhost:8080` ga kiring
4. `F12` > Console da xatoliklar bormi tekshiring
5. `F12` > Network da CSS va JS fayllar yuklandimi tekshiring

