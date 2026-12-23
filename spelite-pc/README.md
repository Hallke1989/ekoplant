# Misas gonka — PC versija

C++20 / OpenGL 4.5 spēle Windows 10/11 (64 bitu). Fizika: Bullet. Viss saturs (modeļi, tekstūras, debesis, skaņas) tiek ģenerēts kodā.

## Būvēšana (Ubuntu 24.04)

```
./fetch-deps.sh   # vienreiz: rīki un bibliotēku pirmkods
./build.sh        # rezultāts: dist/MisasGonka-Setup.exe
```

## Vadība

| Darbība | Klaviatūra | Pults |
|---|---|---|
| Braukt, bremzēt, stūrēt | WASD vai bultiņas | RT, LT, kreisā svira |
| Nitro | Atstarpe vai Shift | A |
| Gaisā: salto, grieziens | W/S, A/D | RT/LT, svira |
| Apgriezt mašīnu | R | Y |
| Kamera | C | RB |
| Pauze | Esc | Start |
| Pilnekrāns | F11 | |

Iestatījumi un rekordi: `%APPDATA%\MisasGonka\iestatijumi.txt` (pirmajā reizē tiek pārņemti no vecās spēles `TrakieTramplini` mapes). Spoki: `spoks_N.bin` turpat.

## Pārbaudes

- `./sim-test.sh CEĻŠ/sim_test` — fizikas, sacīkšu un tramplīnu tests bez grafikas.
- `MisasGonka --shot MAPE --scene all` — nejauši spaida visas izvēlnes un brauc visos režīmos.
- `MisasGonka --shot MAPE --scene jump,boom,night --q 3 --size 1600x900` — ekrānattēli no gatavām ainām.
- `MisasGonka --shot MAPE --scene stress` — haotiska braukšana, meklē avārijas un NaN.
