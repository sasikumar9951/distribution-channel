-- Daily Rates Broadcast - Sample Product Updates
-- Use these queries to configure your products for daily broadcasting

-- ============================================
-- RICE PRODUCTS
-- ============================================
UPDATE products 
SET emoji = '🍚', 
    tax_details = '+tax',
    include_in_daily_update = true
WHERE LOWER(name) LIKE '%basmati%';

UPDATE products 
SET emoji = '🍚', 
    tax_details = '+tax',
    include_in_daily_update = true
WHERE LOWER(name) LIKE '%jasmine%';

UPDATE products 
SET emoji = '🍚', 
    tax_details = '+tax',
    include_in_daily_update = true
WHERE LOWER(name) LIKE '%parboiled%';

-- ============================================
-- ANIMAL FEED / LIVESTOCK
-- ============================================
UPDATE products 
SET emoji = '🐑', 
    tax_details = '+18% GST',
    include_in_daily_update = true
WHERE LOWER(name) LIKE '%ddgs%' 
   OR LOWER(name) LIKE '%cattle feed%'
   OR LOWER(name) LIKE '%animal feed%';

UPDATE products 
SET emoji = '🐔', 
    tax_details = '+18% GST',
    include_in_daily_update = true
WHERE LOWER(name) LIKE '%poultry%'
   OR LOWER(name) LIKE '%chicken feed%';

-- ============================================
-- GRAINS & CEREALS
-- ============================================
UPDATE products 
SET emoji = '🌾', 
    tax_details = 'Tax Exempt',
    include_in_daily_update = true
WHERE LOWER(name) LIKE '%wheat%'
   OR LOWER(name) LIKE '%corn%'
   OR LOWER(name) LIKE '%maize%'
   OR LOWER(name) LIKE '%barley%';

-- ============================================
-- SPICES & CONDIMENTS
-- ============================================
UPDATE products 
SET emoji = '🌶️', 
    tax_details = '+18% GST',
    include_in_daily_update = true
WHERE LOWER(name) LIKE '%spice%'
   OR LOWER(name) LIKE '%chili%'
   OR LOWER(name) LIKE '%pepper%'
   OR LOWER(name) LIKE '%turmeric%'
   OR LOWER(name) LIKE '%cumin%';

-- ============================================
-- OILS & SEEDS
-- ============================================
UPDATE products 
SET emoji = '🥜', 
    tax_details = '+5% GST',
    include_in_daily_update = true
WHERE LOWER(name) LIKE '%oil%'
   OR LOWER(name) LIKE '%seed%'
   OR LOWER(name) LIKE '%sunflower%'
   OR LOWER(name) LIKE '%soybean%'
   OR LOWER(name) LIKE '%groundnut%';

-- ============================================
-- FLOUR & MEALS
-- ============================================
UPDATE products 
SET emoji = '🌾', 
    tax_details = 'Tax Exempt',
    include_in_daily_update = true
WHERE LOWER(name) LIKE '%flour%'
   OR LOWER(name) LIKE '%meal%'
   OR LOWER(name) LIKE '%powder%'
   OR LOWER(name) LIKE '%bran%';

-- ============================================
-- BULK COMMODITIES
-- ============================================
UPDATE products 
SET emoji = '📦', 
    tax_details = '+GST',
    include_in_daily_update = true
WHERE LOWER(name) LIKE '%bulk%'
   OR LOWER(name) LIKE '%commodity%'
   OR LOWER(name) LIKE '%wholesale%';

-- ============================================
-- EXCLUDE OLD/INACTIVE PRODUCTS
-- ============================================
-- Exclude products by name
UPDATE products 
SET include_in_daily_update = false
WHERE LOWER(name) LIKE '%old%'
   OR LOWER(name) LIKE '%discontinued%'
   OR LOWER(name) LIKE '%seasonal%';

-- Exclude by status (if you have status column)
UPDATE products 
SET include_in_daily_update = false
WHERE status != 'active';

-- ============================================
-- VIEW CONFIGURED PRODUCTS
-- ============================================
-- Show products that will be included in daily broadcast
SELECT 
    id,
    name,
    price,
    emoji,
    tax_details,
    include_in_daily_update,
    created_at
FROM products 
WHERE include_in_daily_update = true 
ORDER BY id ASC;

-- Show count by emoji type
SELECT 
    emoji,
    COUNT(*) as count,
    MIN(price) as min_price,
    MAX(price) as max_price,
    ROUND(AVG(price), 2) as avg_price
FROM products 
WHERE include_in_daily_update = true 
GROUP BY emoji
ORDER BY count DESC;

-- Show products NOT included in daily broadcast
SELECT 
    id,
    name,
    price,
    include_in_daily_update,
    created_at
FROM products 
WHERE include_in_daily_update = false 
ORDER BY id ASC;

-- ============================================
-- SAMPLE CUSTOMIZATIONS
-- ============================================

-- Set different tax rates by product category
UPDATE products 
SET tax_details = '+18% GST'
WHERE LOWER(name) LIKE '%animal%'
   OR LOWER(name) LIKE '%livestock%';

UPDATE products 
SET tax_details = 'Tax Exempt'
WHERE LOWER(name) LIKE '%wheat%'
   OR LOWER(name) LIKE '%rice%';

UPDATE products 
SET tax_details = '+5% GST'
WHERE LOWER(name) LIKE '%oil%';

-- Add multiple emojis for emphasis
UPDATE products 
SET emoji = '🍚🍚'
WHERE LOWER(name) LIKE '%premium rice%';

UPDATE products 
SET emoji = '🐑🐑'
WHERE LOWER(name) LIKE '%high quality feed%';

-- ============================================
-- BULK OPERATIONS
-- ============================================

-- Enable all active products for daily broadcast
UPDATE products 
SET include_in_daily_update = true,
    emoji = COALESCE(emoji, '📦'),
    tax_details = COALESCE(tax_details, '+tax')
WHERE status = 'active'
  AND include_in_daily_update = false;

-- Reset all (to start fresh)
UPDATE products 
SET emoji = NULL,
    tax_details = '+tax',
    include_in_daily_update = true
WHERE 1=1;

-- ============================================
-- VERIFICATION QUERIES
-- ============================================

-- Total products in broadcast
SELECT COUNT(*) as total_products 
FROM products 
WHERE include_in_daily_update = true;

-- Preview of broadcast message
SELECT 
    STRING_AGG(
        CONCAT(
            name, ' ', 
            COALESCE(price::text, 'N/A'), 
            ' / ', 
            COALESCE(tax_details, '+tax'), 
            ' ', 
            COALESCE(emoji, '📦')
        ),
        E'\n'
        ORDER BY id
    ) as broadcast_preview
FROM products 
WHERE include_in_daily_update = true;

-- Customer count who will receive broadcast
SELECT COUNT(DISTINCT recipient_phone) as customer_count
FROM quotation_recipients 
WHERE recipient_phone IS NOT NULL 
  AND recipient_phone != '';

-- ============================================
-- NOTES
-- ============================================

-- Before running these queries:
-- 1. Backup your database
-- 2. Test on a staging environment first
-- 3. Verify emoji display in your locale
-- 4. Test WhatsApp message with sample products

-- To run this file:
-- psql -d your_database_name -f scripts/daily-rates-sample-updates.sql

-- Common Issues:
-- - Emoji characters may need UTF-8 encoding
-- - Some symbols might not render on all devices
-- - Test in WhatsApp before sending to customers

-- ============================================
