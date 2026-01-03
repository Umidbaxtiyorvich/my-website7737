# B1 Store - E-commerce Website

Bu loyiha Netlify ga deploy qilingan e-commerce veb-sayt.

## Netlify ga Deploy Qilish

### Usul 1: Drag and Drop (Eng Oson)

1. [Netlify.com](https://www.netlify.com) ga kirib, ro'yxatdan o'ting
2. Dashboard dan "Add new site" > "Deploy manually" ni tanlang
3. Butun loyiha papkasini (barcha fayllar bilan) drag and drop qiling
4. Deploy tugmasini bosing
5. Bir necha soniyadan keyin saytingiz tayyor bo'ladi!

### Usul 2: Git orqali (Tavsiya etiladi)

1. GitHub da yangi repository yarating
2. Loyihani GitHub ga push qiling:
   ```bash
   git init
   git add .
   git commit -m "Initial commit"
   git branch -M main
   git remote add origin https://github.com/YOUR_USERNAME/YOUR_REPO.git
   git push -u origin main
   ```
3. Netlify da "Add new site" > "Import an existing project" ni tanlang
4. GitHub ni tanlang va repository ni tanlang
5. Deploy settings:
   - Build command: (bo'sh qoldiring)
   - Publish directory: `.` (nuqta)
6. Deploy tugmasini bosing

## Fayllar

- `index.html` - Kirish sahifasi
- `home.html` - Bosh sahifa
- `admin.html` - Admin panel
- `script.js` - Asosiy JavaScript
- `admin.js` - Admin panel JavaScript
- `styles.css` - Asosiy CSS
- `admin.css` - Admin panel CSS

## Eslatma

Loyiha localStorage ishlatadi, shuning uchun ma'lumotlar brauzerda saqlanadi.










