# Netlify ga Avtomatik Deploy Qilish

## 1-usul: GitHub Actions orqali (Tavsiya etiladi)

### Qadam 1: GitHub Repository yarating
1. [GitHub.com](https://github.com) ga kirib, yangi repository yarating
2. Repository nomini kiriting (masalan: `b1-store`)

### Qadam 2: Loyihani GitHub ga yuklang
```bash
git init
git add .
git commit -m "Initial commit"
git branch -M main
git remote add origin https://github.com/YOUR_USERNAME/YOUR_REPO.git
git push -u origin main
```

### Qadam 3: Netlify Token oling
1. [Netlify.com](https://www.netlify.com) ga kirib, ro'yxatdan o'ting
2. User settings > Applications > New access token
3. Token nomini kiriting va "Generate token" ni bosing
4. Token ni nusxalab oling (faqat bir marta ko'rsatiladi!)

### Qadam 4: Netlify Site ID oling
1. Netlify da yangi site yarating (drag and drop yoki Git orqali)
2. Site settings > General > Site details dan Site ID ni oling

### Qadam 5: GitHub Secrets qo'shing
1. GitHub repository ga kiring
2. Settings > Secrets and variables > Actions
3. "New repository secret" ni bosing
4. Quyidagi secrets larni qo'shing:
   - `NETLIFY_AUTH_TOKEN` - Netlify token
   - `NETLIFY_SITE_ID` - Netlify Site ID

### Qadam 6: Avtomatik Deploy
Endi har safar `main` branch ga push qilsangiz, avtomatik ravishda Netlify ga deploy qilinadi!

## 2-usul: Netlify Drag and Drop (Eng Oson)

1. [Netlify.com](https://www.netlify.com) ga kirib, ro'yxatdan o'ting
2. Dashboard dan "Add new site" > "Deploy manually" ni tanlang
3. Butun loyiha papkasini drag and drop qiling
4. "Deploy site" tugmasini bosing
5. Tayyor! 🎉

## 3-usul: Netlify CLI (Agar Node.js o'rnatilgan bo'lsa)

```bash
# Netlify CLI ni o'rnatish
npm install -g netlify-cli

# Netlify ga kirish
netlify login

# Site yaratish va deploy qilish
netlify init
netlify deploy --prod
```

## Eslatma

- `.github/workflows/netlify-deploy.yml` fayli GitHub Actions uchun workflow ni o'z ichiga oladi
- `netlify.toml` va `_redirects` fayllari Netlify konfiguratsiyasi uchun
- Har safar kod o'zgarganda, GitHub Actions avtomatik ravishda Netlify ga deploy qiladi










