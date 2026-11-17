# Необязательные проверки

Игроку нужен START_GAME.bat. Node/Playwright для игры не требуются.

- node tests/equipment.mjs: 282 проверки снаряжения и боевых ограничений.
- node tests/simulation.mjs: 26 проверок снарядов и навигации.
- node tests/browser.mjs: 14 сценариев клиента и матча, нужен Playwright.
- node tests/expanded.mjs: 21 сценарий новых механик и моделей, нужен Playwright.
- node tools/sync-data.mjs: дополнительное обновление JS из JSON; Windows-скрипт делает это сам.
- node tools/render-portraits.mjs: обновление портретов из GLB, нужен Playwright.
- python tools/generate-score.py: повторная генерация музыки, нужны NumPy и ffmpeg.

Результаты: results/browser-report.json, results/expanded-report.json. Методика и ограничения: ../docs/TEST_REPORT.md.
