# 🚀 Deploy no Railway - Indicador Pro

## 📋 Comandos de Start Configurados

### **Opção 1: Comando Principal (Recomendado)**
```bash
cd backend && python app.py
```

### **Opção 2: Script Específico do Railway**
```bash
cd backend && python railway_start.py
```

### **Opção 3: Usando Gunicorn (Produção)**
```bash
cd backend && gunicorn --bind 0.0.0.0:$PORT app:app
```

## ⚙️ Configuração no Railway

### **1. Start Command**
```
cd backend && python app.py
```

### **2. Build Command**
```
pip install -r backend/requirements.txt
```

### **3. Variáveis de Ambiente Necessárias**
```
FLASK_ENV=production
FLASK_SECRET_KEY=sua-chave-secreta-aqui
JWT_SECRET_KEY=sua-chave-jwt-aqui
SUPABASE_URL=sua-url-do-supabase
SUPABASE_ANON_KEY=sua-chave-anonima-do-supabase
CORS_ORIGINS=*
```

## 📁 Estrutura de Arquivos

```
/
├── Procfile                    # Comando para Heroku/Railway
├── railway.json               # Configuração do Railway
├── railway.toml               # Configuração alternativa
├── nixpacks.toml              # Configuração do Nixpacks
├── backend/
│   ├── app.py                 # Aplicação principal
│   ├── railway_start.py       # Script específico do Railway
│   ├── requirements.txt       # Dependências Python
│   └── ...
├── user/                      # Páginas de login
├── admin/
├── super-admin/
└── shared/
```

## 🚀 Passos para Deploy

1. **Conecte seu repositório ao Railway**
2. **Configure as variáveis de ambiente**
3. **Use o Start Command:** `cd backend && python app.py`
4. **Deploy automático!**

## 🔗 URLs Após Deploy

- **Usuários:** `https://seu-app.railway.app/`
- **Clientes:** `https://seu-app.railway.app/admin/login`
- **Super Admin:** `https://seu-app.railway.app/super-admin/login`

## ✅ Arquivos Criados

- ✅ `Procfile` - Comando principal
- ✅ `railway.json` - Configuração JSON
- ✅ `railway.toml` - Configuração TOML
- ✅ `nixpacks.toml` - Configuração Nixpacks
- ✅ `backend/railway_start.py` - Script específico
- ✅ `RAILWAY_DEPLOY.md` - Documentação

**Comando recomendado para o Railway:**
```
cd backend && python app.py
```
