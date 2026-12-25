# Third-party notices / Сторонние компоненты

BalanceTVProvider (by GSV) использует следующие сторонние компоненты. Все они распространяются под лицензиями, совместимыми с GNU GPL v3.0.

## В составе установщика (Windows distribution)

| Компонент | Версия | Лицензия | Примечание |
|---|---|---|---|
| Node.js runtime | 20.18.1 | MIT + third-party licenses | Бинарник `runtime\node\node.exe`; полный текст лицензий — `runtime\node\LICENSE` (входит в поставку) |
| NSSM (the Non-Sucking Service Manager) | 2.24 | Public Domain | `runtime\nssm\nssm.exe` — обёртка службы Windows; https://nssm.cc |

## npm-зависимости (устанавливаются в node_modules при сборке)

| Пакет | Лицензия |
|---|---|
| bcryptjs | BSD-3-Clause |
| dotenv | BSD-2-Clause |
| exceljs (и его зависимости) | MIT |
| express | MIT |
| express-session | MIT |
| helmet | MIT |
| node-cron | ISC |

Транзитивные зависимости перечисленных пакетов распространяются под собственными лицензиями (MIT / ISC / BSD / Apache-2.0); их тексты находятся в соответствующих каталогах `node_modules/<пакет>/LICENSE*`.

## Клиентские библиотеки

| Компонент | Версия | Лицензия | Примечание |
|---|---|---|---|
| SortableJS (`portals/ntvplus/public/Sortable.min.js`) | 1.15.7 | MIT | Заголовок лицензии сохранён в файле; https://github.com/SortableJS/Sortable |

## Шрифты и графика

- Иконки портала (BTV / PROVIDER) сгенерированы программно с использованием системного шрифта Segoe UI; сам шрифт не распространяется.
- SVG-иллюстрации в `docs/images/` созданы для проекта.

## Товарные знаки

«НТВ+», «НТВ-ПЛЮС» являются товарными знаками их правообладателя (АО «НТВ-Плюс»). BalanceTVProvider не связан с правообладателем, не одобрен и не спонсируется им; обозначения используются исключительно для описания назначения портала — проверки и учёта договоров НТВ-ПЛЮС.
