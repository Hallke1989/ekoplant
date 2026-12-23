# Misas gonka: kas izdarīts un kas vēl jādara

Mājās: atver to pašu Claude sarunu un raksti "turpinām". Jaunā sarunā pietiek ar "izlasi spelite-pc/PIEZIMES.md un turpini". Zars: `claude/bold-noether-unvrck`.

## Gatavs (versija 5.0)
- Nauda, pieredze, līmeņi, garāža, 4 mašīnas, 6 uzlabojumi pa 5 pakāpēm, izskats, dienas uzdevumi, spoks, atkārtojums.
- 4 trases: Tuksneša parks (uzreiz), Misa (3. līmenis: Mego, sporta laukums, kūdras fabrika, upe, mežs), Ziema (6.), Nakts pilsēta (10., policija).
- Sacīkstes, boss katrā trasē, 2 minūtes punktiem, laika brauciens, brīvais brauciens.
- Jaunais sporta auto, lietus lāses, laiks "Saulriets lietū", izmēģinājuma brauciens garāžā.

## Gaida lietotāja "jā": 60 fps
- Tagad: automātiskā grafika reaģē tikai zem 48 fps, samazina izšķirtspēju un tad kvalitāti, atpakaļ nepaceļ (`src/main.cpp`, meklē `autoQ && !test`).
- Piedāvāts: mērķis 60 fps ar maziem izšķirtspējas solīšiem uz abām pusēm; iestatījums "60 / 120 / bez ierobežojuma"; fps skaitītājs. Mērķa karte: RTX 5070 klase.

## Atlikts uz vēlāku laiku
- Divi spēlētāji uz viena ekrāna.

## Nav pārbaudīts (šeit nav tādas iespējas)
- Īstais ātrums ar videokarti jaunajās trasēs, skaņa ar ausīm, spēļu pults.

## Kur kas atrodas
- `src/world2.cpp`: Misas, ziemas un pilsētas izskats; `src/level.cpp`: trašu plāni un sadursmes; `src/world.cpp`: tuksnesis.
- `src/gt.cpp`: sporta auto; `src/car.cpp`: pārējās mašīnas; `src/sim.cpp`: fizika un pretinieki; `src/career.h`: nauda un līmeņi.
- `shaders/`: materiāli, debesis, gaisma. `installer.nsi`, `build.sh`: instalators (rezultāts mapē `dist/`; ZIP jāveido no jauna ar `zip`).
- Skats uz trasi: `MisasGonka --shot MAPE --scene view --level 0..3 --xp 900000 --nohud --eye x,y,z,x,y,z` (bez `--xp` slēgtā trase neatveras).
