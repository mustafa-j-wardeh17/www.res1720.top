-- The contact form emails the shop now; its intro still promised WhatsApp.
-- Only the seeded wording is replaced — copy the owner has edited stays.
UPDATE `page_sections`
SET `subtitle_en` = 'Fill this in and it lands straight in our inbox — we answer by email or phone.',
    `subtitle_ar` = 'املأ الحقول وتوصل رسالتك مباشرة لبريدنا — ونرد عليك بالإيميل أو الهاتف.'
WHERE `page` = 'contact' AND `key` = 'form'
  AND `subtitle_en` = 'Fill this in and it lands in our WhatsApp, written out and ready.';
