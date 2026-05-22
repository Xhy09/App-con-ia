# Integracion con React Native (Android)

Flujo:
1) La app captura o selecciona una imagen.
2) Se envia multipart al backend: POST /invoices/upload, campo image.
3) El backend procesa OCR y LLM.
4) Responde con invoiceId y estado.
5) La app consulta: GET /invoices/<invoiceId>/result.

Ejemplo (fetch):
- Construir FormData y adjuntar el archivo.
- Enviar a http://<IP_SERVIDOR>:3000/invoices/upload.
- Guardar invoiceId y consultar el resultado.

Notas:
- En emulador Android: usar 10.0.2.2 como host local.
- En dispositivo fisico: usar la IP LAN del servidor.
