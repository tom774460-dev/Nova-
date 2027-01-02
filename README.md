# Nova Cleaning
PWA для Тбилиси и Батуми. Статический фронтенд и Supabase Auth/PostgREST. Тарифы примерные; окончательная цена подтверждается менеджером. Публичный publishable key не является секретом; доступ регулируется RLS.

## Проверка
Node.js 20+ (без установки зависимостей):
```sh
node --test tests/*.test.mjs
node --input-type=module --check < app.js
node --check sw.js
```
Для локального просмотра: `python3 -m http.server 8080`. Открыть http://localhost:8080; добавить адрес в разрешённые Auth redirect URLs только при необходимости.

## Перед публикацией
- Проверить Site URL и redirect URLs в Supabase Auth, доставку писем подтверждения.
- В тестовых аккаунтах проверить вход, выход, создание заказа и разделение данных между клиентом, клинером и администратором.
- Проверить обновление каталога и повторное нажатие на отправку, время записи (Asia/Tbilisi).
- Проверить опубликованную версию Cloudflare. PWA кеширует только оболочку; вход и заказы требуют интернет, CDN-зависимость также требует сети при первом запуске.
- Для управления назначьте роли `nova_role=admin` / `nova_role=cleaner` в **app_metadata** через доверенный Supabase Admin API / SQL Editor. Не используйте user_metadata. Перевойдите после назначения. Первый администратор не создаётся автоматически; назначайте только проверенный аккаунт.
- Администратор управляет заказами (назначение подтверждённых клинеров, тариф, статус), фильтрует список и редактирует существующие тарифы. Клинер начинает и завершает назначенные уборки. Клиент отменяет ожидающий заказ.
- Для восстановления пароля добавьте точный опубликованный URL в Auth URL Configuration. Проверьте доставку писем и ограничения SMTP бесплатного тарифа. Не храните пароли или service_role в репозитории.
- Серверная миграция `nova_order_management_permissions` применена к проекту Supabase: ограничение переходов статусов, отмена клиентом, защищённый каталог исполнителей и разрешение редактирования тарифов через RLS.
- Приёмочные сценарии: клиент не видит чужие заказы; клинер не меняет цену/исполнителя; администратор не назначает клиента; анонимный запрос каталога исполнителей запрещён; устаревшее изменение заказа отклонено; истёкшая ссылка сброса не даёт сменить пароль.
- Блокировка повторного нажатия не заменяет серверную идемпотентность при сетевых сбоях.

## Nova 4
- RU / KA / EN: переключатель языка, локализация интерфейса и названий услуг; сообщения внешнего API могут остаться на исходном языке.
- Промокод проверяется сервером; снимок скидки и расчёт сохраняются в заказе. Итоговая цена менеджера — уже с учётом скидки.
- Финансы: месяц по времени Грузии; стоимость завершённых заказов по дате уборки, полученные оплаты по дате записи, начисления по дате создания. Это не бухгалтерский учёт и не автоматический перевод денег. Администратор вручную регистрирует полную оплату; начисление задаётся отдельно без фиксированной комиссии.
- Календарь до 500 записей за месяц, уведомления последние 50, отзывы последние 100, промокоды до 200. Уведомления внутри приложения, обновляются при открытии/обновлении. Реальные письма и push не подключены.
- Отзыв разрешён один раз по завершённому заказу владельца. Рейтинг доступен администратору и самому клинеру. Применена серверная миграция nova_multilingual_finance_reviews_promotions.

## Nova 5
- Premium responsive design, metadata and local CSS; RU/KA/EN interface additions.
- CRM: profiles, corporate account details (single account, not multi-user organizations), customer stages and private notes. Page size 50.
- Loyalty: 1 point per GEL received (rounded down); 100 points per invited customer with first positive recorded payment. Points are informational; no redemption or cash transfer yet. Referral claim before first order.
- Repeat booking and weekly/fortnightly series of 2–8 appointments; created explicitly as pending orders, not unattended recurring billing or guaranteed availability.
- Quality checklist required before completion; private before/after JPEG/PNG/WebP up to 2 MB each. Only assigned cleaners can upload while in progress. No public image URLs; avoid people/documents. Free Storage quota applies.
- Cash report: received payments minus recorded expenses (including manual payouts); not accrual accounting profit. CSV summary + up to 500 expense lines, formula injection protection. Expenses are append-only; no automatic payouts.
- DB migrations nova_premium_crm_loyalty_quality_business and nova_quality_completion_and_referral_lock applied. Test all roles, storage upload and browser workflows before public launch.

- Premium stylesheet loads after base styles. Referral table explicitly denies direct access; use only restricted functions. CRM currently includes registered profiles (including staff profiles if present). SEO metadata is basic; search indexing and production URL still need verification.

