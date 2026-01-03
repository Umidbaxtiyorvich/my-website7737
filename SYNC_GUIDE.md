# Barcha Brauzerlarda Bir Xil Ma'lumotlar - Ko'rsatma

## ⚠️ MUHIM E'LON

**Har bir brauzer alohida localStorage'ga ega!** Bu brauzerlar tabiiy xususiyati. 
Chrome'da saqlangan ma'lumotlar Firefox'da ko'rinmaydi - bu normal!

## ✅ YECHIM: Export/Import

### 1. Birinchi brauzerda (masalan Chrome):
1. Brauzerni oching
2. `F12` ni bosing (Developer Tools)
3. Console tab ni tanlang
4. Quyidagi buyruqni yozing va Enter bosing:
   ```javascript
   exportLocalStorageData()
   ```
5. JSON fayl yuklab olinadi (masalan: `b1store_backup_2026-01-03.json`)

### 2. Ikkinchi brauzerda (masalan Firefox):
1. Birinchi brauzerdan yuklab olingan JSON faylni tanlang
2. Brauzerni oching
3. `F12` ni bosing (Developer Tools)
4. Console tab ni tanlang
5. Quyidagi buyruqni yozing:
   ```javascript
   importLocalStorageDataWithFilePicker()
   ```
6. Yuklab olingan JSON faylni tanlang
7. Tasdiqlash tugmasini bosing
8. Sahifa avtomatik qayta yuklanadi

## 🚀 TEZKOR USUL (Clipboard orqali)

### Birinchi brauzer:
```javascript
copyLocalStorageToClipboard()
```

### Ikkinchi brauzer:
```javascript
pasteLocalStorageFromClipboard()
```

## 📋 BARCHA FUNKSIYALAR

Konsolda (`F12` > Console) quyidagi funksiyalarni ishlatishingiz mumkin:

| Funksiya | Tavsif |
|----------|--------|
| `exportLocalStorageData()` | Ma'lumotlarni JSON fayl sifatida yuklab olish |
| `importLocalStorageDataWithFilePicker()` | JSON fayldan ma'lumotlarni yuklash |
| `copyLocalStorageToClipboard()` | Ma'lumotlarni buferga ko'chirish |
| `pasteLocalStorageFromClipboard()` | Buferdan ma'lumotlarni yuklash |
| `showLocalStorageData()` | Ma'lumotlarni ko'rish (debug) |
| `quickSyncBetweenBrowsers()` | Tezkor ko'chirish (clipboard) |

## ⚙️ AVTOMATIK FUNKSIYALAR

```javascript
// Har 30 daqiqada avtomatik backup
setAutoBackup(true, 30)

// Ma'lumotlar o'zgarganda avtomatik export
enableAutoSync()

// O'chirish
setAutoBackup(false)
disableAutoSync()
```

## ❓ FAQ

**Q: Nima uchun har bir brauzerda alohida ma'lumotlar?**
A: Bu brauzerlar tabiiy xususiyati. Har bir brauzer o'z ma'lumotlarini alohida saqlaydi.

**Q: Bir xil ma'lumotlarni qanday saqlash mumkin?**
A: Export/Import funksiyalaridan foydalaning (yuqoridagi ko'rsatma).

**Q: Avtomatik sinxronlashtirish mumkinmi?**
A: Ha, `enableAutoSync()` funksiyasidan foydalaning.

## 🆘 MUAMMO BORMI?

1. Brauzer cache'ni tozalang: `Ctrl + Shift + Delete`
2. Hard refresh: `Ctrl + F5`
3. Console'da xatoliklarni tekshiring: `F12` > Console

