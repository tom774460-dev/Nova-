# Публикация Nova Cleaning 9.1 на Netlify (Free)

1. Войти на https://app.netlify.com/ через GitHub. Выбрать **Free**, не включать платные дополнения или пробные платные тарифы.
2. Add new project → Import an existing project → GitHub → tom774460-dev/Nova- → main. Конфигурация netlify.toml уже содержит Node 22, команду node scripts/build.mjs и папку dist. Base directory пустая (корень). Переменные окружения не нужны: клиент использует существующий публичный ключ Supabase; секретный ключ никогда не добавлять в браузер.
3. Deploy. Проверить адрес, который действительно выдал Netlify, и публичную видимость проекта для посетителей. Не покупать домен. При необходимости задать свободное имя поддомена.
4. В существующем Supabase https://supabase.com/dashboard/project/fparxeukjuhrgzzzvyrs/auth/url-configuration добавить точный HTTPS адрес Netlify с завершающим / в Redirect URLs. При необходимости также добавить точный /index.html. Сохранить прежние доверенные адреса. Site URL сменить только после проверки новой публикации. Не использовать wildcard для чужих или всех netlify.app доменов. Не отключать подтверждение email, RLS или MFA.
5. Проверить регистрацию, доставку письма и восстановление пароля, вход, MFA, создание заказа, назначение клинера, отчёт, оплату и выход на реальных контролируемых аккаунтах. Без настроенного SMTP стандартная почта Supabase ограничена.
6. Проверить публичный адрес командой node scripts/check-live.mjs https://YOUR-ACTUAL-SITE.netlify.app. Это проверка релиза, HTTPS, основных заголовков и ресурсов, не проверка транзакций.
7. Следить за Usage & billing: Free имеет 300 кредитов в месяц, опубликованный production deploy обычно расходует 15 кредитов. При исчерпании лимита проекты приостанавливаются. Не повышать тариф. При частых изменениях публиковать проверенные релизы, а не каждый эксперимент. В Netlify можно остановить автоматическую публикацию через deploy lock.
8. Старый сайт оставить активным до проверки нового. Не удалять базу и не создавать новую.

Официальные документы:
- https://docs.netlify.com/manage/projects/add-new-project/
- https://docs.netlify.com/build/configure-builds/file-based-configuration/
- https://docs.netlify.com/manage/routing/headers/
- https://docs.netlify.com/manage/billing/billing-for-credit-based-plans/how-credits-work/
- https://supabase.com/docs/guides/auth/redirect-urls
