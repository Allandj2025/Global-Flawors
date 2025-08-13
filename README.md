### Bot de Telegram de Música (previews legales) + API estática

Bot de Telegram para buscar canciones y enviar previews de 30s (iTunes Search API), con servidor HTTP listo para desplegar en Railway. Incluye un endpoint que expone la siguiente API JSON:

```json
{
  "title": "Скачать и слушать музыку бесплатно",
  "content": "Музыкальный портал Musify предлагает скачать бесплатную музыку в mp3 онлайн без регистрации в отличном качестве. Огромный выбор сборников и исполнителей. Хиты и новинки на любой вкус. Заходи, найдется все!"
}
```

- **Endpoint API**: `GET /api/info`
- **Health**: `GET /health`

### Variables de entorno

- **BOT_TOKEN**: Token del bot de Telegram (no lo commits). Configúralo en Railway y en tu `.env` local.
- **PORT**: Puerto HTTP (Railway lo define automáticamente en `PORT`).

Ejemplo `.env`:

```bash
BOT_TOKEN=xxxxxxxx:YYYYYYYYYYYYYYYYYYYYYYYYYYYYYYYYYYY
PORT=3000
```

### Ejecutar en local

```bash
npm install
cp .env.example .env # rellena BOT_TOKEN
npm start
```

- El servidor arranca en `http://localhost:3000`.
- Si `BOT_TOKEN` no está definido, el bot no se inicia pero la API HTTP sigue activa.

### Despliegue en Railway

1) Sube este repo a GitHub (ver sección siguiente).
2) Pulsa el siguiente botón cuando el repo esté en GitHub (reemplaza <TU_REPO_URL> con la URL HTTPS del repo):

[![Deploy on Railway](https://railway.app/button.svg)](https://railway.app/new?template=<TU_REPO_URL>)

En Railway, añade la variable **BOT_TOKEN** en el apartado de variables de entorno.

### Subir a GitHub

```bash
git init
git add .
git commit -m "feat: bot de música + API /api/info listo para Railway"
# Crea un repo vacío en GitHub y reemplaza USER y REPO abajo
git remote add origin https://github.com/USER/REPO.git
git branch -M main
git push -u origin main
```

### Uso en Telegram

- Escribe al bot cualquier búsqueda (por ejemplo: `Daft Punk Get Lucky`).
- El bot devuelve resultados y podrás pulsar **Preview** para recibir el audio de 30s.
- Comandos: `/start`, `/help`, `/info`.

### Licencia

MIT