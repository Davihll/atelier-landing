# Atelier — landing page

Página única de marca, em português, com conversão exclusiva pelo WhatsApp.

## Configuração

Edite `site.config.js`:

- `brand` — nome da marca
- `whatsappNumber` — código do país + DDD + número, só dígitos
- `whatsappMessage` — mensagem preenchida na conversa
- `siteUrl` — endereço final do site (opcional)

## Comandos

```bash
npm install
npm run dev
npm run build
npm run preview
npm run images
```

`npm run images` reprocessa as fotos de `photos/` para `public/img/`.
