# GitHub Token Sozlash

## ⚠️ MUHIM XAVFSIZLIK ESLATMALARI:

1. **Token ni hech kimga bermang!**
2. **Token ni kodga yozmang!**
3. **Token ni GitHub ga commit qilmang!**
4. **Agar token oshkor bo'lsa, uni darhol o'chiring va yangisini yarating!**

## 🔐 Token ni Xavfsiz Ishlatish:

### 1. Git Credential Helper (Tavsiya etiladi):

**Windows:**
```bash
git config --global credential.helper wincred
```

**Mac/Linux:**
```bash
git config --global credential.helper store
```

Keyin git push/pull qilganda token ni so'raydi.

### 2. Environment Variable (Eng Xavfsiz):

**Windows PowerShell:**
```powershell
$env:GITHUB_TOKEN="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"
```

**Windows CMD:**
```cmd
set GITHUB_TOKEN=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
```

**Mac/Linux:**
```bash
export GITHUB_TOKEN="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"
```

### 3. Git Remote URL (Bir martalik):

```bash
git remote set-url origin https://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@github.com/USERNAME/REPO.git
```

## 📋 Qanday Ishlatish:

### Git Repository yaratish va push qilish:

```bash
# 1. Git init
git init

# 2. Fayllarni qo'shish
git add .

# 3. Commit qilish
git commit -m "Initial commit"

# 4. Remote qo'shish (token bilan)
git remote add origin https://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@github.com/USERNAME/REPO.git

# 5. Push qilish
git push -u origin main
```

## 🚨 AGAR TOKEN OSHKOR BO'LSA:

1. GitHub.com ga kiring
2. Settings > Developer settings > Personal access tokens
3. Eski token ni o'chiring
4. Yangi token yarating

## ✅ Token Permissions:

Token quyidagi huquqlarga ega bo'lishi kerak:
- ✅ repo (to'liq repository control)
- ✅ workflow (GitHub Actions)

