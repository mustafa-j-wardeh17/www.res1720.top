/**
 * Emits a `application/ld+json` block.
 *
 * No nonce, deliberately. The strict CSP in lib/security.ts governs *executable*
 * scripts; a browser never executes `application/ld+json`, so `script-src` does
 * not apply to it and there is nothing here to authorise. Adding one anyway is
 * not free either — React does not ship the `nonce` attribute to the client, so
 * the server HTML and the hydrated tree disagree and every page logs a
 * hydration mismatch.
 *
 * The escape is not optional, though: `JSON.stringify` will happily emit the
 * literal characters `</script>` if they ever turn up in the data, which closes
 * the tag early and spills the rest of the payload into the document as markup.
 * `<` is still valid JSON, so crawlers read it unchanged.
 */
export function JsonLd({ data }: { data: unknown }) {
  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{
        __html: JSON.stringify(data).replace(/</g, "\\u003c"),
      }}
    />
  );
}
