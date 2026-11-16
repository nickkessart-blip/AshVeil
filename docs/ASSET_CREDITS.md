# Ассеты и лицензии

Проверено 26 октября 2026 года. Сборка не содержит извлечённых ресурсов оригинального клиента Shards of War. Имена знакомых архетипов используются в фанатской реконструкции; их представление и числа не заявлены как оригинальные ассеты или код Bigpoint.

| Использовано | Автор / источник | Условия |
| --- | --- | --- |
| Three.js 0.165.0, GLTFLoader, SkeletonUtils, BufferGeometryUtils | [three.js, r165](https://github.com/mrdoob/three.js/tree/r165) | MIT; текст в game/vendor/THREE-LICENSE.txt |
| swat.glb | Quaternius, [Ultimate Modular Men Pack](https://quaternius.com/packs/ultimatemodularcharacters.html) | Страница автора помечает эту версию CC0 |
| soldier-female.glb, scifi-female.glb | Quaternius, [Ultimate Modular Women Pack](https://quaternius.com/packs/ultimatemodularwomen.html) | Страница автора помечает эту версию CC0 |
| blaster-a/e/j/r, grenade-a, crate-small и палитра colormap.png | Kenney, [Blaster Kit 2.1](https://kenney.nl/assets/blaster-kit) | CC0; исходное уведомление в docs/licenses/Kenney-Blaster.txt |
| Портреты | Рендер указанных моделей для Ash Veil | Производные изображения тех же моделей; авторство Quaternius сохранено |
| abilities.svg и equipment.svg | Векторная графика проекта | Включена в проект |
| ash-drift.ogg | Оригинальная процедурная композиция для Ash Veil | Генератор tools/generate-score.py; это не OST оригинальной игры |
| Город, турели, Нексусы, дроны, визуальные эффекты | Процедурная геометрия Ash Veil | Исходники поставляются в архиве |

Материалы моделей адаптированы под палитру, оружие прикрепляется программно, роли получают дополнительные элементы. Исходные 24 анимации сохранены в GLB, экземпляры используют отдельные скелеты. Горизонтальное смещение корневого движения подавляется для совместимости с управлением игры.

Официальная загрузка старого набора через Google Drive вернула ограничение квоты. Для байтов использованы публичные зеркала тех же ассетов, а условия проверены на страницах автора:

- [SWAT в fatal-funnel-public](https://github.com/euuuuuuan/fatal-funnel-public/tree/main/packages/renderer/assets/models/quaternius-men), файл swat.glb; также проверен CREDITS.md этого репозитория. Его собственные музыка, текстуры, озвучка и изображения не заимствованы.
- [Женские модели в Blender Pre-vis Pipeline](https://github.com/nishit47/Blender-Pre-vis-Pipeline---Screenplay-to-Animatic/tree/main/assets/Ultimate%20Modular%20Women%20Pack-glb), файлы Soldier.glb и Sci Fi Character.glb. Код самого проекта не копировался.

[CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/). В отдельной карточке Soldier на Poly Pizza указана атрибуция; здесь авторство Quaternius и ссылки на его набор сохранены дополнительно к официальной отметке CC0. SHA-256 поставляемых моделей и звука — в docs/asset-manifest.json.

## Изменения 3.6.0
Процедурное оснащение трёх ролей, площадки/разметка EVAC/RELAY/SIEGE, вырез заслоняющей геометрии, свет и мягкая текстура контактной тени созданы для проекта кодом. Базовые GLB и их лицензии сохранены; новые портреты заново отрисованы из этих моделей и оснащения. В проект не добавлялись чужие коммерческие модели и скриншоты референсов.