## Nova 6 — commercial launch gate
- Build: node scripts/build.mjs (Node 20+); Cloudflare Pages framework preset None, production branch main, build command node scripts/build.mjs, output dist. Do not publish the entire source tree. The _headers file sets CSP, anti-framing, no-sniff and cache revalidation. Verify headers on actual production responses.
- Run node --test tests/*.test.mjs; node --input-type=module --check < app.js; node --check sw.js. Booking retry uses one request UUID per exact payload per tab, and verifies the saved dates after a failed response. DB limits 24 bookings/hour/customer and booking dates to one year. Retries across cleared browser storage or changed payload are not guaranteed deduplicated.
- Server migration nova_launch_security_and_performance: restrictive live role validation, confirmed users only, merged orders policies, indexes, booking limits. Transactional role and order tests passed with rollback.
- BLOCKERS: exact Cloudflare deployment URL and public build unverified; configure confirmed email sign-up and custom SMTP (default hosted Supabase SMTP is limited to team emails), configure allowed redirect URL and test delivery. Create first admin by registering a verified account, then assign app_metadata from trusted dashboard; never elevate public sign-up.
- Confirm prices, business identity, service/cancellation terms, privacy disclosures and photo retention policy before accepting real orders. Basic privacy notice is not a complete legal policy. Confirm free tier usage and no paid add-ons. Run mobile browser and storage acceptance tests with test accounts. No online payment provider connected.

## Nova 7
- Add-ons: fridge 15 GEL, oven 20 GEL, additional windows 25 GEL; provisional rates, server validated with discount. Assistant is rule-based. Recommendations use city, availability, favorite, rating and a fixed 3h planning interval. Admin approves recommendation; cleaners may claim eligible free orders atomically. No exact routing or guaranteed duration.
- Support threads with manual refresh; complaints, guarantees, subscription/gift/contract requests, not automatic paid products. Operations register for branches, inventory quantities, campaigns and contracts, CSV export, audit log. Not full warehouse accounting, ad network or legal contract generation. Customer payment confirmation is not tax invoice. Optional TOTP with verified factors restricting table access; test on real accounts, no factor recovery interface yet.
- New database migrations nova_v7_marketplace_support_operations, nova_v7_addons_receipts_demand, nova_v7_mfa_and_slot_limits. Existing commercial launch gates remain; no paid API, no automatic payments or external ad spend. Backup requires secure administrator export outside public repository; CSV summaries are not full backups.

## Nova 8
- Inventory movement ledger; create inventory at zero then enter signed movements. Plan packages are issued manually after commercial agreement; completed visits redeemed atomically. No automatic payment, tax invoice, gift transfer, or discount promise.
- Next-week estimate is the mean of the four latest completed weeks, only with at least eight orders across eight weeks. Review summary includes 90-day ratings and simple multilingual keyword tags on up to 100 low ratings; not a language model. Optional self-reported booking source gives 90-day attribution, not ad-network tracking.
- Business export is a private JSON snapshot of application tables, only via verified MFA administrator, capped at 5,000 rows/table. No password hashes, database schema or storage photo contents. It is NOT a full database backup/restore. Store encrypted offline, never in public GitHub. For complete recovery, use Supabase database dump and secure photo export; no automatic backup scheduler configured.
- Legacy private RPCs now check current role and MFA. Real TOTP enrollment, email and public Cloudflare deployment still require verification. No paid external services.

- Backup export is encrypted in browser with AES-256-GCM, random salt/IV, PBKDF2-SHA256 (250,000 iterations), user passphrase of at least 12 characters. Keep the passphrase separately. Offline decryption utility `scripts/decrypt-backup.mjs` takes input/output paths and NOVA_BACKUP_PASSWORD from the environment; it does not import into Supabase. Never commit backups or passwords. Do not use a shared device.

## Nova 9 — Business automation
- Admin-triggered automatic dispatch uses existing availability/rating/favorite rules and conflict checks. It is not a background scheduler. Work time is recorded when order status starts/ends, not GPS/time-clock evidence. Admin inspection and one-time completion code (text, not QR) are independent from cleaner checklist. Final price required before completion.
- HR request registry for leave, shifts, training, hiring, partnership and franchise applications; no automatic legal employment decisions, partner role or automatic leave scheduling. Documents are internal text records and downloadable drafts, not electronic signatures. Payroll estimate sums accrued earnings plus bonuses less deductions, no actual payment or tax calculation. Manager is rules-based; margin is receipts minus accrued cleaner amounts, not net profit.
- New tables included in encrypted export. Tbilisi/Batumi and GEL retained. No real external notifications, dynamic pricing, international expansion, QR scanner, external AI or background jobs enabled. Existing launch gates remain.

## Nova 9.1 audit
- Fixed self-claimed jobs missing a price; same quote policy as dispatch. Consistent order-first locks. Checklist writes lock order and recheck status. Server validates finite and bounded price/rate. Client checks access state before loading private modules, resets booking options and carries add-ons on repeat. Access gate fails closed. Real email, MFA and production URL remain launch checks.

## Netlify hosting
See [NETLIFY.md](NETLIFY.md). Import existing repository on Free; no Supabase migration needed. Production URL and auth redirect configuration must be verified after publication.

## Nova 10.0 (first free business release)
Verified anonymous star ratings only, opt-in and admin moderation, withdrawal available. No customer text/identity is public. Completed-order cost entries for supplies, transport and other costs are separate from monthly cash expense entries; do not double-count. Existing database retained. Migration: nova10_verified_ratings_and_order_costs. Canonical Netlify URL and sitemap added. No card payments, live GPS or automated messaging APIs activated. Real signup and deployment acceptance remain necessary.

## Nova 10.1
Private account-specific promo codes (reusable until disabled/expired) are validated server-side at quote and booking. Blank customer ID makes a public code; changing a private code to public requires confirmation. Staff dispatch day shows pending/confirmed/in-progress orders and in-app time/assignment alerts; routes follow booked visit order, grouped by cleaner/city, not live traffic optimization. Google Maps only opens on click, no API key. No messages are sent automatically. Backup export includes all 29 business tables; still not a full database backup. Migration: nova101_personal_offers_dispatch_and_export.

## Nova 10.2 — scheduled reminders
Supabase pg_cron checks confirmed upcoming bookings every 15 minutes and adds a private in-app reminder for customer and assigned cleaner within two hours before the start. Unique index prevents repeated reminders for the same user, booking and start time. Max 500 new reminders per run. Cron job history for these two jobs is pruned weekly after 14 days. Reminders appear after refreshing notifications; no SMS, email, WhatsApp, Telegram, push delivery or payment provider. First admin must be a real verified account explicitly selected by owner; never auto-promote the first signup. Migration: nova102_scheduled_booking_reminders.

## Nova 10.3 — public tariffs
Database rates updated: regular 2.50, deep 4.00, renovation 5.50, office 2.50 GEL/m². Windows and existing area-based upholstery unchanged. Public rate list reads the same catalog as booking estimates. Airbnb from 80 GEL/visit and sofa from 90 GEL/item are separate WhatsApp quote requests, not area-based bookings. Existing orders are unchanged. Verify Netlify deployment separately.

## Nova 11.0 — Premium Marketplace
Existing city prices and zero minimum are retained by default. Admin can set separate Batumi rate and city minimums; minimum is applied before promo discount and extras. Do not activate city-specific rates/minimum until the current site is deployed. Standard/Premium/VIP are presets of existing extras (0/35/60 GEL before discount), not new service IDs. Room area is approximate and editable. Same-day booking remains subject to manager availability. Admin first-order promo is optional (first order including cancelled, single booking; a repeat series cannot use it). No discount is activated automatically. Business overview is refreshed on demand; recorded contribution is not accounting profit, and staff slots are declared availability, not full-time capacity. Theme and mobile navigation are local. Corporate requests via WhatsApp. Existing private photo reports, HR, subscriptions/gifts, stock and forecast remain. Public customer photo gallery, spendable loyalty points, external payments, automatic market repricing, external messaging and real login/deployment acceptance are not implemented. Migrations nova11_city_pricing_and_management_overview and nova11_first_order_promotion.

## Nova 12.0 — Commercial Launch (first stage)
Guest inquiries prefill WhatsApp with service, city, area and undiscounted estimate; no booking or message until user sends it. Four multilingual SEO service pages. Local PDF payment confirmation (not tax invoice). Google Calendar link includes generic title and estimated three-hour time slot. Open support threads refresh every 30 seconds while visible, not push or staffed live chat guarantee. Admin batch dispatch explicitly confirms up to 30 pending future bookings using availability and overlap checks. Existing tariffs and records unchanged. No public customer photos, redeemable loyalty, autonomous dispatch, Telegram, external AI or card payments. Owner must identify intended admin. Production acceptance remains required. Migration nova12_batch_dispatch.

## Nova 12.0.1 — authentication diagnostics
Auth form now displays status locally, distinguishes bad credentials, expired confirmation, rate limits and email delivery restrictions, supports resend, and uses the canonical Netlify URL for confirmation/reset. Supabase dashboard owner must set Site URL and allowlist https://nova-hnjz.netlify.app/ in Authentication > URL Configuration. Built-in SMTP is limited to team addresses and two emails per hour; set up custom SMTP for public registrations. Keep Confirm email enabled. No account passwords, auth metadata, email verification status or permissions modified. Mock tests are not proof of actual email delivery.
