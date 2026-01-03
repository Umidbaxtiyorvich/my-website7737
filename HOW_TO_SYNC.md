# Bir Brauzerdan Boshqasiga Ma'lumotlarni Ko'chirish - QADAM-BAQADAM

## ⚠️ MUHIM:
**Har bir brauzer alohida localStorage'ga ega!** 
Chrome'da qo'shilgan ombor Firefox'da ko'rinmaydi - bu NORMAL!

## ✅ YECHIM:

### 1-QADAM: Birinchi brauzerda (ombor qo'shilgan brauzer, masalan Chrome)

1. `boshombor.html` sahifasini oching
2. `F12` tugmasini bosing (Developer Tools)
3. **Console** tab ni tanlang (yuqorida "Console", "Elements", "Network" deb yozilgan)
4. Quyidagi so'zni yozing va **Enter** bosing:
   ```
   exportLocalStorageData()
   ```
5. JSON fayl avtomatik yuklab olinadi (masalan: `boshombor_backup_2026-01-03.json`)

### 2-QADAM: Ikkinchi brauzerda (ombor ko'rinishi kerak bo'lgan brauzer, masalan Firefox)

1. Birinchi brauzerdan yuklab olingan JSON faylni eslab qoling (masalan Desktop'da)
2. `boshombor.html` sahifasini oching
3. `F12` tugmasini bosing (Developer Tools)
4. **Console** tab ni tanlang
5. Quyidagi so'zni yozing va **Enter** bosing:
   ```
   importLocalStorageDataWithFilePicker()
   ```
6. Birinchi brauzerdan yuklab olingan JSON faylni tanlang
7. **OK** tugmasini bosing (tasdiqlash)
8. Sahifa avtomatik qayta yuklanadi
9. ✅ Endi omborlar ko'rinadi!

## 📸 SCRINSHOTLAR:

### Console'ni ochish:
- Windows: `F12` yoki `Ctrl + Shift + I`
- Mac: `Cmd + Option + I`

### Export qilish:
Console'da: `exportLocalStorageData()` → Enter → Fayl yuklab olinadi

### Import qilish:
Console'da: `importLocalStorageDataWithFilePicker()` → Enter → Fayl tanlang → OK

## ❓ FAQ:

**Q: Nima uchun ikkala brauzerda bir xil?**
A: Har bir brauzer o'z ma'lumotlarini alohida saqlaydi. Bu brauzerlar tabiiy xususiyati.

**Q: Avtomatik sinxronlashtirish mumkinmi?**
A: Ha, lekin u qo'shimcha sozlash kerak. Hozircha export/import eng oson usul.

**Q: Har safar export/import qilish kerakmi?**
A: Faqat ma'lumotlar o'zgarganda (yangi ombor qo'shilganda) export/import qiling.

## 🆘 YORDAM:

Agar muammo bo'lsa:
1. Console'da xatoliklar bormi tekshiring (qizil matnlar)
2. JSON fayl to'g'ri yuklab olinganini tekshiring
3. Fayl formatini tekshiring (JSON bo'lishi kerak)





