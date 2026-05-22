# Despliegue en Ubuntu Server (Docker)

1) Instala Docker y Compose.
2) Clona el repo en el servidor.
3) Asegura que Ollama corre en el host o en otra maquina accesible.
4) Configura backend/.env con DB_HOST=db y OLLAMA_BASE_URL.
5) Desde la raiz del proyecto:
   docker compose up --build -d
6) Revisa logs:
   docker compose logs -f backend
7) Abre puerto 3000 en el firewall.
8) Prueba con curl desde el servidor.
9) Si Ollama esta en otra maquina, usa su IP en OLLAMA_BASE_URL.
10) Para reiniciar:
    docker compose restart
