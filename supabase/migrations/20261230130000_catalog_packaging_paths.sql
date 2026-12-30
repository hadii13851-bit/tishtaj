-- Permit only repository-local, UUID-named WebP packaging previews; retain storage and sample paths.
ALTER TABLE public.tj_products
  DROP CONSTRAINT tj_products_image_path_check,
  ADD CONSTRAINT tj_products_image_path_check CHECK (image_path ~ '^(products/[0-9a-f-]{36}|sample/(saffron|jujube|pistachio|barberry)|media/products/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})[.]webp$');
