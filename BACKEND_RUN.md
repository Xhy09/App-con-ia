# Como iniciar el backend (Docker)

1) Asegura que Ollama esta corriendo en el host.
2) Ve a la raiz del proyecto:
   cd "/home/avi/Documentos/Pruebas/Web/App con ia"
3) Levanta servicios:
   docker compose up --build
4) Prueba upload:
   curl -X POST http://localhost:3000/invoices/upload -F "image=@/ruta/a/tu/factura.jpg"
5) Consulta resultado:
   curl http://localhost:3000/invoices/<invoiceId>/result
