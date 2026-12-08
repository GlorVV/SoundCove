### 1. Pobranie projektu

```bash
git clone https://github.com/GlorVV/SoundCove.git
cd SoundCove
```

### 2. Tworzenie bazydanych

```bash
psql -U postgres -c "CREATE DATABASE soundcove"
```

### 3. Odpalanie backend'u i servera

```bash
cd server
npm install
cp .env.example .env         
```

Otwórz `server/.env` i podaj swoje hasło do PostgreSQL w `DATABASE_URL`:
```
DATABASE_URL=postgres://postgres:YOURPASSWORD@localhost:5432/soundcove
```

```bash
npm run migrate:up
npm run dev
npm start                    
```

### 4. Odpalanie client

```bash
cd client
npm install
npm run dev
```

## Login

admin `admin@admin.com` `12345` 


