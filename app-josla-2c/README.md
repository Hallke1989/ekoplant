# Apakšējā josla 2C "Gaišais stikls"

Izvēlētais dizains manai darbu vadības app. Šī mape nav saistīta ar Ekoplant mājaslapu, tā te tikai glabājas.

- `index.html`: strādājošs paraugs. Atver ar dubultklikšķi pārlūkā, nekas nav jāinstalē.
- `ekrans.png`: kā tam jāizskatās.

## Kā turpināt no datora

1. Atver Claude Code mapē, kur ir **app kods** (nevis Ekoplant).
2. Iedod tam šīs mapes failus un uzraksti:

> Pārveido manas app apakšējo joslu un sākuma ekrānu pēc šī parauga (index.html, README.md, ekrans.png). Saglabā esošās sadaļas, datus un navigāciju, maini tikai izskatu.

## Josla

| Kas | Vērtība |
| --- | --- |
| Novietojums | peld virs satura, 14 px no malām, 18 px no apakšas (plus telefona drošā zona) |
| Izmērs | augstums 76, noapaļojums 38, iekšējā atstarpe 6 |
| Stikls | balts 74% uz 60% (no augšas uz leju), aizmugures izpludinājums 20, piesātinājums 1,8 |
| Mala un ēna | 1 px balta 95%; ēna 0 14 34, `#0E1A33` 24% |
| Lēca | `#1565C0`, viena cilne plata (20%), augstums 62, noapaļojums 31 |
| Lēcas kustība | 450 ms, `cubic-bezier(.3, 1.3, .5, 1)` |
| Cilne | ikona 24, teksts 13 / 600; aktīvā balta, pārējās `#0E1A33` |
| Skaitlis pie "Visi" | `#D92D20`, balts teksts, augstums 20 |

Cilnes: Sākums, Visi, Foto, Skaitītāji, Vairāk.

## Krāsas

| Kam | Krāsa |
| --- | --- |
| Teksts, "+" poga | `#0E1A33` |
| Galvenā zilā | `#1565C0` |
| Misa | `#4D94FF` |
| Vecumnieki, cilne Visi | `#35D0BA` |
| Iecava, cilne Foto | `#FFC83D` |
| Stelpe, cilne Skaitītāji | `#C9B8FF` |
| Neapstiprināti | `#FF8E5E` |
| Visi izsaukumi, cilne Vairāk | `#FF7C93` |

Fonts: Figtree (Google Fonts, ir latviešu burti).

## Vēl jāizdara īstajā app

- Pieslēgt īstos datus. Paraugā skaitļi ir no ekrānuzņēmuma.
- "Jauns uzdevums" jāatver uzdevuma forma, paraugā tas tikai aizveras.
- Izlemt, ko nozīmē 10 pie "Visi". Paraugā tā ir sarkano atzīmju summa (Misa 9 + Vecumnieki 1).
- Saturam apakšā vajag 112 px atstarpi, lai josla neaizsedz pēdējo flīzi.
- Vecākos Android (pirms 12) izpludinājums var nestrādāt. Tur joslai likt baltu fonu ar 94% necaurredzamību.
- Vienskaitlis: "1 objekts", nevis "1 objekti".
